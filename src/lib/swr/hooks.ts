/**
 * Custom SWR Hooks for Course Data
 *
 * Reusable hooks for fetching course-related data with SWR.
 */

import useSWR, { mutate } from 'swr';
import useSWRMutation from 'swr/mutation';
import type { Course, CourseWithProgress, CourseProgress, GenerateCourseRequest } from '@/types/course';
import type { FolderTree, CreateFolderRequest, DeleteFolderResponse, MoveCourseRequest } from '@/types/folder';
import type { UserStreaksResponse } from '@/types/streak';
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
        // Force immediate revalidation of courses list
        mutate('/api/courses', undefined, { revalidate: true });
      },
    }
  );

  return {
    generateCourse: trigger,
    isGenerating: isMutating,
    error,
  };
}

/**
 * Hook to fetch folder tree for the current user
 */
export function useFolders() {
  const { data, error, isLoading, mutate } = useSWR<FolderTree[]>(
    '/api/folders',
    fetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 2000, // 2 second deduplication (reduced from 5s)
    }
  );

  return {
    folders: data,
    isLoading,
    isError: error,
    mutate,
  };
}

/**
 * Mutation hook for creating a new folder
 */
async function createFolderMutation(
  url: string,
  { arg }: { arg: CreateFolderRequest }
): Promise<{ path: string; name: string; parentPath: string; courseCount: number; depth: number }> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(arg),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Failed to create folder' }));
    throw new FetchError(
      errorData.error || 'Failed to create folder',
      response.status,
      errorData
    );
  }

  const json = await response.json();
  return json.data;
}

export function useCreateFolder() {
  const { trigger, isMutating, error } = useSWRMutation(
    '/api/folders',
    createFolderMutation,
    {
      onSuccess: () => {
        // Force immediate revalidation of folders list
        mutate('/api/folders', undefined, { revalidate: true });
      },
    }
  );

  return {
    createFolder: trigger,
    isCreating: isMutating,
    error,
  };
}

/**
 * Mutation hook for deleting a folder
 */
async function deleteFolderMutation(
  url: string,
  { arg }: { arg: { path: string } }
): Promise<DeleteFolderResponse> {
  const response = await fetch(`${url}?path=${encodeURIComponent(arg.path)}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Failed to delete folder' }));
    throw new FetchError(
      errorData.error || 'Failed to delete folder',
      response.status,
      errorData
    );
  }

  return response.json();
}

export function useDeleteFolder() {
  const { trigger, isMutating, error } = useSWRMutation(
    '/api/folders',
    deleteFolderMutation,
    {
      onSuccess: () => {
        // Force immediate revalidation of both folders and courses
        mutate('/api/folders', undefined, { revalidate: true });
        mutate('/api/courses', undefined, { revalidate: true });
      },
    }
  );

  return {
    deleteFolder: trigger,
    isDeleting: isMutating,
    error,
  };
}

/**
 * Mutation hook for moving a course to a different folder
 */
async function moveCourseMutation(
  url: string,
  { arg }: { arg: MoveCourseRequest & { courseId: string } }
): Promise<CourseWithProgress> {
  const { courseId, ...body } = arg;
  const response = await fetch(`/api/courses/${courseId}/move`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Failed to move course' }));
    throw new FetchError(
      errorData.error || 'Failed to move course',
      response.status,
      errorData
    );
  }

  const json = await response.json();
  return json.data;
}

export function useMoveCourse() {
  const { trigger, isMutating, error } = useSWRMutation(
    'move-course', // Dummy key since we construct the URL in the mutation
    moveCourseMutation,
    {
      onSuccess: () => {
        // Force immediate revalidation of both folders and courses
        mutate('/api/folders', undefined, { revalidate: true });
        mutate('/api/courses', undefined, { revalidate: true });
      },
    }
  );

  return {
    moveCourse: trigger,
    isMoving: isMutating,
    error,
  };
}

/**
 * Hook to fetch the next question for a course
 *
 * Uses SWR to prevent duplicate requests from React Strict Mode.
 * The endpoint is safe for SWR because it returns existing unanswered
 * questions from session_memory before generating new ones.
 */
export function useNextQuestion(courseId: string | null, shouldFetch: boolean) {
  const { data, error, isLoading, mutate } = useSWR<{
    question: string;
    questionType: string;
    targetBackgroundTerm?: string;
    targetTopic?: string;
    targetItem?: string;
    concept?: string;
    backgroundType?: string;
    fields?: string[];
  }>(
    // Only fetch when explicitly requested (not on mount)
    shouldFetch && courseId ? `/api/courses/${courseId}/learn/question` : null,
    fetcher,
    {
      revalidateOnFocus: false, // Don't refetch when tab regains focus
      revalidateOnReconnect: false, // Don't refetch on reconnect
      dedupingInterval: 2000, // Dedupe within 2 seconds (fixes React Strict Mode)
      shouldRetryOnError: false, // Don't retry failed requests
    }
  );

  return {
    question: data,
    isLoading,
    isError: error,
    mutate, // Allows manual revalidation after answer submission
  };
}

/**
 * Hook to fetch global user streaks
 */
export function useUserStreaks() {
  const { data, error, isLoading, mutate } = useSWR<UserStreaksResponse>(
    '/api/user/streaks',
    fetcher,
    {
      revalidateOnFocus: true, // Refresh when tab regains focus to show updated streaks
      dedupingInterval: 5000, // Dedupe requests within 5 seconds
    }
  );

  return {
    streaks: data,
    isLoading,
    isError: error,
    mutate,
  };
}
