/**
 * AI Course Generation Service
 * Generates structured courses using OpenAI and Vercel AI SDK
 */

import { CourseJSON, CourseJSONSchema, CoursePreferences } from "@/types/course";
import { getCourseGenerationPrompt } from "@/ai/prompts/course-generator";
import { openai } from "@ai-sdk/openai";
import { generateObject } from "ai";

interface GenerateCourseParams {
  content: string;
  preferences: CoursePreferences;
  courseName: string;
}

/**
 * Generate a complete course structure using AI
 */
export async function generateCourse({
  content,
  preferences,
  courseName,
}: GenerateCourseParams): Promise<CourseJSON> {
  try {
    const prompt = getCourseGenerationPrompt(content, preferences, courseName);

    const { object } = await generateObject({
      model: openai("gpt-4.1"),
      schema: CourseJSONSchema,
      prompt,
    });

    return object;
  } catch (error) {
    console.error("Course generation failed:", error);
    throw new Error("Failed to generate course. Please try again.");
  }
}

/**
 * Calculate estimated hours from course preferences
 */
export function estimateCourseHours(preferences: CoursePreferences): number {
  const timeScaling: Record<typeof preferences.timeAvailable, number> = {
    "15min": 0.25,
    "30min": 0.5,
    "1hour": 1,
    "3hours": 3,
    "1day": 8,
    "3days": 18,
    "1week": 30,
    "2weeks": 60,
  };

  return timeScaling[preferences.timeAvailable];
}
