/**
 * Custom SWR Hooks for Course Data
 *
 * Reusable hooks for fetching course-related data with SWR.
 */

import useSWR, { mutate } from 'swr';
import useSWRMutation from 'swr/mutation';
import type { Course, CourseWithProgress, CourseProgress, GenerateCourseRequest } from '@/types/course';
import { fetcher, FetchError } from './fetcher';

/**
 * Hook to fetch list of all courses for the current user
 */
export function useCourses() {
  const { data, error, isLoading, mutate } = useSWR<CourseWithProgress[]>(
    '/api/courses',
    fetcher,
    {
      revalidateOnFocus: false, // Don't refetch when tab regains focus
      dedupingInterval: 2000, // Dedupe requests within 2 seconds (fixes Strict Mode double-firing)
    }
  );

  return {
    courses: data,
    isLoading,
    isError: error,
    mutate, // Allows manual revalidation
  };
}

/**
 * Hook to fetch a single course by ID
 */
export function useCourse(courseId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<Course>(
    courseId ? `/api/courses/${courseId}` : null, // Don't fetch if courseId is null
    fetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 2000,
    }
  );

  return {
    course: data,
    isLoading,
    isError: error,
    mutate,
  };
}

/**
 * Hook to fetch course progress
 */
export function useCourseProgress(courseId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<CourseProgress>(
    courseId ? `/api/courses/${courseId}/progress` : null,
    fetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 2000,
    }
  );

  return {
    progress: data,
    isLoading,
    isError: error,
    mutate,
  };
}

/**
 * Combined hook to fetch both course and progress data
 * Useful for pages that need both datasets
 */
export function useCourseData(courseId: string | null) {
  const { course, isLoading: courseLoading, isError: courseError, mutate: mutateCourse } = useCourse(courseId);
  const { progress, isLoading: progressLoading, isError: progressError, mutate: mutateProgress } = useCourseProgress(courseId);

  return {
    course,
    progress,
    isLoading: courseLoading || progressLoading,
    isError: courseError || progressError,
    mutateCourse,
    mutateProgress,
  };
}

/**
 * Hook to fetch course metadata (lighter than full course fetch)
 * Extracts just the metadata fields needed for learning initialization
 */
export function useCourseMetadata(courseId: string | null) {
  const { course, isLoading, isError } = useCourse(courseId);

  const metadata = course ? {
    depth: course.metadata.depth,
    timeAvailable: course.metadata.estimated_hours ? `${course.metadata.estimated_hours}hour` : "1hour",
    topic: course.course_data.name || course.name || "the course material",
  } : null;

  return {
    metadata,
    isLoading,
    isError,
  };
}

/**
 * Mutation hook for generating a new course
 */
async function generateCourseMutation(
  url: string,
  { arg }: { arg: GenerateCourseRequest }
): Promise<{ courseId: string; course: unknown; estimatedHours: number }> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(arg),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Failed to generate course' }));
    throw new FetchError(
      errorData.error || 'Failed to generate course',
      response.status,
      errorData
    );
  }

  const json = await response.json();

  // API returns { data: { courseId, course, estimatedHours }, message }
  if (json && typeof json === 'object' && 'data' in json) {
    return json.data;
  }

  return json;
}

export function useGenerateCourse() {
  const { trigger, isMutating, error } = useSWRMutation(
    '/api/courses/generate',
    generateCourseMutation,
    {
      onSuccess: () => {
        // Revalidate courses list after successful generation
        mutate('/api/courses');
      },
    }
  );

  return {
    generateCourse: trigger,
    isGenerating: isMutating,
    error,
  };
}
