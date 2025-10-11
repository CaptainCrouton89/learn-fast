import { followUpQuestionPrompts } from '@/ai/prompts/followUpQuestion';
import { getDevUser, shouldBypassAuth } from "@/lib/auth/dev-auth";
import { evaluateAnswerParallel } from "@/lib/learning/parallel-evaluator";
import { checkPhaseTransition } from "@/lib/learning/phase-manager";
import { autoSaveProgress } from "@/lib/learning/progress-tracker";
import { getUnmasteredHighLevelTopics } from "@/lib/learning/question-selector";
import { recordFlashcardAttempt } from "@/lib/learning/sm2-scheduler";
import type { CourseProgress } from "@/types/course";
import { CourseJSONSchema } from "@/types/course";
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
          let scoreResult: { comprehension: number; targetTopic?: string } | null = null;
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
          const targetTopic = scoreResult!.targetTopic;

          // STRICT: targetTopic is REQUIRED for all questions except background-knowledge
          // For background-knowledge, we use targetBackgroundTerm instead
          if (!targetTopic && questionData.questionType !== 'background-knowledge') {
            throw new Error('targetTopic missing from score result. AI evaluation must provide targetTopic.');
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
            }

            // Update conversation history in session_memory
            // For background-knowledge, use targetBackgroundTerm; for concept questions, use targetTopic
            const questionMetadata = questionData.questionType === 'background-knowledge'
              ? { targetBackgroundTerm: questionData.targetBackgroundTerm }
              : { targetTopic };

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
            try {
              // Get unmastered topics for concept-learning phase
              const conceptProgress = progress.concepts_progress?.[concept];
              // Mastered topics are those with currentComprehension >= 0.8
              const masteredTopics = conceptProgress
                ? Object.values(conceptProgress.topicProgress)
                    .filter(tp => tp.currentComprehension >= 0.8)
                    .map(tp => tp.topicName)
                : [];
              const unmasteredTopics = currentConcept?.["high-level"]?.filter(
                (topic) => !masteredTopics.includes(topic)
              ) || [];

              // Select appropriate prompt based on phase
              let questionSystemPrompt: string;
              const userLevel = 'Some - I know the basics'; // TODO: Get from user profile

              switch (phase) {
                case 'initialization':
                case 'background-knowledge': {
                  // Background knowledge follow-up
                  if (!questionData.targetBackgroundTerm || !questionData.backgroundType) {
                    throw new Error('targetBackgroundTerm and backgroundType required for background-knowledge phase');
                  }
                  questionSystemPrompt = followUpQuestionPrompts.backgroundKnowledge(
                    questionData.targetBackgroundTerm,
                    questionData.backgroundType,
                    course.name,
                    comprehension,
                    userLevel,
                    updatedMessages
                  );
                  break;
                }

                case 'high-level': {
                  // Calculate unmastered topics for follow-up
                  const unmasteredHighLevel = getUnmasteredHighLevelTopics(
                    progress.concepts_progress || {},
                    courseData.concepts
                  );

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

                case 'concept-learning':
                  questionSystemPrompt = followUpQuestionPrompts.conceptLearning(
                    concept,
                    currentConcept?.["high-level"] || [],
                    unmasteredTopics,
                    comprehension,
                    userLevel,
                    updatedMessages
                  );
                  break;

                case 'memorization':
                  questionSystemPrompt = followUpQuestionPrompts.memorization(
                    concept,
                    currentConcept?.memorize.fields || [],
                    comprehension,
                    userLevel,
                    updatedMessages
                  );
                  break;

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
              // For background-knowledge follow-up, use targetBackgroundTerm; for concept questions, use targetTopic
              const followUpMetadata = phase === 'initialization' || phase === 'background-knowledge'
                ? { targetBackgroundTerm: questionData.targetBackgroundTerm }
                : { targetTopic };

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
              const followUpQuestionData = phase === 'initialization' || phase === 'background-knowledge'
                ? {
                    question: followUpQuestionText,
                    questionType: 'background-knowledge' as const,
                    targetBackgroundTerm: questionData.targetBackgroundTerm,
                    backgroundType: questionData.backgroundType,
                  }
                : {
                    question: followUpQuestionText,
                    questionType: 'concept' as const,
                    concept: concept,
                    targetTopic: targetTopic,
                  };

              const metadataChunk = `data: ${JSON.stringify({
                type: 'metadata',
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
