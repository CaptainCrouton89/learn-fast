"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import { LearningCanvas } from "@/components/learning/learning-canvas";
import { ProgressSidebar } from "@/components/learning/progress-sidebar";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Menu, X } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { CourseProgress, ConceptProgressTracking } from "@/types/course";
import { useCourseData } from "@/lib/swr/hooks";

export default function LearnPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = use(params);
  const router = useRouter();
  const { course, progress, isLoading, isError, mutateProgress } = useCourseData(courseId);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Local state for optimistic updates
  const [localProgress, setLocalProgress] = useState<CourseProgress | null>(null);

  // Use local progress if available, otherwise use SWR progress
  const currentProgress = localProgress || progress;

  function handleProgressUpdate(progressData: {
    concepts_progress: Record<string, ConceptProgressTracking> | null;
    current_concept: string | null;
    current_phase: string | null;
    background_knowledge_progress: Record<string, import("@/types/course").BackgroundKnowledgeProgress> | null;
  }) {
    setLocalProgress((prev) => {
      const base = prev || progress;
      if (!base) return null;
      return {
        ...base,
        concepts_progress: progressData.concepts_progress,
        current_concept: progressData.current_concept,
        current_phase: progressData.current_phase,
        background_knowledge_progress: progressData.background_knowledge_progress,
      };
    });
  }

  async function handleSkipPhase() {
    if (!currentProgress || !course) return;

    try {
      // Call API to skip current phase and transition to next
      // Server calculates the correct next phase based on course structure
      const response = await fetch(`/api/courses/${courseId}/skip-phase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPhase: currentProgress.current_phase,
        }),
      });

      if (!response.ok) throw new Error('Failed to skip phase');

      const { updatedProgress, shouldRefetchQuestion } = await response.json();

      // Update local state with new phase
      setLocalProgress(updatedProgress);

      // Revalidate SWR cache to get fresh data
      await mutateProgress();

      // If backend cleared session_memory, trigger canvas refresh
      // The key prop on LearningCanvas will force remount on phase change
      if (shouldRefetchQuestion) {
        console.log('[SkipPhase] Session memory cleared, LearningCanvas will reinitialize');
      }
    } catch (err) {
      console.error('Failed to skip phase:', err);
      alert('Failed to skip phase. Please try again.');
    }
  }

  async function updateProgress() {
    if (!currentProgress) return;

    try {
      await fetch(`/api/courses/${courseId}/progress`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentModule: currentProgress.current_module,
          currentLesson: currentProgress.current_lesson,
        }),
      });
    } catch (err) {
      console.error("Failed to update progress:", err);
    }
  }

  function handleSelectLesson(moduleIndex: number, lessonIndex: number) {
    if (currentProgress) {
      setLocalProgress({
        ...currentProgress,
        current_module: moduleIndex,
        current_lesson: lessonIndex,
      });
      setSidebarOpen(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-muted-foreground">Loading course...</p>
      </div>
    );
  }

  if (isError || !course || !currentProgress) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4">
        <p className="text-destructive">
          {isError ? "Failed to load course" : "Course not found"}
        </p>
        <Button onClick={() => router.push("/dashboard")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="border-b p-4 flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/dashboard")}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>

        <div className="flex-1">
          <h1 className="font-semibold">{course.name}</h1>
          <p className="text-sm text-muted-foreground">
            Module {currentProgress.current_module + 1} · Lesson{" "}
            {currentProgress.current_lesson + 1}
          </p>
        </div>

        {/* Mobile sidebar toggle */}
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetTrigger asChild className="lg:hidden">
            <Button variant="outline" size="icon">
              {sidebarOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="p-0 w-80">
            <ProgressSidebar
              course={{
                name: course.name,
                concepts: course.course_data.concepts,
                backgroundKnowledge: course.course_data.backgroundKnowledge,
              }}
              progress={currentProgress}
              onConceptSelect={(conceptName) => {
                // TODO: Implement concept navigation
                console.log("Selected concept:", conceptName);
                setSidebarOpen(false);
              }}
              onSkipPhase={handleSkipPhase}
            />
          </SheetContent>
        </Sheet>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Learning canvas */}
        <main className="flex-1 overflow-hidden">
          <LearningCanvas
            key={currentProgress.current_phase || "initialization"}
            courseId={courseId}
            currentPhase={currentProgress.current_phase || "initialization"}
            currentConcept={currentProgress.current_concept || undefined}
            onProgressUpdate={handleProgressUpdate}
          />
        </main>

        {/* Desktop sidebar - fixed on right */}
        <aside className="hidden lg:block w-80 h-full border-l bg-muted/30 overflow-hidden">
          <ProgressSidebar
            course={{
              name: course.name,
              concepts: course.course_data.concepts,
              backgroundKnowledge: course.course_data.backgroundKnowledge,
            }}
            progress={currentProgress}
            onConceptSelect={(conceptName) => {
              // TODO: Implement concept navigation
              console.log("Selected concept:", conceptName);
            }}
            onSkipPhase={handleSkipPhase}
          />
        </aside>
      </div>
    </div>
  );
}
