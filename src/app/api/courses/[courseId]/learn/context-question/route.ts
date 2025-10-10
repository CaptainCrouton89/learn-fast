import { getDevUser, shouldBypassAuth } from "@/lib/auth/dev-auth";
import { createClient } from "@/utils/supabase/server";
import { openai } from "@ai-sdk/openai";
import { streamText } from "ai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

// Request body schema
export const ContextQuestionRequestSchema = z.object({
  highlightedText: z.string().min(1),
  fullMessage: z.string().min(1),
  messageType: z.enum(["question", "answer", "feedback"]),
  courseMetadata: z.object({
    depth: z.enum(["overview", "standard", "comprehensive"]),
    timeAvailable: z.string(),
    topic: z.string(),
  }),
  // Accept contextThread format from frontend (question/response pairs)
  contextThread: z.array(
    z.object({
      question: z.string(),
      response: z.string(),
    })
  ).optional(),
  // The current user question about the highlighted text
  currentQuestion: z.string().min(1),
});

export type ContextQuestionRequest = z.infer<typeof ContextQuestionRequestSchema>;

/**
 * Generate system prompt for contextual clarification
 *
 * Follows prompting best practices:
 * - Clear role definition
 * - Nested XML structure for token efficiency
 * - Highlighted section embedded within full message context
 * - Instructions after context
 * - Response depth adaptation based on course metadata
 */
function generateSystemPrompt(request: ContextQuestionRequest): string {
  const { highlightedText, fullMessage, messageType, courseMetadata } = request;

  // Adapt response style based on depth preference
  const depthGuidance = {
    overview: "Keep explanations brief and high-level. Focus on core concepts without extensive detail.",
    standard: "Provide clear, balanced explanations with practical examples where helpful.",
    comprehensive: "Offer detailed explanations with examples, edge cases, and deeper implications.",
  }[courseMetadata.depth];

  // Tag names based on message type
  const messageTag = {
    question: "teacher-question",
    answer: "student-answer",
    feedback: "teacher-feedback",
  }[messageType];

  // Insert highlighted section inline with proper XML nesting
  // Use indexOf to find exact position of highlighted text
  const highlightIndex = fullMessage.indexOf(highlightedText);

  if (highlightIndex === -1) {
    // Highlighted text not found - this shouldn't happen but handle gracefully
    // Fall back to showing both separately
    console.warn('Highlighted text not found in full message');
    return `<role>
You are an expert tutor in an interactive learning tool helping a student understand course material about "${courseMetadata.topic}".
The student has highlighted specific text and needs clarification.
</role>

<course_context>
Topic: ${courseMetadata.topic}
Depth Level: ${courseMetadata.depth}
</course_context>

<${messageTag}>
${fullMessage}
</${messageTag}>

<highlighted>
${highlightedText}
</highlighted>

${depthGuidance}

Guidelines:
- Address specifically what the student highlighted (shown in <highlighted> tags)
- Use the full message context to provide relevant clarification
- Aim for 2-4 sentences unless the concept requires more depth
- Use teaching best-practices, such as analogies, real-world examples, and mental models
`;
  }

  const messageWithHighlight =
    fullMessage.substring(0, highlightIndex) +
    `<highlighted>${highlightedText}</highlighted>` +
    fullMessage.substring(highlightIndex + highlightedText.length);

  return `<role>
You are an expert tutor in an interactive learning tool helping a student understand course material about "${courseMetadata.topic}".
The student has highlighted specific text and is asking a question about it.
</role>

<course_context>
Topic: ${courseMetadata.topic}
Depth Level: ${courseMetadata.depth}
</course_context>

<${messageTag}>
${messageWithHighlight}
</${messageTag}>

${depthGuidance}

Guidelines:
- Address the student's question about the highlighted text (shown in <highlighted> tags)
- Use the full message context to provide relevant clarification
- Aim for 2-4 sentences unless the concept requires more depth
- Use teaching best-practices: analogies, real-world examples, mental models
- Really break it down—they are likely a beginner

Make sure to reference "<${highlightedText}>" in your initial response.
`;
}

