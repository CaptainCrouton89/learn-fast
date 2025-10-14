"use client";

import { useMemo, useRef, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
  SkipForward,
  AlertTriangle,
} from "lucide-react";
import type { ConceptProgressTracking, BackgroundKnowledgeProgress } from "@/types/course";

interface ProgressSidebarProps {
  course: {
    name: string;
    concepts: Array<{ name: string; "high-level": string[] }>;
    backgroundKnowledge?: Array<{ term: string; type: 'vocabulary' | 'concept' }>;
  };
  progress: {
    current_phase: string | null;
    current_concept?: string | null;
    concepts_progress?: Record<string, ConceptProgressTracking> | null;
    background_knowledge_progress?: Record<string, BackgroundKnowledgeProgress> | null;
  };
  onConceptSelect?: (conceptName: string) => void;
  onSkipPhase?: () => void;
}

const PHASES = [
  { id: "initialization", label: "Setup", icon: Circle },
  { id: "background-knowledge", label: "Background", icon: BookOpen },
  { id: "concept-learning", label: "Deep Learning", icon: Target },
  { id: "memorization", label: "Memorization", icon: CheckCircle2 },
  { id: "drawing-connections", label: "Connections", icon: TrendingUp },
  { id: "complete", label: "Complete", icon: CheckCircle2 },
] as const;

