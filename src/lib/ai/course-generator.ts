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

export function estimateCourseHours(course: CourseJSON): number {
  const totalMinutes = course.modules.reduce((total, module) => {
    const moduleMinutes = module.lessons.reduce((lessonTotal, lesson) => {
      return lessonTotal + lesson.estimatedMinutes;
    }, 0);
    return total + moduleMinutes;
  }, 0);

  return Math.round((totalMinutes / 60) * 10) / 10; // Round to 1 decimal place
}
