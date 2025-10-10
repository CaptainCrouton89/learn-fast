import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { streamTutorResponse } from "@/lib/ai/learning-tutor";
import { convertToModelMessages } from "ai";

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

    // Parse request body - useChat sends messages array
    const { messages, context } = await request.json();

    // Convert UI messages to model format
    const modelMessages = convertToModelMessages(messages || []);

    // Stream AI response
    const result = await streamTutorResponse(
      {
        courseData: course.course_data,
        currentModule: context.moduleIndex,
        currentLesson: context.lessonIndex,
        conversationHistory: progress.session_memory?.messages || [],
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
