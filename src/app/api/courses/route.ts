import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { shouldBypassAuth, getDevUser } from "@/lib/auth/dev-auth";

export async function GET(request: NextRequest) {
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

    // Get query parameters
    const searchParams = request.nextUrl.searchParams;
    const directoryPath = searchParams.get("directory") || "/";

    // Get courses (exclude folder placeholders)
    let query = supabase
      .from("courses")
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
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .neq("name", "__FOLDER_PLACEHOLDER__")
      .order("created_at", { ascending: false });

    if (directoryPath !== "/") {
      query = query.eq("directory_path", directoryPath);
    }

    const { data: courses, error: coursesError } = await query;

    if (coursesError) {
      console.error("Courses query error:", coursesError);
      throw new Error("Failed to fetch courses");
    }

    return NextResponse.json({
      data: courses,
    });

  } catch (error) {
    console.error("Get courses error:", error);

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