function getPhaseColor(phase: string): string {
  const colorMap: Record<string, string> = {
    initialization: "text-muted-foreground",
    "background-knowledge": "text-blue-500",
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
    "background-knowledge": "secondary",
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
  onSkipPhase,
}: ProgressSidebarProps) {
  const currentPhase = progress.current_phase || 'initialization';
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
      if (conceptProgress.topicProgress) {
        Object.values(conceptProgress.topicProgress).forEach((topicProgress) => {
          topicProgress.attempts.forEach((attempt) => {
            allAttempts.push({
              score: attempt.aiResponse.comprehension,
              timestamp: new Date(attempt.timestamp),
            });
          });
        });
      }

      // Add item attempts
      if (conceptProgress.itemsProgress) {
        Object.values(conceptProgress.itemsProgress).forEach((itemProgress) => {
          itemProgress.attempts.forEach((attempt) => {
            allAttempts.push({
              score: attempt.aiResponse.comprehension,
              timestamp: new Date(attempt.timestamp),
            });
          });
        });
      }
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

  // Calculate background knowledge stats
  const backgroundStats = useMemo(() => {
    const stats = {
      total: 0,
      mastered: 0,
      needingWork: 0,
    };

    // Total should be from course definition, not just progress entries
    const totalTerms = course.backgroundKnowledge?.length || 0;
    stats.total = totalTerms;

    if (!progress.background_knowledge_progress) {
      stats.needingWork = totalTerms;
      return stats;
    }

    const bgProgress = Object.values(progress.background_knowledge_progress);
    stats.mastered = bgProgress.filter(
      (item) => item.currentComprehension >= 0.6
    ).length;
    stats.needingWork = stats.total - stats.mastered;

    return stats;
  }, [progress.background_knowledge_progress, course.backgroundKnowledge]);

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
        if (conceptProgress.topicProgress) {
          Object.values(conceptProgress.topicProgress).forEach(
            (topicProgress) => {
              const score = topicProgress.currentComprehension;
              topicScores.push(score);
              if (score >= 0.8) topicsMastered++;
            }
          );
        }

        // Overall mastery is average of topic comprehension
        if (topicScores.length > 0) {
          mastery =
            topicScores.reduce((sum, score) => sum + score, 0) /
            topicScores.length;
        }

        // Count due flashcards (items with nextDuePosition <= current position)
        const currentPosition = conceptProgress.globalPositionCounter;
        if (conceptProgress.itemsProgress) {
          Object.values(conceptProgress.itemsProgress).forEach((itemProgress) => {
            if (itemProgress.nextDuePosition <= currentPosition) {
              dueFlashcards++;
            }
          });
        }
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
        topics: concept["high-level"],
      };
    });
  }, [course.concepts, progress.concepts_progress, progress.current_concept]);

  // Get current concept with topic details
  const currentConceptWithTopics = useMemo(() => {
    const currentConcept = conceptsData.find(c => c.isCurrent);
    if (!currentConcept) return null;

    const conceptProgress = progress.concepts_progress?.[currentConcept.name];
    if (!conceptProgress) return null;

    // Map topics to their progress
    const topicsWithProgress = currentConcept.topics.map((topicName) => {
      const topicProgress = conceptProgress.topicProgress?.[topicName];
      return {
        name: topicName,
        comprehension: topicProgress?.currentComprehension || 0,
        isMastered: (topicProgress?.currentComprehension || 0) >= 0.8,
        hasProgress: topicProgress !== undefined,
      };
    });

    return {
      ...currentConcept,
      topicsWithProgress,
    };
  }, [conceptsData, progress.concepts_progress]);

  // Get current concept with items details (for memorization phase)
  const currentConceptWithItems = useMemo(() => {
    const currentConcept = conceptsData.find(c => c.isCurrent);
    if (!currentConcept) return null;

    // Get concept definition from course
    const conceptDef = course.concepts.find(c => c.name === currentConcept.name);
    if (!conceptDef) return null;

    const conceptProgress = progress.concepts_progress?.[currentConcept.name];
    if (!conceptProgress) return null;

    // Check if concept has memorization items
    if (!conceptDef.memorize.items || conceptDef.memorize.items.length === 0) {
      throw new Error(`Concept "${currentConcept.name}" has no memorization items - data integrity issue`);
    }

    // Map items to their progress with comprehension calculation
    const itemsWithProgress = conceptDef.memorize.items.map((itemName) => {
      const itemProgress = conceptProgress.itemsProgress?.[itemName];

      // Calculate average comprehension from attempts
      let comprehension = 0;
      if (itemProgress && itemProgress.attempts.length > 0) {
        comprehension = itemProgress.attempts.reduce(
          (sum, attempt) => sum + attempt.aiResponse.comprehension, 0
        ) / itemProgress.attempts.length;
      }

      // Determine status
      const ismastered = (itemProgress?.successCount || 0) >= 2;
      const hasProgress = itemProgress !== undefined;

      return {
        name: itemName,
        comprehension,
        ismastered,
        hasProgress,
        successCount: itemProgress?.successCount || 0,
      };
    });

    // Sort by comprehension (lowest first) to show items needing work
    itemsWithProgress.sort((a, b) => a.comprehension - b.comprehension);

    // Calculate mastery stats
    const masteredCount = itemsWithProgress.filter(item => item.ismastered).length;
    const totalCount = itemsWithProgress.length;

    return {
      ...currentConcept,
      fields: conceptDef.memorize.fields,
      itemsWithProgress,
      masteredCount,
      totalCount,
    };
  }, [conceptsData, progress.concepts_progress, course.concepts]);

  // Update previous mastery values after render
  useEffect(() => {
    conceptsData.forEach((concept) => {
      previousMasteryRef.current[concept.name] = concept.mastery;
    });
  }, [conceptsData]);

  return (
    <div className="h-full flex flex-col w-full overflow-hidden">
      <ScrollArea className="flex-1 h-0 w-full">
        <div className="space-y-6 p-6 w-full max-w-full">
          {/* Unified Header: Course Name + Overall Progress */}
          <div className="space-y-3 w-full max-w-full">
            <h2 className="font-semibold text-lg leading-tight line-clamp-2 w-full">
              {course.name}
            </h2>
            <div className="flex items-center gap-2 w-full min-w-0">
              <Badge
                variant={getPhaseBadgeVariant(currentPhase)}
                className="shrink-0"
              >
                {PHASES.find((p) => p.id === currentPhase)?.label || currentPhase}
              </Badge>
              <span className="text-xs text-muted-foreground shrink-0">·</span>
              <span className="text-xs font-medium shrink-0">{overallProgress}% Complete</span>
            </div>
            <Progress value={overallProgress} className="h-2 w-full" />
          </div>

          <Separator />

          {/* Background Knowledge */}
          {(progress.current_phase === 'initialization' || progress.current_phase === 'background-knowledge') && backgroundStats.total > 0 && (
            <>
              <div className="space-y-3 w-full max-w-full">
                <div className="flex items-center justify-between w-full min-w-0">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <BookOpen className="h-4 w-4" />
                    Background Knowledge
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {backgroundStats.mastered}/{backgroundStats.total}
                  </span>
                </div>

                {/* Scrollable Terms List */}
                <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
                  {course.backgroundKnowledge
                    ?.map((item) => {
                      const itemProgress = progress.background_knowledge_progress?.[item.term];
                      const comprehension = itemProgress?.currentComprehension || 0;
                      const isMastered = comprehension >= 0.6;
                      const hasProgress = itemProgress !== undefined;

                      return {
                        ...item,
                        comprehension,
                        isMastered,
                        hasProgress,
                      };
                    })
                    .sort((a, b) => {
                      // Sort: highest progress first
                      return b.comprehension - a.comprehension;
                    })
                    .map((item) => (
                      <div
                        key={item.term}
                        className="relative overflow-hidden rounded-md text-xs"
                      >
                        {/* Background progress bar - color transitions from blue to green */}
                        <div className="absolute inset-0 flex">
                          <div
                            className="transition-all duration-500"
                            style={{
                              width: `${item.comprehension * 100}%`,
                              backgroundColor: `rgb(${59 + (34 - 59) * item.comprehension} ${130 + (197 - 130) * item.comprehension} ${246 + (94 - 246) * item.comprehension} / 0.2)`
                            }}
                          />
                          <div className="flex-1 bg-muted/50" />
                        </div>

                        {/* 60% Threshold Line - green if past, blue if not */}
                        <div
                          className="absolute top-0 bottom-0 w-px -translate-y-1 h-[calc(100%+0.5rem)]"
                          style={{
                            left: '60%',
                            backgroundColor: item.comprehension >= 0.6 ? 'rgb(34 197 94)' : 'rgb(59 130 246)'
                          }}
                        />

                        {/* Content */}
                        <div className="relative flex items-center gap-2 p-2">
                          {item.isMastered ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                          ) : item.hasProgress ? (
                            <Circle className="h-3.5 w-3.5 text-primary shrink-0" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          )}
                          <span className={cn(
                            "truncate flex-1",
                            item.isMastered && "text-green-700 dark:text-green-400 font-medium",
                            !item.hasProgress && "text-muted-foreground"
                          )}>
                            {item.term}
                          </span>
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 shrink-0">
                            {item.type}
                          </Badge>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
              <Separator />
            </>
          )}

          {/* Phase Navigation Controls */}
          {currentPhase !== 'complete' && onSkipPhase && (
            <>
              <Alert className="w-full max-w-full">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="space-y-2 w-full max-w-full">
                  <p className="text-xs break-words w-full">
                    Skip this phase if you already know the material. All items will be marked as complete.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onSkipPhase}
                    className="w-full max-w-full"
                  >
                    <SkipForward className="h-3.5 w-3.5 mr-2 shrink-0" />
                    <span className="truncate">Skip {PHASES.find(p => p.id === currentPhase)?.label}</span>
                  </Button>
                </AlertDescription>
              </Alert>
              <Separator />
            </>
          )}

          {/* Current Concept - Concept Learning & Drawing Connections Phase */}
          {(currentPhase === 'concept-learning' || currentPhase === 'drawing-connections') && currentConceptWithTopics && (
            <>
              <div className="space-y-3 w-full max-w-full">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <BookOpen className="h-4 w-4" />
                  Current Concept
                </h3>

                {/* Current Concept Card */}
                <div
                  className={cn(
                    "w-full max-w-full p-3 rounded-lg border bg-primary/5 border-primary shadow-sm",
                    currentConceptWithTopics.masteryIncreased && "animate-flash-green"
                  )}
                >
                  {/* Concept name */}
                  <div className="flex items-start justify-between gap-2 mb-2 min-w-0">
                    <span className="text-sm font-medium leading-tight text-primary min-w-0 break-words">
                      {currentConceptWithTopics.name}
                    </span>
                    <ChevronRight className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  </div>

                  {/* Mastery circular progress */}
                  <div className="flex items-center gap-3 mb-2">
                    <div
                      className={cn(
                        "relative h-10 w-10 shrink-0 transition-transform",
                        currentConceptWithTopics.masteryIncreased && "animate-mastery-grow"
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
                            currentConceptWithTopics.mastery >= 0.8 ? "stroke-green-500" : "stroke-primary",
                            currentConceptWithTopics.masteryIncreased && "animate-flash-green-stroke"
                          )}
                          strokeWidth="3"
                          strokeDasharray={`${currentConceptWithTopics.mastery * 100}, 100`}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className={cn(
                        "absolute inset-0 flex items-center justify-center",
                        currentConceptWithTopics.masteryIncreased && "animate-mastery-bounce"
                      )}>
                        <span className="text-xs font-semibold">
                          {Math.round(currentConceptWithTopics.mastery * 100)}
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      {/* Topics mastered */}
                      <div className="text-xs text-muted-foreground mb-1 break-words">
                        {currentConceptWithTopics.topicsMastered}/{currentConceptWithTopics.totalTopics} topics mastered
                      </div>

                      {/* Progress bar */}
                      <Progress
                        value={
                          (currentConceptWithTopics.topicsMastered / currentConceptWithTopics.totalTopics) * 100
                        }
                        className={cn(
                          "h-1.5 transition-all duration-500",
                          currentConceptWithTopics.masteryIncreased && "animate-mastery-bounce"
                        )}
                      />
                    </div>
                  </div>

                  {/* Due flashcards badge */}
                  {currentConceptWithTopics.dueFlashcards > 0 && (
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3 w-3 text-accent" />
                      <span className="text-xs text-muted-foreground">
                        {currentConceptWithTopics.dueFlashcards} flashcard
                        {currentConceptWithTopics.dueFlashcards !== 1 ? "s" : ""} due
                      </span>
                    </div>
                  )}
                </div>

                {/* Topics List */}
                <div className="space-y-2 w-full max-w-full">
                  <h4 className="text-xs font-semibold text-muted-foreground">Topics</h4>
                  <div className="space-y-2 w-full max-w-full">
                    {currentConceptWithTopics.topicsWithProgress
                      .sort((a, b) => b.comprehension - a.comprehension)
                      .map((topic) => (
                      <div
                        key={topic.name}
                        className="relative overflow-hidden rounded-md text-xs w-full max-w-full"
                      >
                        {/* Background progress bar - color transitions from blue to green */}
                        <div className="absolute inset-0 flex">
                          <div
                            className="transition-all duration-500"
                            style={{
                              width: `${topic.comprehension * 100}%`,
                              backgroundColor: `rgb(${59 + (34 - 59) * topic.comprehension} ${130 + (197 - 130) * topic.comprehension} ${246 + (94 - 246) * topic.comprehension} / 0.2)`
                            }}
                          />
                          <div className="flex-1 bg-muted/50" />
                        </div>

                        {/* 80% Threshold Line - green if past, blue if not */}
                        <div
                          className="absolute top-0 bottom-0 w-px -translate-y-1 h-[calc(100%+0.5rem)]"
                          style={{
                            left: '80%',
                            backgroundColor: topic.comprehension >= 0.8 ? 'rgb(34 197 94)' : 'rgb(59 130 246)'
                          }}
                        />

                        {/* Content */}
                        <div className="relative flex items-center gap-2 p-2 min-w-0">
                          {topic.isMastered ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                          ) : topic.hasProgress ? (
                            <Circle className="h-3.5 w-3.5 text-primary shrink-0" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          )}
                          <span className={cn(
                            "flex-1 min-w-0 break-words",
                            topic.isMastered && "text-green-700 dark:text-green-400 font-medium",
                            !topic.hasProgress && "text-muted-foreground"
                          )}>
                            {topic.name}
                          </span>
                          <span className="text-[10px] text-muted-foreground shrink-0 ml-auto">
                            {Math.round(topic.comprehension * 100)}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <Separator />
            </>
          )}

          {/* Current Concept - Memorization Phase */}
          {currentPhase === 'memorization' && currentConceptWithItems && (
            <>
              <div className="space-y-3 w-full max-w-full">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Current Concept
                </h3>

                {/* Current Concept Card - Simplified for memorization */}
                <div className="w-full max-w-full p-2 rounded-lg border bg-muted/20 border-muted-foreground/20">
                  <span className="text-sm font-medium leading-tight text-foreground break-words">
                    {currentConceptWithItems.name}
                  </span>
                </div>

                {/* Memorization Items */}
                <div className="space-y-2 w-full max-w-full">
                  <h4 className="text-xs font-semibold text-muted-foreground flex items-center gap-2">
                    <Target className="h-3 w-3" />
                    Memorization Items
                  </h4>

                  {/* Fields display */}
                  {currentConceptWithItems.fields.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[10px] text-muted-foreground">Fields to Remember:</p>
                      <div className="flex flex-wrap gap-1">
                        {currentConceptWithItems.fields.map((field) => (
                          <Badge key={field} variant="outline" className="text-[10px] px-1.5 py-0 h-4">
                            {field}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Items List - Scrollable with max height */}
                  <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
                    {currentConceptWithItems.itemsWithProgress.map((item) => (
                      <div
                        key={item.name}
                        className="relative overflow-hidden rounded-md text-xs w-full max-w-full"
                      >
                        {/* Background progress bar - color transitions from blue to green */}
                        <div className="absolute inset-0 flex">
                          <div
                            className="transition-all duration-500"
                            style={{
                              width: `${item.comprehension * 100}%`,
                              backgroundColor: `rgb(${59 + (34 - 59) * item.comprehension} ${130 + (197 - 130) * item.comprehension} ${246 + (94 - 246) * item.comprehension} / 0.2)`
                            }}
                          />
                          <div className="flex-1 bg-muted/50" />
                        </div>

                        {/* Content */}
                        <div className="relative flex items-center gap-2 p-2 min-w-0">
                          {item.ismastered ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                          ) : item.hasProgress ? (
                            <Circle className="h-3.5 w-3.5 text-primary shrink-0" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          )}
                          <span className={cn(
                            "flex-1 min-w-0 break-words",
                            item.ismastered && "text-green-700 dark:text-green-400 font-medium",
                            !item.hasProgress && "text-muted-foreground"
                          )}>
                            {item.name}
                          </span>
                          <span className="text-[10px] text-muted-foreground shrink-0 ml-auto">
                            {Math.round(item.comprehension * 100)}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <Separator />
            </>
          )}

          {/* Phase Progress Timeline */}
          <div className="space-y-3 w-full max-w-full">
            <h3 className="text-sm font-semibold">Learning Journey</h3>

            <div className="space-y-2 w-full max-w-full">
              {PHASES.map((phase, index) => {
                const currentPhase = progress.current_phase || "initialization";
                const isCurrentPhase = currentPhase === phase.id;
                const isPastPhase =
                  PHASES.findIndex((p) => p.id === currentPhase) > index;
                const Icon = phase.icon;

                return (
                  <div key={phase.id} className="flex items-center gap-3 w-full min-w-0">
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
                    <div className="flex-1 min-w-0">
                      <div
                        className={cn(
                          "text-sm font-medium break-words",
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
                        <div className="text-xs text-muted-foreground break-words">
                          In progress
                        </div>
                      )}
                    </div>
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
