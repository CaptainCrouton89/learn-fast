import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { shouldBypassAuth, getDevUser } from "@/lib/auth/dev-auth";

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

    // Get course with progress
    const { data: course, error: courseError } = await supabase
      .from("courses")
      .select(`
        *,
        course_progress (*)
      `)
      .eq("id", courseId)
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .single();

    if (courseError || !course) {
      return NextResponse.json(
        { error: "Course not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      data: course,
    });

  } catch (error) {
    console.error("Get course error:", error);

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

export async function DELETE(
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

    // Soft delete the course
    const { error: deleteError } = await supabase
      .from("courses")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", courseId)
      .eq("user_id", user.id);

    if (deleteError) {
      console.error("Delete course error:", deleteError);
      throw new Error("Failed to delete course");
    }

    return NextResponse.json({
      message: "Course deleted successfully",
    });

  } catch (error) {
    console.error("Delete course error:", error);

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
