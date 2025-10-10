import { streamText } from "ai";
import { openai } from "@ai-sdk/openai";
import { CourseJSON } from "@/types/course";
import { getLearningTutorPrompt } from "@/ai/prompts/course-generator";
import type { CoreMessage } from "ai";

export interface TutorMessage {
  role: "user" | "assistant";
  content: string;
}

export interface LearningContext {
  courseData: CourseJSON;
  currentModule: number;
  currentLesson: number;
  conversationHistory: TutorMessage[];
}

export async function streamTutorResponse(
  context: LearningContext,
  modelMessages: CoreMessage[]
) {
  const systemPrompt = getLearningTutorPrompt(
    JSON.stringify(context.courseData, null, 2),
    context.currentModule,
    context.currentLesson,
    context.conversationHistory
  );

  const result = streamText({
    model: openai("gpt-4.1"),
    system: systemPrompt,
    messages: modelMessages,
  });

  return result;
}
