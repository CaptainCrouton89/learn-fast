import { getDevUser, shouldBypassAuth } from "@/lib/auth/dev-auth";
import { checkPhaseTransition } from "@/lib/learning/phase-manager";
import { initializeConceptItems, initializeConceptTopics } from "@/lib/learning/progress-tracker";
import { selectNextQuestion } from "@/lib/learning/question-selector";
import type { CourseProgress } from "@/types/course";
import { CourseJSONSchema } from "@/types/course";
import { createClient } from "@/utils/supabase/server";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/courses/[courseId]/learn/question
 *
 * Retrieves the next question based on current learning progress.
 * Uses question-selector algorithm to determine optimal next question.
 *
 * Based on: .docs/plans/learn-endpoint-refactor.md
 */
export async function GET(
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

    // Get course data with metadata
    const { data: course, error: courseError } = await supabase
      .from("courses")
      .select("name, course_data, metadata")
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
    const courseMetadata = course.metadata as { depth: string };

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

    // Extract conversation history
    const sessionMemory = progress.session_memory?.messages || [];
    const recentContext = sessionMemory.slice(-6);

    // Check if last message in session_memory is an unanswered question
    if (sessionMemory.length > 0) {
      const lastMessage = sessionMemory[sessionMemory.length - 1];
      console.log('[QUESTION] Last message check:', {
        role: lastMessage.role,
        messageType: lastMessage.messageType,
        hasContent: !!lastMessage.content,
        timestamp: new Date().toISOString()
      });

      // If last message is from assistant, it's an unanswered question - return it
      if (lastMessage.role === 'assistant' && lastMessage.messageType === 'question') {
        console.log('[QUESTION] Returning existing unanswered question from session_memory');
        // Reconstruct QuestionData from stored message based on question type markers
        let restoredQuestion;

        if (lastMessage.targetBackgroundTerm) {
          // Background knowledge question
          restoredQuestion = {
            question: lastMessage.content,
            questionType: 'background-knowledge' as const,
            targetBackgroundTerm: lastMessage.targetBackgroundTerm,
            backgroundType: lastMessage.backgroundType || 'definition' as const
          };
        } else if (lastMessage.targetItem) {
          // Check if it's a synthesis question first, then flashcard
          if (lastMessage.targetItem === 'placeholder') {
            // Skip this placeholder question and generate a new one below
            console.log('Skipping placeholder flashcard question, generating new one');
          } else if (lastMessage.targetItem.startsWith('scenario_')) {
            // Synthesis question (drawing-connections) - identified by scenario_ prefix
            restoredQuestion = {
              question: lastMessage.content,
              questionType: 'synthesis' as const,
              targetItem: lastMessage.targetItem
            };
          } else {
            // Flashcard question
            restoredQuestion = {
              question: lastMessage.content,
              questionType: 'flashcard' as const,
              concept: lastMessage.concept || progress.current_concept,
              targetItem: lastMessage.targetItem,
              fields: lastMessage.fields || []
            };
          }
        } else if (lastMessage.targetTopic) {
          // Concept question
          restoredQuestion = {
            question: lastMessage.content,
            questionType: 'concept' as const,
            targetTopic: lastMessage.targetTopic,
            concept: lastMessage.concept || progress.current_concept
          };
        } else {
          // Fallback - shouldn't happen with proper metadata
          throw new Error('Cannot restore question: missing required metadata (targetBackgroundTerm, targetItem, or targetTopic)');
        }

        // Only return if we successfully restored a question (not placeholder)
        if (restoredQuestion) {
          return NextResponse.json(restoredQuestion);
        }
      }
    }

    // Check for phase transition before selecting question
    // This handles cases where all topics are mastered and we need to move to next phase
    const transitionCheck = await checkPhaseTransition(
      progress,
      courseData,
      progress.current_concept || undefined
    );

    if (transitionCheck.shouldTransition && transitionCheck.nextPhase) {
      // Perform phase transition in database
      const updateData: { current_phase: string; current_concept?: string } = {
        current_phase: transitionCheck.nextPhase,
      };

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

      // If transitioning to memorization, initialize all items
      if (transitionCheck.nextPhase === 'memorization' && progress.current_concept) {
        const currentConceptData = courseData.concepts.find(
          (c) => c.name === progress.current_concept
        );

        if (currentConceptData) {
          await initializeConceptItems({
            userId: user.id,
            courseId,
            conceptName: progress.current_concept,
            itemNames: currentConceptData.memorize.items,
          });
        }
      }

      // Reload progress with new phase
      const { data: updatedProgressData } = await supabase
        .from("course_progress")
        .select("*")
        .eq("course_id", courseId)
        .eq("user_id", user.id)
        .single();

      if (updatedProgressData) {
        progress.current_phase = (updatedProgressData as unknown as CourseProgress).current_phase;
        progress.current_concept = (updatedProgressData as unknown as CourseProgress).current_concept;
      }
    }

    // Select next question using algorithm with user preferences
    console.log('[QUESTION] Generating new question, session has', sessionMemory.length, 'messages');
    const question = await selectNextQuestion(
      progress,
      courseData,
      courseMetadata.depth,
      progress.existing_understanding || 'Some - I know the basics',
      progress.time_available || '1week',
      recentContext
    );
    console.log('[QUESTION] Generated:', question.questionType, question.targetBackgroundTerm || question.targetTopic || question.targetItem);

    // Save generated question to session_memory with appropriate metadata
    // Each question type has different required fields
    let questionMetadata;
    if (question.questionType === 'background-knowledge') {
      questionMetadata = {
        targetBackgroundTerm: question.targetBackgroundTerm,
        backgroundType: question.backgroundType
      };
    } else if (question.questionType === 'flashcard') {
      questionMetadata = {
        targetItem: question.targetItem,
        concept: question.concept,
        fields: question.fields
      };
    } else {
      // concept, elaboration, connection, etc.
      questionMetadata = {
        targetTopic: question.targetTopic,
        concept: question.concept
      };
    }

    const updatedMessages = [
      ...sessionMemory,
      {
        role: "assistant" as const,
        content: question.question,
        ...questionMetadata,
        messageType: "question" as const
      }
    ];

    // Update current_concept and session_memory in database
    const updateData: { current_concept?: string; session_memory: { messages: typeof updatedMessages } } = {
      session_memory: {
        messages: updatedMessages,
      }
    };

    if (question.concept && question.concept !== progress.current_concept) {
      updateData.current_concept = question.concept;
    }

    await supabase
      .from("course_progress")
      .update(updateData as never)
      .eq("course_id", courseId)
      .eq("user_id", user.id);

    return NextResponse.json(question);
  } catch (error) {
    console.error("Get question error:", error);

    if (error instanceof Error) {
      // Handle course completion specially
      if (error.message.includes('Course is complete')) {
        return NextResponse.json({
          error: error.message,
          isComplete: true
        }, { status: 200 });
      }

      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
