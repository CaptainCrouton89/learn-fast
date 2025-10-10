import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

interface UpdateProgressRequest {
  currentModule: number;
  currentLesson: number;
  sessionMemory?: {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    context: unknown;
  };
  performance?: {
    correctAnswers: number;
    totalQuestions: number;
  };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  try {
    const supabase = await createClient();
    const { courseId } = await params;

    // Check authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body: UpdateProgressRequest = await request.json();

    // Build update object
    const updateData: Record<string, unknown> = {
      current_module: body.currentModule,
      current_lesson: body.currentLesson,
      last_accessed_at: new Date().toISOString(),
    };

    if (body.sessionMemory) {
      updateData.session_memory = body.sessionMemory;
    }

    if (body.performance) {
      updateData.performance = body.performance;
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
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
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