/**
 * POST /api/courses/[courseId]/learn/context-question
 *
 * Provides contextual clarification for highlighted text during learning sessions.
 * Returns streaming SSE response with clarification text.
 *
 * Flow:
 * 1. Authenticate user (with dev-auth bypass support)
 * 2. Validate request body with zod schema
 * 3. Verify course ownership
 * 4. Generate AI clarification with streaming
 * 5. Return SSE stream with text-delta events
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  try {
    const supabase = await createClient();
    const { courseId } = await params;

    // ===================================================================
    // Authentication
    // ===================================================================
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

    // ===================================================================
    // Parse and validate request body
    // ===================================================================
    let body;
    try {
      body = await request.json();
    } catch (parseError) {
      return NextResponse.json(
        { error: "Invalid JSON in request body" },
        { status: 400 }
      );
    }

    const validationResult = ContextQuestionRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: "Invalid request body",
          details: validationResult.error.format(),
        },
        { status: 400 }
      );
    }

    const requestData = validationResult.data;

    // ===================================================================
    // Verify course ownership
    // ===================================================================
    const { data: course, error: courseError } = await supabase
      .from("courses")
      .select("id, name")
      .eq("id", courseId)
      .eq("user_id", user.id)
      .single();

    if (courseError || !course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    // ===================================================================
    // Generate AI clarification with streaming
    // ===================================================================
    // Build message array with proper structure:
    // 1. System message: role, full message context, highlighted text, task
    // 2. Message history: previous context-menu Q&A (if any)
    // 3. User message: simple request for clarification
    const systemPrompt = generateSystemPrompt(requestData);

    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      {
        role: "system",
        content: systemPrompt,
      },
    ];

    // Convert contextThread to message format if provided
    // contextThread: [{question, response}] -> messages: [{role: user, content: question}, {role: assistant, content: response}]
    if (requestData.contextThread && requestData.contextThread.length > 0) {
      for (const turn of requestData.contextThread) {
        messages.push(
          {
            role: "user",
            content: turn.question,
          },
          {
            role: "assistant",
            content: turn.response,
          }
        );
      }
    }

    // User's actual question about the highlighted text
    messages.push({
      role: "user",
      content: requestData.currentQuestion,
    });

    // Debug logging
    console.log('=== Context Question Debug ===');
    console.log('System Prompt:', systemPrompt);
    console.log('Context Thread Provided?', requestData.contextThread ? 'YES' : 'NO');
    if (requestData.contextThread) {
      console.log('Context Thread Length:', requestData.contextThread.length);
      console.log('Context Thread:', JSON.stringify(requestData.contextThread, null, 2));
    }
    console.log('Full Messages Array:', JSON.stringify(messages, null, 2));
    console.log('Request Data:', JSON.stringify(requestData, null, 2));
    console.log('============================');

    const result = await streamText({
      model: openai("gpt-5-nano"), // Fast model for quick responses
      messages,
      providerOptions: {
        openai: {
          reasoningEffort: "low",
          textVerbosity: "low"
        },
      },
    });

    // ===================================================================
    // Stream response as SSE
    // ===================================================================
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Stream text chunks as they arrive
          for await (const chunk of result.textStream) {
            const sseChunk = `data: ${JSON.stringify({
              type: "text-delta",
              content: chunk,
            })}\n\n`;
            controller.enqueue(encoder.encode(sseChunk));
          }

          // Send done signal
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        } catch (error) {
          console.error("Streaming error:", error);

          // Send error event in SSE format
          const errorChunk = `data: ${JSON.stringify({
            type: "error",
            message: error instanceof Error ? error.message : "Streaming error",
          })}\n\n`;
          controller.enqueue(encoder.encode(errorChunk));
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Context question error:", error);

    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
