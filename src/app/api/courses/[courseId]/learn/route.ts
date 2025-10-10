import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { CourseJSONSchema } from "@/types/course";
import { selectNextQuestion } from "@/lib/learning/question-selector";
import { evaluateAnswer } from "@/lib/learning/comprehension-evaluator";
import { autoSaveProgress } from "@/lib/learning/progress-tracker";
import { checkPhaseTransition } from "@/lib/learning/phase-manager";
import { recordFlashcardAttempt } from "@/lib/learning/sm2-scheduler";
import type { CourseProgress } from "@/types/course";

/**
 * POST /api/courses/[courseId]/learn
 *
 * Handles learning interactions:
 * - action: "get-question" → Returns next question based on phase
 * - action: "submit-answer" → Evaluates answer, saves progress, checks phase transition
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  try {
    const supabase = await createClient();
    const { courseId } = await params;

    // Check authentication
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    const { action, phase, concept, userAnswer, questionData } = body;

    // Handle "get-question" action
    if (action === "get-question") {
      const question = await selectNextQuestion(progress, courseData);

      return NextResponse.json(question);
    }

    // Handle "submit-answer" action
    if (action === "submit-answer") {
      if (!userAnswer || !questionData) {
        return NextResponse.json(
          { error: "Missing userAnswer or questionData" },
          { status: 400 }
        );
      }

      // Get concept from course data
      const currentConcept = courseData.concepts.find(
        (c) => c.name === concept
      );

      // Evaluate answer
      const evaluation = await evaluateAnswer({
        question: questionData.question,
        userAnswer,
        phase,
        courseName: course.name,
        conceptName: concept,
        topics: currentConcept?.["high-level"],
        fields: currentConcept?.memorize.fields,
      });

      // Auto-save progress
      await autoSaveProgress({
        userId: user.id,
        courseId,
        phase,
        conceptName: concept,
        comprehension: evaluation.score,
        targetTopic: evaluation.targetTopic,
        targetItem: questionData.targetItem,
        userAnswer,
        aiResponse: evaluation.response,
        questionType: questionData.questionType,
      });

      // If flashcard, also record SM-2 attempt
      if (questionData.questionType === "flashcard" && questionData.targetItem) {
        await recordFlashcardAttempt({
          userId: user.id,
          courseId,
          conceptName: concept,
          itemName: questionData.targetItem,
          comprehension: evaluation.score,
          userAnswer,
          aiResponse: evaluation.response,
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
        await supabase
          .from("course_progress")
          .update({
            current_phase: transitionCheck.nextPhase,
          })
          .eq("course_id", courseId)
          .eq("user_id", user.id);
      }

      // Fetch updated progress after saves and phase transition
      const { data: updatedProgressData, error: updatedProgressError } = await supabase
        .from("course_progress")
        .select("*")
        .eq("course_id", courseId)
        .eq("user_id", user.id)
        .single();

      if (updatedProgressError || !updatedProgressData) {
        return NextResponse.json(
          { error: "Failed to fetch updated progress" },
          { status: 500 }
        );
      }

      const updatedProgress = updatedProgressData as unknown as CourseProgress;

      // Generate next question with updated progress context
      let nextQuestion = null;
      try {
        nextQuestion = await selectNextQuestion(updatedProgress, courseData);
      } catch (error) {
        console.error("Failed to generate next question:", error);
        // Don't fail the entire request if question generation fails
        // Frontend can fall back to separate get-question call
      }

      return NextResponse.json({
        score: evaluation.score,
        response: evaluation.response,
        targetTopic: evaluation.targetTopic,
        keyInsights: evaluation.keyInsights,
        relatedConcepts: evaluation.relatedConcepts,
        transitioned: transitionCheck.shouldTransition,
        newPhase: transitionCheck.nextPhase,
        transitionReason: transitionCheck.reason,
        nextQuestion,
      });
    }

    return NextResponse.json(
      { error: "Invalid action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Learning session error:", error);

    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
