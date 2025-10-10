"use client";

import { CourseJSON } from "@/types/course";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, Circle, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface CourseOutlineProps {
  course: CourseJSON;
  currentModule: number;
  currentLesson: number;
  completedLessons: string[];
  onSelectLesson: (moduleIndex: number, lessonIndex: number) => void;
}

export function CourseOutline({
  course,
  currentModule,
  currentLesson,
  completedLessons,
  onSelectLesson,
}: CourseOutlineProps) {
  const totalLessons = course.modules.reduce(
    (total, module) => total + module.lessons.length,
    0
  );
  const completedCount = completedLessons.length;
  const progressPercent = (completedCount / totalLessons) * 100;

  return (
    <div className="flex flex-col h-full border-r">
      <div className="p-4 border-b">
        <h2 className="font-semibold text-lg mb-2">{course.title}</h2>
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Progress</span>
            <span>
              {completedCount} / {totalLessons} lessons
            </span>
          </div>
          <Progress value={progressPercent} />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {course.modules.map((module, moduleIndex) => (
            <div key={module.id} className="space-y-2">
              <div className="flex items-start gap-2">
                <BookOpen className="h-4 w-4 mt-1 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="font-medium text-sm">{module.title}</h3>
                  <p className="text-xs text-muted-foreground">
                    {module.lessons.length} lessons
                  </p>
                </div>
              </div>

              <div className="ml-6 space-y-1">
                {module.lessons.map((lesson, lessonIndex) => {
                  const isCompleted = completedLessons.includes(lesson.id);
                  const isCurrent =
                    moduleIndex === currentModule &&
                    lessonIndex === currentLesson;

                  return (
                    <Button
                      key={lesson.id}
                      variant={isCurrent ? "secondary" : "ghost"}
                      size="sm"
                      className={cn(
                        "w-full justify-start text-left h-auto py-2",
                        isCurrent && "bg-secondary"
                      )}
                      onClick={() => onSelectLesson(moduleIndex, lessonIndex)}
                    >
                      <div className="flex items-start gap-2 w-full">
                        {isCompleted ? (
                          <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">
                            {lesson.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {lesson.estimatedMinutes} min
                          </p>
                        </div>
                      </div>
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      <div className="p-4 border-t">
        <div className="text-xs text-muted-foreground">
          <p>Estimated time: {course.metadata.totalEstimatedHours}h</p>
        </div>
      </div>
    </div>
  );
}
