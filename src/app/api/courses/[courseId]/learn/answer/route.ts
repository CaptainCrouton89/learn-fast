import { followUpQuestionPrompts } from '@/ai/prompts/followUpQuestion';
import { getDevUser, shouldBypassAuth } from "@/lib/auth/dev-auth";
import { evaluateAnswerParallel } from "@/lib/learning/parallel-evaluator";
import { checkPhaseTransition } from "@/lib/learning/phase-manager";
import { autoSaveProgress, initializeConceptTopics } from "@/lib/learning/progress-tracker";
import { selectNextQuestion, type RecentAnswerContext } from "@/lib/learning/question-selector";
import { recordFlashcardAttempt } from "@/lib/learning/sm2-scheduler";
import type { CourseProgress } from "@/types/course";
import { CourseJSONSchema } from "@/types/course";
import { calculateStreakUpdate } from "@/types/streak";
import { createClient } from "@/utils/supabase/server";
import { openai } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/courses/[courseId]/learn/answer
 *
 * Submits user answer and returns streaming feedback with parallel scoring.
 *
 * Flow:
 * 1. Start parallel AI calls (feedback stream + score generation)
 * 2. Stream feedback text immediately (text-delta events)
 * 3. Send score when available (score event)
 * 4. Perform database operations after both AI calls complete
 * 5. Generate follow-up question with new AI call (question-delta events)
 * 6. Send completion metadata
 *
 * Based on: .docs/plans/learn-endpoint-refactor.md
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  try {
    const supabase = await createClient();
    const { courseId } = await params;

    // Check authentication
    let user;

    if (shouldBypassAuth()) {
      user = getDevUser();
    } else {
      const {
        data: { user: authUser },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !authUser) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      user = authUser;
    }

    // Get course data
    const { data: course, error: courseError } = await supabase
      .from("courses")
      .select("name, course_data")
      .eq("id", courseId)
      .eq("user_id", user.id)
      .single();

    if (courseError || !course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    // Validate course_data
    const courseDataResult = CourseJSONSchema.safeParse(course.course_data);
    if (!courseDataResult.success) {
      console.error("Invalid course data:", courseDataResult.error);
      throw new Error("Course data is corrupted. Please regenerate the course.");
    }

    const courseData = courseDataResult.data;

    // Get progress data
    const { data: progressData, error: progressError } = await supabase
      .from("course_progress")
      .select("*")
      .eq("course_id", courseId)
      .eq("user_id", user.id)
      .single();

    if (progressError || !progressData) {
      return NextResponse.json(
        { error: "Progress not found" },
        { status: 404 }
      );
    }

    const progress = progressData as unknown as CourseProgress;

    // Parse request body
    const body = await request.json();
    const { userAnswer, questionData, phase, concept } = body;

    if (!userAnswer || !questionData) {
      return NextResponse.json(
        { error: "Missing userAnswer or questionData" },
        { status: 400 }
      );
    }

    // Validate concept is present for non-background-knowledge questions
    if (!concept && questionData.questionType !== 'background-knowledge') {
      return NextResponse.json(
        { error: "Missing concept - required for all question types except background-knowledge" },
        { status: 400 }
      );
    }

    // ===================================================================
    // PHASE VALIDATION: Prevent stale question submissions
    // ===================================================================
    // Map question type to expected phase based on QuestionType definition
    const getExpectedPhaseFromQuestion = (questionType: string): string | null => {
      switch (questionType) {
        case 'background-knowledge':
          // Can appear in initialization or background-knowledge phase
          return progress.current_phase === 'initialization' || progress.current_phase === 'background-knowledge'
            ? progress.current_phase
            : 'background-knowledge';
        case 'concept':
        case 'elaboration':
        case 'connection':
          return 'concept-learning';
        case 'flashcard':
          return 'memorization';
        case 'synthesis':
          return 'drawing-connections';
        default:
          // Unknown question type - let it through (defensive, don't block valid requests)
          console.warn(`Unknown question type: ${questionType}`);
          return null;
      }
    };

    const expectedPhase = getExpectedPhaseFromQuestion(questionData.questionType);
    if (expectedPhase && expectedPhase !== progress.current_phase) {
      return NextResponse.json(
        {
          error: `Phase mismatch: question is from ${expectedPhase} phase, but you are currently in ${progress.current_phase} phase. Please refresh to get a new question.`,
          code: "PHASE_MISMATCH"
        },
        { status: 400 }
      );
    }

    // Get concept from course data
    const currentConcept = courseData.concepts.find(
      (c) => c.name === concept
    );

    // Extract conversation history from session_memory (server-side source of truth)
    const conversationHistory = progress.session_memory?.messages || [];

    // ===================================================================
    // PHASE 1: Start parallel AI calls
    // ===================================================================
    const { textStream, scorePromise } = await evaluateAnswerParallel({
      question: questionData.question,
      userAnswer,
      phase,
      courseName: course.name,
      conceptName: concept,
      topics: currentConcept?.["high-level"],
      fields: currentConcept?.memorize.fields,
      targetBackgroundTerm: questionData.targetBackgroundTerm,
      backgroundType: questionData.backgroundType,
      conversationHistory,
    });

    // ===================================================================
    // PHASE 2-6: Stream response with SSE
    // ===================================================================
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          let feedbackText = '';
          let scoreResult: { comprehension: number } | null = null;
          let textStreamComplete = false;
          let scoreComplete = false;

          // ============================================================
          // PHASE 2 & 3: Stream feedback text and score independently in parallel
          // ============================================================

          // Start score task immediately (will send score event when ready)
          const scoreTask = (async () => {
            try {
              const result = await scorePromise;
              scoreResult = result;
              const scoreChunk = `data: ${JSON.stringify({
                type: 'score',
                score: result.comprehension
              })}\n\n`;
              controller.enqueue(encoder.encode(scoreChunk));
              scoreComplete = true;
            } catch (error) {
              console.error("Score generation error:", error);
              // Send default score on error
              scoreResult = { comprehension: 0.5 };
              const scoreChunk = `data: ${JSON.stringify({
                type: 'score',
                score: 0.5
              })}\n\n`;
              controller.enqueue(encoder.encode(scoreChunk));
              scoreComplete = true;
            }
          })();

          // Stream text (blocks until complete)
          try {
            for await (const chunk of textStream) {
              feedbackText += chunk;
              const sseChunk = `data: ${JSON.stringify({
                type: 'text-delta',
                content: chunk
              })}\n\n`;
              controller.enqueue(encoder.encode(sseChunk));
            }
            textStreamComplete = true;
          } catch (error) {
            console.error("Text streaming error:", error);
            textStreamComplete = true;
          }

          // Wait for score to complete before DB operations
          await scoreTask;

          // ============================================================
          // PHASE 4: Database operations (after both AI calls complete)
          // ============================================================
          // scoreResult is guaranteed to be set by scoreTask (error handler sets default)
          const comprehension = scoreResult!.comprehension;
          const targetTopic = questionData.targetTopic;

          // STRICT: Validate required fields based on question type
          // - background-knowledge: targetBackgroundTerm
          // - flashcard: targetItem
          // - concept/elaboration/connection: targetTopic
          if (questionData.questionType === 'background-knowledge' && !questionData.targetBackgroundTerm) {
            throw new Error('targetBackgroundTerm required for background-knowledge questions');
          }
          if (questionData.questionType === 'flashcard' && !questionData.targetItem) {
            throw new Error('targetItem required for flashcard questions');
          }
          if (!targetTopic &&
              questionData.questionType !== 'background-knowledge' &&
              questionData.questionType !== 'flashcard' &&
              questionData.questionType !== 'synthesis') {
            throw new Error('targetTopic missing from questionData. Question must specify which topic it addresses.');
          }

          try {
            // Auto-save progress
            await autoSaveProgress({
              userId: user.id,
              courseId,
              phase,
              conceptName: concept,
              comprehension,
              targetTopic,
              targetItem: questionData.targetItem,
              targetBackgroundTerm: questionData.targetBackgroundTerm,
              backgroundType: questionData.backgroundType,
              question: questionData.question,
              userAnswer,
              aiResponse: feedbackText,
              questionType: questionData.questionType,
            });

            // If flashcard, record SM-2 attempt
            if (questionData.questionType === "flashcard" && questionData.targetItem) {
              await recordFlashcardAttempt({
                userId: user.id,
                courseId,
                conceptName: concept,
                itemName: questionData.targetItem,
                comprehension,
                userAnswer,
                aiResponse: feedbackText,
              });
            }

            // Check for phase transition
            const transitionCheck = await checkPhaseTransition(
              progress,
              courseData,
              concept
            );

            // If phase transition, update database
            if (transitionCheck.shouldTransition && transitionCheck.nextPhase) {
              const updateData: { current_phase: string; current_concept?: string } = {
                current_phase: transitionCheck.nextPhase,
              };

              // If transitioning to concept-learning, set the current_concept
              if (transitionCheck.nextConcept) {
                updateData.current_concept = transitionCheck.nextConcept;
              }

              await supabase
                .from("course_progress")
                .update(updateData)
                .eq("course_id", courseId)
                .eq("user_id", user.id);

              // If transitioning to concept-learning, initialize all topics
              if (transitionCheck.nextPhase === 'concept-learning' && transitionCheck.nextConcept) {
                const nextConceptData = courseData.concepts.find(
                  (c) => c.name === transitionCheck.nextConcept
                );

                if (nextConceptData) {
                  await initializeConceptTopics({
                    userId: user.id,
                    courseId,
                    conceptName: transitionCheck.nextConcept,
                    topicNames: nextConceptData['high-level'],
                  });
                }
              }
            }

            // ============================================================
            // Update streaks (global + per-course)
            // ============================================================
            try {
              // Get current date in UTC (YYYY-MM-DD format)
              const today = new Date().toISOString().split('T')[0];

              // Update global streak
              const { data: existingStreak } = await supabase
                .from('user_streaks')
                .select('current_streak, longest_streak, last_activity_date')
                .eq('user_id', user.id)
                .single();

              const globalStreakUpdate = calculateStreakUpdate(
                existingStreak?.last_activity_date ?? null,
                existingStreak?.current_streak ?? 0,
                existingStreak?.longest_streak ?? 0
              );

              if (existingStreak) {
                // Update existing streak
                await supabase
                  .from('user_streaks')
                  .update({
                    current_streak: globalStreakUpdate.currentStreak,
                    longest_streak: globalStreakUpdate.longestStreak,
                    last_activity_date: globalStreakUpdate.lastActivityDate,
                  })
                  .eq('user_id', user.id);
              } else {
                // Create new streak record
                await supabase
                  .from('user_streaks')
                  .insert({
                    user_id: user.id,
                    current_streak: globalStreakUpdate.currentStreak,
                    longest_streak: globalStreakUpdate.longestStreak,
                    last_activity_date: globalStreakUpdate.lastActivityDate,
                  });
              }

              // Update per-course streak
              const courseStreakUpdate = calculateStreakUpdate(
                progress.last_accessed_at?.split('T')[0] ?? null,
                (progress as CourseProgress & { current_course_streak?: number }).current_course_streak ?? 0,
                (progress as CourseProgress & { longest_course_streak?: number }).longest_course_streak ?? 0
              );

              await supabase
                .from('course_progress')
                .update({
                  current_course_streak: courseStreakUpdate.currentStreak,
                  longest_course_streak: courseStreakUpdate.longestStreak,
                })
                .eq('course_id', courseId)
                .eq('user_id', user.id);
            } catch (error) {
              // Log error but don't block answer processing
              console.error('Streak update error:', error);
            }

            // Update conversation history in session_memory
            // Different question types use different metadata fields
            let questionMetadata;
            if (questionData.questionType === 'background-knowledge') {
              questionMetadata = {
                targetBackgroundTerm: questionData.targetBackgroundTerm,
                backgroundType: questionData.backgroundType
              };
            } else if (questionData.questionType === 'flashcard') {
              questionMetadata = {
                targetItem: questionData.targetItem,
                concept
              };
            } else if (questionData.questionType === 'synthesis') {
              questionMetadata = { targetItem: questionData.targetItem };
            } else {
              questionMetadata = { targetTopic, concept };
            }

            const updatedMessages = [
              ...conversationHistory,
              { role: "assistant" as const, content: questionData.question, ...questionMetadata, messageType: "question" as const },
              { role: "user" as const, content: userAnswer, ...questionMetadata, messageType: "answer" as const },
              { role: "assistant" as const, content: feedbackText, messageType: "feedback" as const },
            ];

            await supabase
              .from("course_progress")
              .update({
                session_memory: {
                  ...progress.session_memory,
                  messages: updatedMessages,
                } as never, // Type assertion to handle Supabase Json type
              })
              .eq("course_id", courseId)
              .eq("user_id", user.id);

            // ============================================================
            // PHASE 5: Generate follow-up question (new AI call)
            // ============================================================
            // Calculate effective phase: use new phase if transition occurred, otherwise current phase
            const effectivePhase = transitionCheck?.shouldTransition
              ? transitionCheck.nextPhase!
              : progress.current_phase;

            try {

              // Select appropriate prompt based on effective phase
              let questionSystemPrompt: string;
              let newTargetTopic: string | undefined;
              let newTargetTerm: string | undefined;
              let newBackgroundType: 'vocabulary' | 'concept' | undefined;
              let newTargetItem: string | undefined;
              const userLevel = 'Some - I know the basics'; // TODO: Get from user profile

              switch (effectivePhase) {
                case 'initialization':
                case 'background-knowledge': {
                  // Fetch fresh progress data after database operations for accurate term selection
                  const { data: freshProgress } = await supabase
                    .from("course_progress")
                    .select("*")
                    .eq("course_id", courseId)
                    .eq("user_id", user.id)
                    .single();

                  if (!freshProgress) {
                    throw new Error('Failed to fetch updated progress');
                  }

                  // Use centralized topic selection logic
                  const recentAnswerContext: RecentAnswerContext = {
                    score: comprehension,
                    sessionMemory: updatedMessages
                  };

                  const questionResult = await selectNextQuestion(
                    freshProgress as unknown as CourseProgress,
                    courseData,
                    'Some - I know the basics', // depth
                    'Some - I know the basics', // existingUnderstanding
                    '30min', // timeAvailable
                    [], // recentContext (we're using sessionMemory in recentAnswer instead)
                    recentAnswerContext
                  );

                  // Extract the new target term from centralized selection
                  newTargetTerm = questionResult.targetBackgroundTerm;
                  newBackgroundType = questionResult.backgroundType;

                  if (!newTargetTerm || !newBackgroundType) {
                    throw new Error('Centralized selection did not return background knowledge term');
                  }

                  questionSystemPrompt = followUpQuestionPrompts.backgroundKnowledge(
                    newTargetTerm,
                    newBackgroundType,
                    course.name,
                    comprehension,
                    userLevel,
                    updatedMessages
                  );
                  break;
                }

                case 'high-level': {
                  // Fetch fresh progress data after database operations for accurate topic selection
                  const { data: freshProgress } = await supabase
                    .from("course_progress")
                    .select("*")
                    .eq("course_id", courseId)
                    .eq("user_id", user.id)
                    .single();

                  if (!freshProgress) {
                    throw new Error('Failed to fetch updated progress');
                  }

                  // Use centralized topic selection logic
                  const recentAnswerContext: RecentAnswerContext = {
                    concept,
                    score: comprehension,
                    sessionMemory: updatedMessages
                  };

                  const questionResult = await selectNextQuestion(
                    freshProgress as unknown as CourseProgress,
                    courseData,
                    'Some - I know the basics', // depth
                    'Some - I know the basics', // existingUnderstanding
                    '30min', // timeAvailable
                    [], // recentContext (we're using sessionMemory in recentAnswer instead)
                    recentAnswerContext
                  );

                  // Extract the new target topic from centralized selection
                  newTargetTopic = questionResult.targetTopic;

                  // Calculate unmastered high-level topics for the prompt
                  const freshProgressTyped = freshProgress as unknown as CourseProgress;
                  const conceptProgress = freshProgressTyped.concepts_progress?.[concept];
                  const unmasteredHighLevel = conceptProgress?.topicProgress
                    ? Object.entries(conceptProgress.topicProgress)
                        .filter(([, topicProg]: [string, any]) => topicProg.currentComprehension < 0.8)
                        .map(([topicName]) => topicName)
                    : [];

                  questionSystemPrompt = followUpQuestionPrompts.highLevel(
                    course.name,
                    currentConcept?.["high-level"] || [],
                    comprehension,
                    userLevel,
                    updatedMessages,
                    unmasteredHighLevel
                  );
                  break;
                }

                case 'concept-learning': {
                  // Fetch fresh progress data after database operations for accurate topic selection
                  const { data: freshProgress } = await supabase
                    .from("course_progress")
                    .select("*")
                    .eq("course_id", courseId)
                    .eq("user_id", user.id)
                    .single();

                  if (!freshProgress) {
                    throw new Error('Failed to fetch updated progress');
                  }

                  // Use the NEW concept from transition if available, otherwise fall back to current concept
                  const conceptForQuestion = transitionCheck?.nextConcept || concept;

                  if (!conceptForQuestion) {
                    throw new Error('Cannot generate concept-learning question without a concept');
                  }

                  // Get the concept data for the NEW concept
                  const conceptDataForQuestion = courseData.concepts.find(
                    (c) => c.name === conceptForQuestion
                  );

                  // Use centralized topic selection logic via generateConceptQuestion
                  // This will give us the correct target topic using the same algorithm
                  // NOTE: Don't pass topic in recentAnswerContext when transitioning - let it pick the first topic
                  const recentAnswerContext: RecentAnswerContext = {
                    concept: conceptForQuestion,
                    topic: transitionCheck?.shouldTransition ? undefined : targetTopic,  // Clear topic on transition
                    score: comprehension,
                    sessionMemory: updatedMessages
                  };

                  const questionResult = await selectNextQuestion(
                    freshProgress as unknown as CourseProgress,
                    courseData,
                    'Some - I know the basics', // depth
                    'Some - I know the basics', // existingUnderstanding
                    '30min', // timeAvailable
                    [], // recentContext (we're using sessionMemory in recentAnswer instead)
                    recentAnswerContext
                  );

                  // Extract the target topic from centralized selection
                  newTargetTopic = questionResult.targetTopic;

                  // Get unmastered topics for the prompt (but use centralized target selection)
                  const freshProgressTyped = freshProgress as unknown as CourseProgress;
                  const conceptProgress = freshProgressTyped.concepts_progress?.[conceptForQuestion];
                  const unmasteredTopics = conceptProgress?.topicProgress
                    ? Object.entries(conceptProgress.topicProgress)
                        .filter(([, topicProg]: [string, any]) => topicProg.currentComprehension < 0.8)
                        .sort((a: [string, any], b: [string, any]) => a[1].currentComprehension - b[1].currentComprehension)
                        .map(([topicName]) => topicName)
                    : [];

                  questionSystemPrompt = followUpQuestionPrompts.conceptLearning(
                    conceptForQuestion,
                    conceptDataForQuestion?.["high-level"] || [],
                    unmasteredTopics,
                    comprehension,
                    userLevel,
                    updatedMessages
                  );
                  break;
                }

                case 'memorization': {
                  // Fetch fresh progress data after database operations for accurate item selection
                  const { data: freshProgress } = await supabase
                    .from("course_progress")
                    .select("*")
                    .eq("course_id", courseId)
                    .eq("user_id", user.id)
                    .single();

                  if (!freshProgress) {
                    throw new Error('Failed to fetch updated progress');
                  }

                  // Use centralized item selection logic
                  const recentAnswerContext: RecentAnswerContext = {
                    concept,
                    score: comprehension,
                    sessionMemory: updatedMessages
                  };

                  const questionResult = await selectNextQuestion(
                    freshProgress as unknown as CourseProgress,
                    courseData,
                    'Some - I know the basics', // depth
                    'Some - I know the basics', // existingUnderstanding
                    '30min', // timeAvailable
                    [], // recentContext (we're using sessionMemory in recentAnswer instead)
                    recentAnswerContext
                  );

                  // Extract the new target item from centralized selection
                  newTargetItem = questionResult.targetItem;

                  if (!newTargetItem) {
                    throw new Error('Centralized selection did not return memorization item');
                  }

                  questionSystemPrompt = followUpQuestionPrompts.memorization(
                    concept,
                    currentConcept?.memorize.fields || [],
                    comprehension,
                    userLevel,
                    updatedMessages
                  );
                  break;
                }

                case 'drawing-connections': {
                  // Fetch fresh progress data after database operations for accurate scenario selection
                  const { data: freshProgress } = await supabase
                    .from("course_progress")
                    .select("*")
                    .eq("course_id", courseId)
                    .eq("user_id", user.id)
                    .single();

                  if (!freshProgress) {
                    throw new Error('Failed to fetch updated progress');
                  }

                  // Use centralized scenario selection logic
                  const recentAnswerContext: RecentAnswerContext = {
                    score: comprehension,
                    sessionMemory: updatedMessages
                  };

                  const questionResult = await selectNextQuestion(
                    freshProgress as unknown as CourseProgress,
                    courseData,
                    'Some - I know the basics', // depth
                    'Some - I know the basics', // existingUnderstanding
                    '30min', // timeAvailable
                    [], // recentContext (we're using sessionMemory in recentAnswer instead)
                    recentAnswerContext
                  );

                  // Extract the new target item from centralized selection
                  newTargetItem = questionResult.targetItem;

                  if (!newTargetItem) {
                    throw new Error('Centralized selection did not return drawing connections scenario');
                  }

                  questionSystemPrompt = followUpQuestionPrompts.drawingConnections(
                    course.name,
                    courseData['drawing-connections'],
                    comprehension,
                    userLevel,
                    updatedMessages
                  );
                  break;
                }

                default:
                  throw new Error(`Unsupported phase: ${phase}`);
              }

              // Stream follow-up question
              const questionResult = await streamText({
                model: openai('gpt-4.1-mini'),
                messages: [
                  {
                    role: "system",
                    content: questionSystemPrompt,
                  },
                ],
              });

              let followUpQuestionText = '';
              for await (const chunk of questionResult.textStream) {
                followUpQuestionText += chunk;
                const questionChunk = `data: ${JSON.stringify({
                  type: 'question-delta',
                  content: chunk
                })}\n\n`;
                controller.enqueue(encoder.encode(questionChunk));
              }

              // ============================================================
              // Save follow-up question to session_memory
              // ============================================================
              // Each phase uses different metadata for follow-up questions
              let followUpMetadata;
              if (effectivePhase === 'initialization' || effectivePhase === 'background-knowledge') {
                followUpMetadata = {
                  targetBackgroundTerm: newTargetTerm!,
                  backgroundType: newBackgroundType!
                };
              } else if (effectivePhase === 'memorization') {
                // Memorization follow-ups are flashcards
                followUpMetadata = {
                  targetItem: newTargetItem!,
                  concept
                };
              } else if (effectivePhase === 'drawing-connections') {
                // Synthesis questions use targetItem only
                followUpMetadata = { targetItem: newTargetItem };
              } else {
                // Concept-learning, high-level, etc.
                // Use nextConcept if transitioning, otherwise use current concept
                const conceptForMetadata = transitionCheck?.nextConcept || concept;
                followUpMetadata = { targetTopic: newTargetTopic!, concept: conceptForMetadata };
              }

              const finalMessages = [
                ...updatedMessages,
                {
                  role: "assistant" as const,
                  content: followUpQuestionText,
                  ...followUpMetadata,
                  messageType: "question" as const
                },
              ];

              await supabase
                .from("course_progress")
                .update({
                  session_memory: {
                    ...progress.session_memory,
                    messages: finalMessages,
                  } as never, // Type assertion to handle Supabase Json type
                })
                .eq("course_id", courseId)
                .eq("user_id", user.id);

              // ============================================================
              // PHASE 6: Send completion metadata with updated progress
              // ============================================================
              // Fetch updated progress to send to client for real-time sync
              const { data: updatedProgress } = await supabase
                .from("course_progress")
                .select("concepts_progress, current_concept, current_phase, background_knowledge_progress")
                .eq("course_id", courseId)
                .eq("user_id", user.id)
                .single();

              // Build complete QuestionData object for frontend
              const followUpQuestionData = effectivePhase === 'initialization' || effectivePhase === 'background-knowledge'
                ? {
                    question: followUpQuestionText,
                    questionType: 'background-knowledge' as const,
                    targetBackgroundTerm: newTargetTerm!,
                    backgroundType: newBackgroundType!,
                  }
                : effectivePhase === 'memorization'
                ? {
                    question: followUpQuestionText,
                    questionType: 'flashcard' as const,
                    targetItem: newTargetItem!,
                    concept: transitionCheck?.nextConcept || concept,
                  }
                : {
                    question: followUpQuestionText,
                    questionType: 'concept' as const,
                    concept: transitionCheck?.nextConcept || concept,
                    targetTopic: newTargetTopic!,
                  };

              const metadataChunk = `data: ${JSON.stringify({
                type: 'metadata',
                phase: effectivePhase,
                transitioned: transitionCheck.shouldTransition,
                newPhase: transitionCheck.nextPhase,
                transitionReason: transitionCheck.reason,
                updatedProgress: updatedProgress || undefined,
                questionData: followUpQuestionData,
              })}\n\n`;
              controller.enqueue(encoder.encode(metadataChunk));

            } catch (error) {
              console.error("Follow-up question generation error:", error);
              // Send metadata with error flag, don't fail entire request
              const metadataChunk = `data: ${JSON.stringify({
                type: 'metadata',
                phase: effectivePhase,
                error: 'Failed to generate follow-up question',
                transitioned: transitionCheck.shouldTransition,
                newPhase: transitionCheck.nextPhase,
                transitionReason: transitionCheck.reason,
              })}\n\n`;
              controller.enqueue(encoder.encode(metadataChunk));
            }

          } catch (error) {
            console.error("Database operations error:", error);
            // Send metadata with error
            const metadataChunk = `data: ${JSON.stringify({
              type: 'metadata',
              error: 'Failed to save progress',
              transitioned: false,
            })}\n\n`;
            controller.enqueue(encoder.encode(metadataChunk));
          }

          // Send done signal
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();

        } catch (error) {
          console.error("Stream error:", error);
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error) {
    console.error("Answer submission error:", error);

    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
