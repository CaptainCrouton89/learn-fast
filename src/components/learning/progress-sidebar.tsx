"use client";

import { useMemo, useRef, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  Target,
  TrendingUp,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  ChevronRight,
} from "lucide-react";
import type { ConceptProgressTracking } from "@/types/course";

interface ProgressSidebarProps {
  course: {
    name: string;
    concepts: Array<{ name: string; "high-level": string[] }>;
  };
  progress: {
    current_phase: string | null;
    current_concept?: string | null;
    concepts_progress?: Record<string, ConceptProgressTracking> | null;
  };
  onConceptSelect?: (conceptName: string) => void;
}

const PHASES = [
  { id: "initialization", label: "Setup", icon: Circle },
  { id: "high-level", label: "Overview", icon: BookOpen },
  { id: "concept-learning", label: "Deep Learning", icon: Target },
  { id: "memorization", label: "Memorization", icon: CheckCircle2 },
  { id: "connections", label: "Connections", icon: TrendingUp },
  { id: "complete", label: "Complete", icon: CheckCircle2 },
] as const;

function getPhaseColor(phase: string): string {
  const colorMap: Record<string, string> = {
    initialization: "text-muted-foreground",
    "high-level": "text-blue-500",
    "concept-learning": "text-primary",
    memorization: "text-accent",
    connections: "text-chart-3",
    complete: "text-green-500",
  };
  return colorMap[phase] || "text-muted-foreground";
}

function getPhaseBadgeVariant(
  phase: string
): "default" | "secondary" | "outline" {
  const variantMap: Record<string, "default" | "secondary" | "outline"> = {
    initialization: "outline",
    "high-level": "secondary",
    "concept-learning": "default",
    memorization: "default",
    connections: "default",
    complete: "secondary",
  };
  return variantMap[phase] || "outline";
}

