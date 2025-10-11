"use client";

import { useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FolderSelector } from "./folder-selector";
import { useCreateFolder } from "@/lib/swr/hooks";
import { CreateFolderRequestSchema, CreateFolderRequest } from "@/types/folder";
import { toast } from "sonner";
import { Folder, Loader2 } from "lucide-react";

interface CreateFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parentPath?: string;
}

export function CreateFolderDialog({
  open,
  onOpenChange,
  parentPath = "/",
}: CreateFolderDialogProps) {
  const { createFolder, isCreating, error } = useCreateFolder();

  const form = useForm<CreateFolderRequest>({
    resolver: zodResolver(CreateFolderRequestSchema),
    defaultValues: {
      name: "",
      parentPath: parentPath,
    },
  });

  async function onSubmit(data: CreateFolderRequest) {
    try {
      await createFolder(data);
      toast.success("Folder created successfully!");
      onOpenChange(false);
      form.reset();
    } catch (error) {
      console.error("Create folder error:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to create folder"
      );
    }
  }

  function handleClose() {
    if (!isCreating) {
      onOpenChange(false);
      form.reset({
        name: "",
        parentPath: parentPath,
      });
    }
  }

  // Reset parent path when dialog opens
  if (open && form.getValues().parentPath !== parentPath) {
    form.setValue("parentPath", parentPath);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Folder className="h-5 w-5 text-primary" />
            Create New Folder
          </DialogTitle>
          <DialogDescription>
            Create a new folder to organize your courses.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Folder Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g., Programming, Languages, etc."
                      disabled={isCreating}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Choose a descriptive name for your folder.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="parentPath"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Parent Folder</FormLabel>
                  <FormControl>
                    <FolderSelector
                      value={field.value}
                      onValueChange={field.onChange}
                      placeholder="Select parent folder..."
                      disabled={isCreating}
                    />
                  </FormControl>
                  <FormDescription>
                    Choose where to create this folder.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {error && (
              <div className="text-sm text-destructive">
                {error instanceof Error ? error.message : "Failed to create folder"}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isCreating}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Folder className="h-4 w-4 mr-2" />
                    Create Folder
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}