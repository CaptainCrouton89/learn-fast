import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { streamTutorResponse } from "@/lib/ai/learning-tutor";
import { convertToModelMessages } from "ai";
import { CourseJSONSchema, LearnRequestSchema, SessionMemorySchema } from "@/types/course";

export async function POST(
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

    // Get course data
    const { data: course, error: courseError } = await supabase
      .from("courses")
      .select("course_data")
      .eq("id", courseId)
      .eq("user_id", user.id)
      .single();

    if (courseError || !course) {
      return NextResponse.json(
        { error: "Course not found" },
        { status: 404 }
      );
    }

    // Get progress data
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

    // Validate request body
    const body = await request.json();
    const validationResult = LearnRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid request", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const { messages, context } = validationResult.data;

    // Validate course_data from database
    const courseDataResult = CourseJSONSchema.safeParse(course.course_data);
    if (!courseDataResult.success) {
      console.error("Invalid course data:", courseDataResult.error);
      throw new Error("Course data is corrupted. Please regenerate the course.");
    }

    // Validate session_memory from database
    const sessionMemoryResult = SessionMemorySchema.safeParse(progress.session_memory);
    if (!sessionMemoryResult.success) {
      console.error("Invalid session memory:", sessionMemoryResult.error);
      throw new Error("Session memory is corrupted. Please restart your learning session.");
    }

    // Convert UI messages to model format
    // Type assertion is safe here because:
    // 1. LearnRequestSchema validates messages as an array
    // 2. convertToModelMessages handles any invalid message structure gracefully
    const modelMessages = convertToModelMessages(messages as Parameters<typeof convertToModelMessages>[0] || []);

    // Stream AI response with validated data
    const result = await streamTutorResponse(
      {
        courseData: courseDataResult.data,
        currentModule: context.moduleIndex,
        currentLesson: context.lessonIndex,
        conversationHistory: sessionMemoryResult.data?.messages || [],
      },
      modelMessages
    );

    // Return UI message stream response for useChat
    return result.toUIMessageStreamResponse();

  } catch (error) {
    console.error("Learning session error:", error);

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
