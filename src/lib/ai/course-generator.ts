import { generateObject } from "ai";
import { openai } from "@ai-sdk/openai";
import { CourseJSONSchema, CoursePreferences, CourseJSON } from "@/types/course";
import { getCourseGenerationPrompt } from "@/ai/prompts/course-generator";

export interface GenerateCourseParams {
  content: string;
  preferences: CoursePreferences;
  courseName: string;
}

export async function generateCourse({
  content,
  preferences,
  courseName,
}: GenerateCourseParams): Promise<CourseJSON> {
  const prompt = getCourseGenerationPrompt(content, preferences, courseName);

  try {
    const { object } = await generateObject({
      model: openai("gpt-5"),
      schema: CourseJSONSchema,
      prompt,
    });

    return object;
  } catch (error) {
    console.error("Course generation failed:", error);
    throw new Error("Failed to generate course. Please try again.");
  }
}

export function estimateCourseHours(preferences: CoursePreferences): number {
  const timeMapping: Record<CoursePreferences["timeAvailable"], number> = {
    "15min": 0.25,
    "30min": 0.5,
    "1hour": 1,
    "3hours": 3,
    "1day": 8,
    "3days": 24,
    "1week": 40,
    "2weeks": 80,
  };

  return timeMapping[preferences.timeAvailable];
}
