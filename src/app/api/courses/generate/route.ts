import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { GenerateCourseRequestSchema, CourseMetadataSchema } from "@/types/course";
import { generateCourse, estimateCourseHours } from "@/lib/ai/course-generator";
import { shouldBypassAuth, getDevUser } from "@/lib/auth/dev-auth";

export async function POST(request: NextRequest) {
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

    // Parse and validate request body
    const body = await request.json();
    const validationResult = GenerateCourseRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid request", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const { name, content, preferences, directoryPath } = validationResult.data;

    // Generate course using AI
    const courseData = await generateCourse({
      content,
      preferences,
      courseName: name,
    });

    const estimatedHours = estimateCourseHours(preferences);

    // Construct and validate metadata
    const metadata = CourseMetadataSchema.parse({
      source_type: validationResult.data.contentType,
      sources: [content],
      depth: preferences.depth,
      estimated_hours: estimatedHours,
      generated_at: new Date().toISOString(),
    });

    // Save course to database
    const { data: course, error: dbError } = await supabase
      .from("courses")
      .insert({
        user_id: user.id,
        name,
        description: `${courseData.concepts.length} concepts covering ${courseData.concepts.map((c: { name: string }) => c.name).join(", ")}`,
        directory_path: directoryPath,
        course_data: courseData,
        metadata,
      })
      .select()
      .single();

    if (dbError) {
      console.error("Database error:", dbError);
      throw new Error("Failed to save course");
    }

    // Create initial progress record
    const { error: progressError } = await supabase
      .from("course_progress")
      .insert({
        user_id: user.id,
        course_id: course.id,
        current_module: 0,
        current_lesson: 0,
      });

    if (progressError) {
      console.error("Progress creation error:", progressError);
      // Don't fail the request if progress creation fails
    }

    return NextResponse.json({
      data: {
        courseId: course.id,
        course: courseData,
        estimatedHours,
      },
      message: "Course generated successfully",
    });

  } catch (error) {
    console.error("Course generation error:", error);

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
