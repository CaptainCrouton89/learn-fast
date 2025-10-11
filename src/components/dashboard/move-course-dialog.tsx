"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { FolderSelector } from "./folder-selector";
import { CreateFolderDialog } from "./create-folder-dialog";
import { useMoveCourse } from "@/lib/swr/hooks";
import { MoveCourseRequestSchema, MoveCourseRequest } from "@/types/folder";
import { toast } from "sonner";
import { FolderOpen, Loader2 } from "lucide-react";

interface MoveCourseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string;
  courseName: string;
  currentPath?: string;
}

export function MoveCourseDialog({
  open,
  onOpenChange,
  courseId,
  courseName,
  currentPath = "/",
}: MoveCourseDialogProps) {
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const { moveCourse, isMoving, error } = useMoveCourse();

  const form = useForm<MoveCourseRequest>({
    resolver: zodResolver(MoveCourseRequestSchema),
    defaultValues: {
      directoryPath: currentPath,
    },
  });

  async function onSubmit(data: MoveCourseRequest) {
    // Don't move if already in the same location
    if (data.directoryPath === currentPath) {
      toast.info("Course is already in this folder");
      onOpenChange(false);
      return;
    }

    try {
      await moveCourse({ courseId, ...data });

      const folderName = data.directoryPath === "/"
        ? "All Courses"
        : data.directoryPath.split("/").pop();

      toast.success(`Course moved to ${folderName}`);
      onOpenChange(false);
    } catch (error) {
      console.error("Move course error:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to move course"
      );
    }
  }

  function handleClose() {
    if (!isMoving) {
      onOpenChange(false);
      form.reset({
        directoryPath: currentPath,
      });
    }
  }

  // Reset form when dialog opens - moved to useEffect to avoid setState in render
  useEffect(() => {
    if (open) {
      form.reset({
        directoryPath: currentPath,
      });
    }
  }, [open, currentPath, form]);

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderOpen className="h-5 w-5 text-primary" />
              Move Course
            </DialogTitle>
            <DialogDescription>
              Move "{courseName}" to a different folder.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="directoryPath"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Destination Folder</FormLabel>
                    <FormControl>
                      <FolderSelector
                        value={field.value}
                        onValueChange={field.onChange}
                        placeholder="Select destination..."
                        disabled={isMoving}
                        onCreateFolder={() => setShowCreateFolder(true)}
                      />
                    </FormControl>
                    <FormDescription>
                      Choose where to move this course.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {error && (
                <div className="text-sm text-destructive">
                  {error instanceof Error ? error.message : "Failed to move course"}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClose}
                  disabled={isMoving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isMoving}>
                  {isMoving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Moving...
                    </>
                  ) : (
                    <>
                      <FolderOpen className="h-4 w-4 mr-2" />
                      Move Course
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <CreateFolderDialog
        open={showCreateFolder}
        onOpenChange={setShowCreateFolder}
        parentPath={form.watch("directoryPath")}
      />
    </>
  );
}