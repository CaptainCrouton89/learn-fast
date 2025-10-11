import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { shouldBypassAuth, getDevUser } from "@/lib/auth/dev-auth";
import { MoveCourseRequestSchema } from "@/types/folder";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  try {
    const supabase = await createClient();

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

    const { courseId } = await params;

    // Validate courseId
    if (!courseId) {
      return NextResponse.json(
        { error: "Course ID is required" },
        { status: 400 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const validationResult = MoveCourseRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid request", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const { directoryPath } = validationResult.data;

    // Check if course exists and belongs to user
    const { data: existingCourse, error: courseError } = await supabase
      .from("courses")
      .select("id, name, directory_path")
      .eq("id", courseId)
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .single();

    if (courseError || !existingCourse) {
      return NextResponse.json(
        { error: "Course not found" },
        { status: 404 }
      );
    }

    // Check if target folder exists (unless moving to root)
    if (directoryPath !== "/") {
      const { data: targetFolder, error: folderError } = await supabase
        .from("courses")
        .select("directory_path")
        .eq("user_id", user.id)
        .eq("directory_path", directoryPath)
        .is("deleted_at", null)
        .limit(1);

      if (folderError) {
        console.error("Failed to check target folder:", folderError);
        throw new Error("Failed to validate target folder");
      }

      if (!targetFolder || targetFolder.length === 0) {
        return NextResponse.json(
          { error: "Target folder does not exist" },
          { status: 400 }
        );
      }
    }

    // Update course directory path
    const { data: updatedCourse, error: updateError } = await supabase
      .from("courses")
      .update({ directory_path: directoryPath })
      .eq("id", courseId)
      .eq("user_id", user.id)
      .select(`
        id,
        name,
        description,
        directory_path,
        metadata,
        created_at,
        updated_at,
        course_progress (
          current_module,
          current_lesson,
          performance,
          last_accessed_at,
          completed_at
        )
      `)
      .single();

    if (updateError) {
      console.error("Failed to update course:", updateError);
      throw new Error("Failed to move course");
    }

    return NextResponse.json({
      data: updatedCourse,
      message: "Course moved successfully",
    });

  } catch (error) {
    console.error("Move course error:", error);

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