/**
 * Interactive Learning System Types
 * Based on requirements: .docs/requirements/interactive-learning-requirements.md
 */

import { ConceptProgressTracking } from '@/types/course';

// ============================================================================
// Question Types
// ============================================================================

export type QuestionType =
  | 'background-knowledge'
  | 'concept'
  | 'flashcard'
  | 'elaboration'
  | 'connection'
  | 'synthesis';

export interface QuestionData {
  question: string;
  questionType: QuestionType;
  concept?: string;           // Required for all types EXCEPT background-knowledge
  targetTopic?: string;       // For concept-learning and high-level phases
  targetItem?: string;        // For memorization phase
  targetBackgroundTerm?: string;  // For background-knowledge questions
  backgroundType?: 'vocabulary' | 'concept';  // Specifies background knowledge type
  hint?: string;              // Optional hint
  fields?: string[];          // For flashcard questions (e.g., ["Varietal", "Region"])
}

// ============================================================================
// Evaluation Types
// ============================================================================

export interface EvaluationData {
  score: number;              // 0-1 comprehension score
  response: string;           // AI feedback
  targetTopic?: string;       // Topic this answer addressed
  keyInsights?: string[];     // Highlighted points
  relatedConcepts?: string[]; // Cross-references
}

// ============================================================================
// Progress & Stats Types
// ============================================================================

export interface ConceptStats {
  conceptName: string;
  mastery: number;            // 0-100%
  questionsCompleted: number;
  flashcardsMastered: number;
  itemsNeedReview: number;
  timeSpent: number;          // Minutes
}

export interface ProgressMetrics {
  // Overall course
  overallProgress: number;        // 0-100%
  courseCompletion: string;       // "47% complete"
  estimatedTimeRemaining: string; // "12h remaining"

  // Per concept
  conceptMastery: number;         // 0-100%
  flashcardsDue: number;          // Count of items with nextDuePosition ≤ now
  lastReviewed: string;           // "2 hours ago"

  // Session stats
  todayTime: number;              // Minutes
  questionsAnswered: number;      // Count
  avgAccuracy: number;            // 0-100%
  currentStreak: number;          // Days
}

// ============================================================================
// SM-2 Spaced Repetition Types
// ============================================================================

export interface SM2Update {
  easeFactor: number;
  interval: number;
  nextDuePosition: number;
  successCount: number;
}

export interface SM2Config {
  MIN_EASE_FACTOR: number;
  MAX_EASE_FACTOR: number;
  INITIAL_EASE_FACTOR: number;
  INTERVAL_MULTIPLIERS: {
    VERY_POOR: number;    // Comprehension ≤ 0.2
    POOR: number;         // Comprehension 0.2-0.4
    MEDIUM: number;       // Comprehension 0.4-0.6
    GOOD: number;         // Comprehension 0.6-0.8
    PERFECT: number;      // Comprehension 0.8-1.0
  };
  EASE_ADJUSTMENTS: {
    VERY_POOR: number;    // 20% penalty
    POOR: number;         // 15% penalty
    PERFECT: number;      // 15% bonus
  };
}

export const SM2_CONFIG: SM2Config = {
  MIN_EASE_FACTOR: 1.3,
  MAX_EASE_FACTOR: 4.0,
  INITIAL_EASE_FACTOR: 2.5,

  INTERVAL_MULTIPLIERS: {
    VERY_POOR: 1,
    POOR: 0.8,
    MEDIUM: 1.0,
    GOOD: 3.0,
    PERFECT: 5.0,
  },

  EASE_ADJUSTMENTS: {
    VERY_POOR: 0.8,
    POOR: 0.85,
    PERFECT: 1.15,
  },
};

// ============================================================================
// Learning State Machine Types
// ============================================================================

export type LearningState =
  | { status: 'loading' }
  | { status: 'question'; data: QuestionData; hint?: string }
  | { status: 'evaluating'; userAnswer: string }
  | { status: 'feedback'; evaluation: EvaluationData }
  | { status: 'concept-complete'; stats: ConceptStats }
  | { status: 'phase-transition'; from: string; to: string; reason: string }
  | { status: 'error'; error: Error };

export type LearningAction =
  | { type: 'LOAD_QUESTION'; question: QuestionData }
  | { type: 'SUBMIT_ANSWER'; answer: string }
  | { type: 'SHOW_FEEDBACK'; evaluation: EvaluationData }
  | { type: 'CONTINUE' }
  | { type: 'SKIP_QUESTION' }
  | { type: 'SKIP_CONCEPT' }
  | { type: 'I_DONT_KNOW' }
  | { type: 'SHOW_HINT'; hint: string }
  | { type: 'CONCEPT_COMPLETE'; stats: ConceptStats }
  | { type: 'PHASE_TRANSITION'; from: string; to: string; reason: string }
  | { type: 'ERROR'; error: Error };

// ============================================================================
// Phase Transition Types
// ============================================================================

export interface PhaseTransitionCheck {
  shouldTransition: boolean;
  nextPhase?: string;
  reason?: string;
  nextConcept?: string;  // Concept to transition to (for background-knowledge → concept-learning transition)
}

export type LearningPhase =
  | 'initialization'
  | 'background-knowledge'
  | 'concept-learning'
  | 'memorization'
  | 'drawing-connections'
  | 'complete';

// ============================================================================
// Special Question Types
// ============================================================================

export type SpecialQuestionType = 'elaboration' | 'connection' | 'integration';

export interface SpecialQuestionTrigger {
  type: SpecialQuestionType | null;
  targetItem?: string;
  targetItems?: string[];  // For connection questions (multiple items)
  probability?: number;
}

// ============================================================================
// Navigation & User Control Types
// ============================================================================

export interface NavigationActions {
  skipQuestion: () => void;      // Skip current item, mark for later review
  skipConcept: () => void;       // Skip entire concept, all items postponed
  jumpToConcept: (name: string) => void; // Navigate to specific concept
  iDontKnow: () => void;         // Trigger explanation, score = 0
  showHint: () => void;          // Show contextual hint (doesn't skip)
  reviewMode: () => void;        // Enter review session for due/struggling items
  submitAnswer: (answer: string) => void; // Submit current answer
}

// ============================================================================
// Streaming Types
// ============================================================================

export interface StreamingState {
  isStreaming: boolean;
}

// ============================================================================
// API Request/Response Types
// ============================================================================

export interface LearnAPIRequest {
  action: 'get-question' | 'submit-answer';
  phase: string;
  concept?: string;
  userAnswer?: string;
  context?: {
    moduleIndex: number;
    lessonIndex: number;
  };
}

export interface GetQuestionResponse {
  question: string;
  questionType: QuestionType;
  targetTopic?: string;
  targetItem?: string;
  hint?: string;
}

export interface SubmitAnswerResponse {
  score: number;
  response: string;
  targetTopic?: string;
  keyInsights?: string[];
  relatedConcepts?: string[];
  transitioned: boolean;
  newPhase?: string;
  transitionReason?: string;
  nextQuestion: QuestionData | null;
}
