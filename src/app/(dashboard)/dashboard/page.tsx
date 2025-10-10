"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CourseCard } from "@/components/dashboard/course-card";
import { CreateCourseWizard } from "@/components/courses/create-course-wizard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { CourseMetadata } from "@/types/course";

interface Course {
  id: string;
  name: string;
  description: string;
  metadata: CourseMetadata;
  created_at: string;
  course_progress?: Array<{
    current_module: number;
    current_lesson: number;
    performance: {
      comprehension_scores: number[];
      flashcard_accuracy: number;
      time_spent: number;
      correct_answers?: number;
      total_questions?: number;
    };
    last_accessed_at: string;
    completed_at?: string;
  }>;
}

export default function DashboardPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showWizard, setShowWizard] = useState(false);

  useEffect(() => {
    loadCourses();
  }, []);

  async function loadCourses() {
    try {
      const response = await fetch("/api/courses");
      if (!response.ok) throw new Error("Failed to load courses");

      const { data } = await response.json();
      setCourses(data);
    } catch (error) {
      console.error("Load courses error:", error);
      toast.error("Failed to load courses");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(courseId: string) {
    if (!confirm("Are you sure you want to delete this course?")) return;

    try {
      const response = await fetch(`/api/courses/${courseId}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete course");

      toast.success("Course deleted");
      loadCourses();
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Failed to delete course");
    }
  }

  function handleStart(courseId: string) {
    router.push(`/learn/${courseId}`);
  }

  const filteredCourses = courses.filter((course) =>
    course.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeCourses = filteredCourses.filter(
    (course) => !course.course_progress?.[0]?.completed_at
  );
  const completedCourses = filteredCourses.filter(
    (course) => course.course_progress?.[0]?.completed_at
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                <Sparkles className="h-8 w-8 text-primary" />
                LearnFast
              </h1>
              <p className="text-muted-foreground mt-1">
                AI-powered adaptive learning
              </p>
            </div>

            <Button onClick={() => setShowWizard(true)} size="lg">
              <Plus className="h-4 w-4 mr-2" />
              New Course
            </Button>
          </div>

          {/* Search */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search courses..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="container mx-auto px-4 py-8">
        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading courses...</p>
          </div>
        ) : courses.length === 0 ? (
          <div className="text-center py-12">
            <div className="max-w-md mx-auto space-y-4">
              <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                <Sparkles className="h-12 w-12 text-primary" />
              </div>
              <h2 className="text-2xl font-semibold">
                Welcome to LearnFast!
              </h2>
              <p className="text-muted-foreground">
                Create your first AI-powered course to start learning
                efficiently.
              </p>
              <Button onClick={() => setShowWizard(true)} size="lg">
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Course
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Active Courses */}
            {activeCourses.length > 0 && (
              <section>
                <h2 className="text-2xl font-semibold mb-4">
                  Active Courses ({activeCourses.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {activeCourses.map((course) => (
                    <CourseCard
                      key={course.id}
                      id={course.id}
                      name={course.name}
                      description={course.description}
                      metadata={course.metadata}
                      progress={course.course_progress?.[0]}
                      createdAt={course.created_at}
                      onStart={() => handleStart(course.id)}
                      onDelete={() => handleDelete(course.id)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Completed Courses */}
            {completedCourses.length > 0 && (
              <section>
                <h2 className="text-2xl font-semibold mb-4">
                  Completed ({completedCourses.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {completedCourses.map((course) => (
                    <CourseCard
                      key={course.id}
                      id={course.id}
                      name={course.name}
                      description={course.description}
                      metadata={course.metadata}
                      progress={course.course_progress?.[0]}
                      createdAt={course.created_at}
                      onStart={() => handleStart(course.id)}
                      onDelete={() => handleDelete(course.id)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* No results */}
            {filteredCourses.length === 0 && (
              <div className="text-center py-12">
                <p className="text-muted-foreground">
                  No courses found matching "{searchQuery}"
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      <CreateCourseWizard open={showWizard} onOpenChange={setShowWizard} />
    </div>
  );
}
