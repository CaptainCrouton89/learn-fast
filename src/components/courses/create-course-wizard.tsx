"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { GenerateCourseRequestSchema, GenerateCourseRequest } from "@/types/course";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

interface CreateCourseWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateCourseWizard({
  open,
  onOpenChange,
}: CreateCourseWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<"input" | "generating" | "success">("input");
  const [progress, setProgress] = useState(0);

  const form = useForm<GenerateCourseRequest>({
    resolver: zodResolver(GenerateCourseRequestSchema),
    defaultValues: {
      name: "",
      contentType: "text",
      content: "",
      preferences: {
        depth: "standard",
        timeAvailable: "1day",
        priorKnowledge: "",
      },
    },
  });

  async function onSubmit(data: GenerateCourseRequest) {
    setStep("generating");
    setProgress(0);

    // Simulate progress (45 seconds to reach 90%)
    const progressInterval = setInterval(() => {
      setProgress((prev) => Math.min(prev + 0.4, 90));
    }, 250);

    try {
      const response = await fetch("/api/courses/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate course");
      }

      const { data: result } = await response.json();

      setStep("success");
      toast.success("Course created successfully!");

      setTimeout(() => {
        router.push(`/learn/${result.courseId}`);
        onOpenChange(false);
      }, 1500);

    } catch (error) {
      clearInterval(progressInterval);
      console.error("Course generation error:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to create course"
      );
      setStep("input");
      setProgress(0);
    }
  }

  function handleClose() {
    if (step !== "generating") {
      onOpenChange(false);
      form.reset();
      setStep("input");
      setProgress(0);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Create New Course
          </DialogTitle>
          <DialogDescription>
            {step === "input" &&
              "Provide your learning materials or topic, and AI will create a personalized course"}
            {step === "generating" && "Generating your personalized course..."}
            {step === "success" && "Course created! Redirecting..."}
          </DialogDescription>
        </DialogHeader>

        {step === "input" && (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Course Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Introduction to React Hooks"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="contentType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Content Type</FormLabel>
                    <Tabs
                      value={field.value}
                      onValueChange={field.onChange}
                      className="w-full"
                    >
                      <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="text">Text</TabsTrigger>
                        <TabsTrigger value="url">URL</TabsTrigger>
                        <TabsTrigger value="description">Topic</TabsTrigger>
                      </TabsList>
                    </Tabs>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {form.watch("contentType") === "text" && "Paste Content"}
                      {form.watch("contentType") === "url" && "URL"}
                      {form.watch("contentType") === "description" &&
                        "Topic Description"}
                    </FormLabel>
                    <FormControl>
                      {form.watch("contentType") === "url" ? (
                        <Input
                          placeholder="https://example.com/article"
                          {...field}
                        />
                      ) : (
                        <Textarea
                          placeholder={
                            form.watch("contentType") === "description"
                              ? "Describe what you want to learn..."
                              : "Paste your learning materials here..."
                          }
                          className="min-h-[150px]"
                          {...field}
                        />
                      )}
                    </FormControl>
                    <FormDescription>
                      {form.watch("contentType") === "text" &&
                        "Up to 100,000 characters"}
                      {form.watch("contentType") === "url" &&
                        "Public URL to extract content from"}
                      {form.watch("contentType") === "description" &&
                        "AI will create a comprehensive curriculum"}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="preferences.depth"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Learning Depth</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select depth" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="overview">
                            Overview - Quick concepts
                          </SelectItem>
                          <SelectItem value="standard">
                            Standard - Balanced depth
                          </SelectItem>
                          <SelectItem value="comprehensive">
                            Comprehensive - In-depth
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="preferences.timeAvailable"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Time Available</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select time" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="15min">15 Minutes</SelectItem>
                          <SelectItem value="30min">30 Minutes</SelectItem>
                          <SelectItem value="1hour">1 Hour</SelectItem>
                          <SelectItem value="3hours">3 Hours</SelectItem>
                          <SelectItem value="1day">1 Day (~8h)</SelectItem>
                          <SelectItem value="3days">3 Days (~24h)</SelectItem>
                          <SelectItem value="1week">1 Week (~40h)</SelectItem>
                          <SelectItem value="2weeks">2 Weeks (~80h)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="preferences.priorKnowledge"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prior Knowledge (Optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe what you already know about this topic..."
                        className="min-h-[80px]"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Helps AI tailor the course to your level
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit">
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate Course
                </Button>
              </div>
            </form>
          </Form>
        )}

        {step === "generating" && (
          <div className="py-8 space-y-4">
            <div className="flex justify-center">
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
            </div>
            <div className="space-y-2">
              <Progress value={progress} />
              <p className="text-center text-sm text-muted-foreground">
                Creating your personalized course...
              </p>
            </div>
          </div>
        )}

        {step === "success" && (
          <div className="py-8 space-y-4 text-center">
            <div className="flex justify-center">
              <div className="h-12 w-12 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                <Sparkles className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-lg">Course Created!</h3>
              <p className="text-sm text-muted-foreground">
                Starting your learning journey...
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
