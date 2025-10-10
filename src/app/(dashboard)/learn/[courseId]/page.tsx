"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { LearningCanvas } from "@/components/learning/learning-canvas";
import { ProgressSidebar } from "@/components/learning/progress-sidebar";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Menu, X } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { CourseJSON, CourseProgress, ConceptProgressTracking } from "@/types/course";

interface Course {
  id: string;
  name: string;
  course_data: CourseJSON;
  course_progress: CourseProgress[];
}

export default function LearnPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = use(params);
  const router = useRouter();
  const [course, setCourse] = useState<Course | null>(null);
  const [progress, setProgress] = useState<CourseProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    loadCourse();
  }, [courseId]);

  async function loadCourse() {
    try {
      const response = await fetch(`/api/courses/${courseId}`);
      if (!response.ok) throw new Error("Failed to load course");

      const { data } = await response.json();
      setCourse(data);

      if (data.course_progress?.[0]) {
        setProgress(data.course_progress[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  }

  function handleProgressUpdate(progressData: {
    concepts_progress: Record<string, ConceptProgressTracking> | null;
    current_concept: string | null;
    current_phase: string | null;
  }) {
    setProgress((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        concepts_progress: progressData.concepts_progress,
        current_concept: progressData.current_concept,
        current_phase: progressData.current_phase,
      };
    });
  }

  async function updateProgress() {
    if (!progress) return;

    try {
      await fetch(`/api/courses/${courseId}/progress`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentModule: progress.current_module,
          currentLesson: progress.current_lesson,
        }),
      });
    } catch (err) {
      console.error("Failed to update progress:", err);
    }
  }

  function handleSelectLesson(moduleIndex: number, lessonIndex: number) {
    if (progress) {
      setProgress({
        ...progress,
        current_module: moduleIndex,
        current_lesson: lessonIndex,
      });
      setSidebarOpen(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-muted-foreground">Loading course...</p>
      </div>
    );
  }

  if (error || !course || !progress) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4">
        <p className="text-destructive">{error || "Course not found"}</p>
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
            Module {progress.current_module + 1} · Lesson{" "}
            {progress.current_lesson + 1}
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
              }}
              progress={progress}
              onConceptSelect={(conceptName) => {
                // TODO: Implement concept navigation
                console.log("Selected concept:", conceptName);
                setSidebarOpen(false);
              }}
            />
          </SheetContent>
        </Sheet>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Learning canvas */}
        <main className="flex-1 overflow-hidden">
          <LearningCanvas
            courseId={courseId}
            currentPhase={progress.current_phase || "initialization"}
            currentConcept={progress.current_concept || undefined}
            onProgressUpdate={handleProgressUpdate}
          />
        </main>

        {/* Desktop sidebar - fixed on right */}
        <aside className="hidden lg:block w-80 h-full border-l bg-muted/30 overflow-hidden">
          <ProgressSidebar
            course={{
              name: course.name,
              concepts: course.course_data.concepts,
            }}
            progress={progress}
            onConceptSelect={(conceptName) => {
              // TODO: Implement concept navigation
              console.log("Selected concept:", conceptName);
            }}
          />
        </aside>
      </div>
    </div>
  );
}