export function ProgressSidebar({
  course,
  progress,
  onConceptSelect,
}: ProgressSidebarProps) {
  // Track previous mastery values for animations
  const previousMasteryRef = useRef<Record<string, number>>({});
  const animatingConceptsRef = useRef<Set<string>>(new Set());

  // Calculate overall progress percentage
  const overallProgress = useMemo(() => {
    const currentPhase = progress.current_phase || "initialization";
    const currentPhaseIndex = PHASES.findIndex((p) => p.id === currentPhase);
    if (currentPhaseIndex === -1) return 0;
    return Math.round((currentPhaseIndex / (PHASES.length - 1)) * 100);
  }, [progress.current_phase]);

  // Calculate session stats
  const sessionStats = useMemo(() => {
    const stats = {
      questionsAnswered: 0,
      averageComprehension: 0,
      currentStreak: 0,
    };

    if (!progress.concepts_progress) return stats;

    // Aggregate attempts across all concepts
    const allAttempts: Array<{ score: number; timestamp: Date }> = [];

    Object.values(progress.concepts_progress).forEach((conceptProgress) => {
      // Add topic attempts
      Object.values(conceptProgress.topicProgress).forEach((topicProgress) => {
        topicProgress.attempts.forEach((attempt) => {
          allAttempts.push({
            score: attempt.aiResponse.comprehension,
            timestamp: new Date(attempt.timestamp),
          });
        });
      });

      // Add item attempts
      Object.values(conceptProgress.itemsProgress).forEach((itemProgress) => {
        itemProgress.attempts.forEach((attempt) => {
          allAttempts.push({
            score: attempt.aiResponse.comprehension,
            timestamp: new Date(attempt.timestamp),
          });
        });
      });
    });

    // Sort by timestamp
    allAttempts.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    // Calculate today's questions
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    stats.questionsAnswered = allAttempts.filter(
      (a) => a.timestamp >= today
    ).length;

    // Calculate average comprehension for today's session
    const todayAttempts = allAttempts.filter((a) => a.timestamp >= today);
    if (todayAttempts.length > 0) {
      stats.averageComprehension =
        todayAttempts.reduce((sum, a) => sum + a.score, 0) /
        todayAttempts.length;
    }

    // Calculate current streak (consecutive days with activity)
    const uniqueDays = new Set(
      allAttempts.map((a) => a.timestamp.toISOString().split("T")[0])
    );
    const sortedDays = Array.from(uniqueDays).sort().reverse();

    let streak = 0;
    const todayStr = today.toISOString().split("T")[0];
    const yesterdayStr = new Date(today.getTime() - 86400000)
      .toISOString()
      .split("T")[0];

    // Start counting from today or yesterday
    let currentDay = sortedDays[0] === todayStr ? todayStr : yesterdayStr;
    let currentDate = new Date(currentDay);

    for (const day of sortedDays) {
      const dayDate = new Date(day);
      const diffDays = Math.floor(
        (currentDate.getTime() - dayDate.getTime()) / 86400000
      );

      if (diffDays === 0 || diffDays === 1) {
        streak++;
        currentDate = dayDate;
      } else {
        break;
      }
    }

    stats.currentStreak = streak;

    return stats;
  }, [progress.concepts_progress]);

  // Calculate concept mastery and due flashcards
  const conceptsData = useMemo(() => {
    return course.concepts.map((concept) => {
      const conceptProgress =
        progress.concepts_progress?.[concept.name] || null;

      let mastery = 0;
      let topicsMastered = 0;
      let totalTopics = concept["high-level"].length;
      let dueFlashcards = 0;

      if (conceptProgress) {
        // Calculate topic mastery
        const topicScores: number[] = [];
        Object.values(conceptProgress.topicProgress).forEach(
          (topicProgress) => {
            const score = topicProgress.currentComprehension;
            topicScores.push(score);
            if (score >= 0.8) topicsMastered++;
          }
        );

        // Overall mastery is average of topic comprehension
        if (topicScores.length > 0) {
          mastery =
            topicScores.reduce((sum, score) => sum + score, 0) /
            topicScores.length;
        }

        // Count due flashcards (items with nextDuePosition <= current position)
        const currentPosition = conceptProgress.globalPositionCounter;
        Object.values(conceptProgress.itemsProgress).forEach((itemProgress) => {
          if (itemProgress.nextDuePosition <= currentPosition) {
            dueFlashcards++;
          }
        });
      }

      // Check if mastery increased for animation trigger
      const previousMastery = previousMasteryRef.current[concept.name] || 0;
      const masteryIncreased = mastery > previousMastery;

      return {
        name: concept.name,
        mastery,
        previousMastery,
        masteryIncreased,
        topicsMastered,
        totalTopics,
        dueFlashcards,
        isCurrent: progress.current_concept === concept.name,
      };
    });
  }, [course.concepts, progress.concepts_progress, progress.current_concept]);

  // Update previous mastery values after render
  useEffect(() => {
    conceptsData.forEach((concept) => {
      previousMasteryRef.current[concept.name] = concept.mastery;
    });
  }, [conceptsData]);

  return (
    <div className="h-full flex flex-col">
      <ScrollArea className="flex-1 h-0">
        <div className="space-y-6 p-6">
          {/* Course Header */}
          <div className="space-y-3">
            <div className="space-y-2">
              <h2 className="font-semibold text-lg leading-tight line-clamp-2">
                {course.name}
              </h2>
              <Badge
                variant={getPhaseBadgeVariant(
                  progress.current_phase || "initialization"
                )}
              >
                {PHASES.find(
                  (p) => p.id === (progress.current_phase || "initialization")
                )?.label || progress.current_phase || "Initialization"}
              </Badge>
            </div>

            {/* Overall Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Overall Progress</span>
                <span className="font-medium">{overallProgress}%</span>
              </div>
              <Progress value={overallProgress} className="h-2" />
            </div>
          </div>

          <Separator />

          {/* Current Session Stats */}
          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Target className="h-4 w-4" />
                Today's Session
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Questions Answered */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Questions</span>
                </div>
                <span className="font-medium text-sm">
                  {sessionStats.questionsAnswered}
                </span>
              </div>

              {/* Average Comprehension */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <TrendingUp className="h-4 w-4" />
                  <span>Avg. Score</span>
                </div>
                <span className="font-medium text-sm">
                  {Math.round(sessionStats.averageComprehension * 100)}%
                </span>
              </div>

              {/* Current Streak */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Flame className="h-4 w-4 text-accent" />
                  <span>Streak</span>
                </div>
                <span className="font-medium text-sm">
                  {sessionStats.currentStreak} day
                  {sessionStats.currentStreak !== 1 ? "s" : ""}
                </span>
              </div>
            </CardContent>
          </Card>

          <Separator />

          {/* Concept Tree */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              Concepts
            </h3>

            <div className="space-y-2">
              {conceptsData.map((concept) => (
                <button
                  key={concept.name}
                  onClick={() => onConceptSelect?.(concept.name)}
                  disabled={!onConceptSelect}
                  className={cn(
                    "w-full p-3 rounded-lg border text-left transition-all",
                    "hover:bg-accent/50 hover:border-accent",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    concept.isCurrent &&
                      "bg-primary/5 border-primary shadow-sm",
                    !onConceptSelect && "cursor-default",
                    concept.masteryIncreased && "animate-flash-green"
                  )}
                >
                  {/* Concept name and current indicator */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span
                      className={cn(
                        "text-sm font-medium leading-tight",
                        concept.isCurrent && "text-primary"
                      )}
                    >
                      {concept.name}
                    </span>
                    {concept.isCurrent && (
                      <ChevronRight className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    )}
                  </div>

                  {/* Mastery circular progress */}
                  <div className="flex items-center gap-3 mb-2">
                    <div
                      className={cn(
                        "relative h-10 w-10 shrink-0 transition-transform",
                        concept.masteryIncreased && "animate-mastery-grow"
                      )}
                    >
                      <svg className="h-10 w-10 -rotate-90" viewBox="0 0 36 36">
                        <circle
                          cx="18"
                          cy="18"
                          r="16"
                          fill="none"
                          className="stroke-muted"
                          strokeWidth="3"
                        />
                        <circle
                          cx="18"
                          cy="18"
                          r="16"
                          fill="none"
                          className={cn(
                            "circle-progress-animated transition-colors duration-500",
                            concept.mastery >= 0.8 ? "stroke-green-500" : "stroke-primary",
                            concept.masteryIncreased && "animate-flash-green-stroke"
                          )}
                          strokeWidth="3"
                          strokeDasharray={`${concept.mastery * 100}, 100`}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className={cn(
                        "absolute inset-0 flex items-center justify-center",
                        concept.masteryIncreased && "animate-mastery-bounce"
                      )}>
                        <span className="text-xs font-semibold">
                          {Math.round(concept.mastery * 100)}
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      {/* Topics mastered */}
                      <div className="text-xs text-muted-foreground mb-1">
                        {concept.topicsMastered}/{concept.totalTopics} topics
                        mastered
                      </div>

                      {/* Progress bar */}
                      <Progress
                        value={
                          (concept.topicsMastered / concept.totalTopics) * 100
                        }
                        className={cn(
                          "h-1.5 transition-all duration-500",
                          concept.masteryIncreased && "animate-mastery-bounce"
                        )}
                      />
                    </div>
                  </div>

                  {/* Due flashcards badge */}
                  {concept.dueFlashcards > 0 && (
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3 w-3 text-accent" />
                      <span className="text-xs text-muted-foreground">
                        {concept.dueFlashcards} flashcard
                        {concept.dueFlashcards !== 1 ? "s" : ""} due
                      </span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Phase Progress Timeline */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Learning Journey</h3>

            <div className="space-y-2">
              {PHASES.map((phase, index) => {
                const currentPhase = progress.current_phase || "initialization";
                const isCurrentPhase = currentPhase === phase.id;
                const isPastPhase =
                  PHASES.findIndex((p) => p.id === currentPhase) > index;
                const Icon = phase.icon;

                return (
                  <div key={phase.id} className="flex items-center gap-3">
                    {/* Phase icon/indicator */}
                    <div
                      className={cn(
                        "h-8 w-8 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors",
                        isPastPhase &&
                          "bg-primary border-primary text-primary-foreground",
                        isCurrentPhase &&
                          "border-primary bg-primary/10 text-primary",
                        !isPastPhase &&
                          !isCurrentPhase &&
                          "border-muted-foreground/30 text-muted-foreground"
                      )}
                    >
                      {isPastPhase ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </div>

                    {/* Phase label */}
                    <div className="flex-1">
                      <div
                        className={cn(
                          "text-sm font-medium",
                          isCurrentPhase && "text-primary",
                          isPastPhase && "text-foreground",
                          !isPastPhase &&
                            !isCurrentPhase &&
                            "text-muted-foreground"
                        )}
                      >
                        {phase.label}
                      </div>
                      {isCurrentPhase && (
                        <div className="text-xs text-muted-foreground">
                          In progress
                        </div>
                      )}
                    </div>

                    {/* Connector line */}
                    {index < PHASES.length - 1 && (
                      <div
                        className={cn(
                          "absolute left-[2.5rem] w-0.5 h-6 translate-y-8 transition-colors",
                          isPastPhase
                            ? "bg-primary"
                            : "bg-muted-foreground/20"
                        )}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
