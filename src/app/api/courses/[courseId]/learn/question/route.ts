import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { CourseJSONSchema } from "@/types/course";
import { selectNextQuestion } from "@/lib/learning/question-selector";
import type { CourseProgress } from "@/types/course";
import { shouldBypassAuth, getDevUser } from "@/lib/auth/dev-auth";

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

    // Select next question using algorithm with user preferences
    const question = await selectNextQuestion(
      progress,
      courseData,
      courseMetadata.depth,
      progress.existing_understanding || 'Some - I know the basics',
      progress.time_available || '1week',
      recentContext
    );

    // Update current_concept in database if the question includes a concept
    // This ensures the answer endpoint knows which concept to track progress for
    if (question.concept && question.concept !== progress.current_concept) {
      await supabase
        .from("course_progress")
        .update({
          current_concept: question.concept,
        })
        .eq("course_id", courseId)
        .eq("user_id", user.id);
    }

    return NextResponse.json(question);
  } catch (error) {
    console.error("Get question error:", error);

    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
