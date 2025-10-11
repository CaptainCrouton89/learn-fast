"use client";

import { useState } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BookOpen, Clock, MoreVertical, Play, Trash2, FolderInput } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { CourseMetadata } from "@/types/course";
import { MoveCourseDialog } from "./move-course-dialog";

interface CourseCardProps {
  id: string;
  name: string;
  description: string;
  metadata: CourseMetadata;
  progress?: {
    current_module: number;
    current_lesson: number;
    performance: {
      comprehension_scores: number[];
      flashcard_accuracy: number;
      time_spent: number;
      correct_answers?: number;
      total_questions?: number;
    } | null;
    last_accessed_at: string;
    completed_at?: string | null;
  };
  createdAt: string;
  directoryPath?: string;
  onStart: () => void;
  onDelete: () => void;
}

export function CourseCard({
  id,
  name,
  description,
  metadata,
  progress,
  createdAt,
  directoryPath,
  onStart,
  onDelete,
}: CourseCardProps) {
  const [showMoveDialog, setShowMoveDialog] = useState(false);
  const isCompleted = !!progress?.completed_at;
  const hasStarted = progress && (progress.current_module > 0 || progress.current_lesson > 0);

  // Calculate progress percentage using new or legacy fields
  const progressPercent = progress?.performance
    ? (() => {
        const perf = progress.performance;

        // Prefer new flashcard_accuracy field (0-100)
        if (perf.flashcard_accuracy !== undefined) {
          return Math.round(perf.flashcard_accuracy);
        }

        // Fall back to legacy fields if available
        if (perf.correct_answers !== undefined && perf.total_questions !== undefined) {
          return Math.round(
            (perf.correct_answers / Math.max(perf.total_questions, 1)) * 100
          );
        }

        // If neither available, return 0
        return 0;
      })()
    : 0;

  return (
    <Card className="group hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-lg truncate">{name}</h3>
            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
              {description}
            </p>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setShowMoveDialog(true)}>
                <FolderInput className="h-4 w-4 mr-2" />
                Move to Folder
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDelete} className="text-destructive">
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center gap-2 mt-2">
          <Badge variant="secondary" className="capitalize">
            {metadata.depth}
          </Badge>
          {isCompleted && <Badge variant="default">Completed</Badge>}
        </div>
      </CardHeader>

      <CardContent className="pb-3">
        <div className="space-y-3">
          {hasStarted && !isCompleted && (
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-medium">{progressPercent}%</span>
              </div>
              <Progress value={progressPercent} />
            </div>
          )}

          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              <span>{metadata.estimated_hours}h</span>
            </div>
            {progress && (
              <div className="flex items-center gap-1">
                <BookOpen className="h-4 w-4" />
                <span>
                  Lesson {progress.current_lesson + 1}
                </span>
              </div>
            )}
          </div>
        </div>
      </CardContent>

      <CardFooter className="pt-3">
        <div className="flex items-center justify-between w-full">
          <span className="text-xs text-muted-foreground">
            {progress?.last_accessed_at
              ? `Active ${formatDistanceToNow(new Date(progress.last_accessed_at))} ago`
              : `Created ${formatDistanceToNow(new Date(createdAt))} ago`}
          </span>

          <Button onClick={onStart} size="sm">
            <Play className="h-4 w-4 mr-2" />
            {hasStarted ? "Continue" : "Start"}
          </Button>
        </div>
      </CardFooter>

      <MoveCourseDialog
        courseId={id}
        courseName={name}
        currentPath={directoryPath}
        open={showMoveDialog}
        onOpenChange={setShowMoveDialog}
      />
    </Card>
  );
}
