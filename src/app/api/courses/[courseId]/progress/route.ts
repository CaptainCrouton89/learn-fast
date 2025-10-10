import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { UpdateProgressRequestSchema } from "@/types/course";
import { shouldBypassAuth, getDevUser } from "@/lib/auth/dev-auth";

export async function PATCH(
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
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

      if (authError || !authUser) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        );
      }
      user = authUser;
    }

    // Validate request body
    const body = await request.json();
    const validationResult = UpdateProgressRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid request", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const validatedBody = validationResult.data;

    // Build update object with validated data
    const updateData: Record<string, unknown> = {
      current_module: validatedBody.currentModule,
      current_lesson: validatedBody.currentLesson,
      last_accessed_at: new Date().toISOString(),
    };

    if (validatedBody.sessionMemory) {
      updateData.session_memory = validatedBody.sessionMemory;
    }

    if (validatedBody.performance) {
      // Transform camelCase to snake_case for database storage
      updateData.performance = {
        comprehension_scores: validatedBody.performance.comprehensionScores,
        flashcard_accuracy: validatedBody.performance.flashcardAccuracy,
        time_spent: validatedBody.performance.timeSpent,
        // Include legacy fields if provided
        ...(validatedBody.performance.correctAnswers !== undefined && {
          correct_answers: validatedBody.performance.correctAnswers,
        }),
        ...(validatedBody.performance.totalQuestions !== undefined && {
          total_questions: validatedBody.performance.totalQuestions,
        }),
      };
    }

    // Update progress
    const { data: progress, error: updateError } = await supabase
      .from("course_progress")
      .update(updateData)
      .eq("course_id", courseId)
      .eq("user_id", user.id)
      .select()
      .single();

    if (updateError) {
      console.error("Progress update error:", updateError);
      throw new Error("Failed to update progress");
    }

    return NextResponse.json({
      data: progress,
      message: "Progress updated successfully",
    });

  } catch (error) {
    console.error("Progress update error:", error);

    if (error instanceof Error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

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
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

      if (authError || !authUser) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        );
      }
      user = authUser;
    }

    // Get progress
    const { data: progress, error: progressError } = await supabase
      .from("course_progress")
      .select("*")
      .eq("course_id", courseId)
      .eq("user_id", user.id)
      .single();

    if (progressError || !progress) {
      return NextResponse.json(
        { error: "Progress not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      data: progress,
    });

  } catch (error) {
    console.error("Get progress error:", error);

    if (error instanceof Error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
