"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CourseCard } from "@/components/dashboard/course-card";
import { CreateCourseWizard } from "@/components/courses/create-course-wizard";
import { DeleteCourseDialog } from "@/components/dashboard/delete-course-dialog";
import { FolderSidebar } from "@/components/dashboard/folder-sidebar";
import { FolderBreadcrumb } from "@/components/dashboard/folder-breadcrumb";
import { CreateFolderDialog } from "@/components/dashboard/create-folder-dialog";
import { StreakCard } from "@/components/dashboard/streak-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Sparkles, Folder } from "lucide-react";
import { toast } from "sonner";
import { useCourses } from "@/lib/swr/hooks";

export default function DashboardPage() {
  const router = useRouter();
  const { courses, isLoading, isError, mutate } = useCourses();
  const [searchQuery, setSearchQuery] = useState("");
  const [currentFolderPath, setCurrentFolderPath] = useState("/");
  const [showWizard, setShowWizard] = useState(false);
  const [showCreateFolderDialog, setShowCreateFolderDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean;
    courseId: string;
    courseName: string;
    isDeleting: boolean;
  }>({
    open: false,
    courseId: "",
    courseName: "",
    isDeleting: false,
  });

  function handleDeleteClick(courseId: string, courseName: string) {
    setDeleteDialog({
      open: true,
      courseId,
      courseName,
      isDeleting: false,
    });
  }

  async function handleDeleteConfirm() {
    setDeleteDialog(prev => ({ ...prev, isDeleting: true }));

    try {
      const response = await fetch(`/api/courses/${deleteDialog.courseId}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete course");

      toast.success("Course deleted");
      mutate();
      setDeleteDialog({
        open: false,
        courseId: "",
        courseName: "",
        isDeleting: false,
      });
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Failed to delete course");
      setDeleteDialog(prev => ({ ...prev, isDeleting: false }));
    }
  }

  function handleStart(courseId: string) {
    router.push(`/learn/${courseId}`);
  }

  // Filter courses by search query (global search across all folders)
  const searchedCourses = (courses || []).filter((course) =>
    course.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // If searching, show all results. Otherwise, filter by current folder
  const filteredCourses = searchQuery
    ? searchedCourses
    : searchedCourses.filter((course) => course.directory_path === currentFolderPath);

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

            <div className="flex gap-2">
              <Button onClick={() => setShowCreateFolderDialog(true)} variant="outline" size="lg">
                <Folder className="h-4 w-4 mr-2" />
                New Folder
              </Button>
              <Button onClick={() => setShowWizard(true)} size="lg">
                <Plus className="h-4 w-4 mr-2" />
                New Course
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content with sidebar */}
      <div className="flex h-[calc(100vh-180px)]">
        {/* Folder Sidebar */}
        <FolderSidebar
          currentPath={currentFolderPath}
          onNavigate={setCurrentFolderPath}
          onCreateFolder={() => setShowCreateFolderDialog(true)}
          className="w-64 hidden lg:flex"
        />

        {/* Main content area */}
        <main className="flex-1 overflow-auto">
          <div className="container mx-auto px-4 py-6">
            {/* Streak Card */}
            <div className="mb-6 max-w-sm">
              <StreakCard />
            </div>

            {/* Breadcrumb and Search */}
            <div className="mb-6 space-y-4">
              <FolderBreadcrumb
                path={currentFolderPath}
                onNavigate={setCurrentFolderPath}
              />

              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder={searchQuery ? "Searching all folders..." : "Search courses..."}
                  className="pl-10"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading courses...</p>
          </div>
        ) : isError ? (
          <div className="text-center py-12">
            <p className="text-destructive">Failed to load courses. Please try again.</p>
          </div>
        ) : !courses || courses.length === 0 ? (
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
                <div className="space-y-4">
                  {activeCourses.map((course) => (
                    <CourseCard
                      key={course.id}
                      id={course.id}
                      name={course.name}
                      description={course.description}
                      metadata={course.metadata}
                      progress={course.course_progress?.[0]}
                      createdAt={course.created_at}
                      directoryPath={course.directory_path ?? undefined}
                      onStart={() => handleStart(course.id)}
                      onDelete={() => handleDeleteClick(course.id, course.name)}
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
                <div className="space-y-4">
                  {completedCourses.map((course) => (
                    <CourseCard
                      key={course.id}
                      id={course.id}
                      name={course.name}
                      description={course.description}
                      metadata={course.metadata}
                      progress={course.course_progress?.[0]}
                      createdAt={course.created_at}
                      directoryPath={course.directory_path ?? undefined}
                      onStart={() => handleStart(course.id)}
                      onDelete={() => handleDeleteClick(course.id, course.name)}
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
          </div>
        </main>
      </div>

      <CreateCourseWizard
        open={showWizard}
        onOpenChange={setShowWizard}
      />

      <CreateFolderDialog
        open={showCreateFolderDialog}
        onOpenChange={setShowCreateFolderDialog}
        parentPath={currentFolderPath}
      />

      <DeleteCourseDialog
        open={deleteDialog.open}
        onOpenChange={(open) =>
          setDeleteDialog((prev) => ({ ...prev, open }))
        }
        courseName={deleteDialog.courseName}
        onConfirm={handleDeleteConfirm}
        isDeleting={deleteDialog.isDeleting}
      />
    </div>
  );
}
