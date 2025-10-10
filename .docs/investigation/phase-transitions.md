# Phase Transition System Analysis

**Investigation Date**: 2025-10-09
**Source Directory**: `/Users/silasrhyneer/Code/learning-ai/src/phases/`
**Analysis Type**: Research & Documentation

---

## Executive Summary

The learning system implements a **sequential, mastery-based phase progression** model with 5 distinct phases. Transitions are deterministic and triggered by **completion criteria** rather than AI decision-making. The system uses a combination of **comprehension scoring** (1-5 scale), **spaced repetition algorithms**, and **topic mastery thresholds** to guide learners through structured educational content.

---

## 1. Phase Inventory

### 1.1 Initialization Phase
**File**: `initialization.ts`
**Purpose**: Course setup and learner profiling
**State Management**: None (ephemeral)

**Responsibilities**:
- Document or topic input handling
- Time availability assessment (`<15min`, `15-60min`, `1-6hours`, `6-12hours`, `12hours+`)
- Existing understanding evaluation (None/Some/Strong)
- Topic refinement for short sessions
- AI-generated learning goal suggestions
- Course structure generation via `AIService.generateCourseStructure()`

**Key Functions**:
- `start()`: Main entry point
- `ai.analyzeTopic()`: Validates topic scope for time constraints
- `ai.refineTopic()`: Narrows overly broad topics
- `ai.generateLearningGoals()`: Creates personalized objectives for short sessions
- `ai.generateCourseStructure()`: Produces final `Course` object

**Outputs**:
```typescript
{
  course: Course,
  existingUnderstanding: string,
  timeAvailable: string
}
```

---

### 1.2 High-Level Phase
**File**: `highLevel.ts`
**Purpose**: Foundation building through conceptual overview
**State Management**: `session.conceptsProgress.get("high-level")`

**Topics Covered**:
- `course.backgroundKnowledge[]` (preferred)
- Fallback to `course.concepts.map(c => c.name)` if no background knowledge

**Interaction Pattern**:
1. Generate question via `ai.generateHighLevelQuestion()`
2. User responds
3. Parallel execution:
   - `ai.generateHighLevelResponse()` → feedback
   - `ai.scoreComprehension()` → topic comprehension updates
4. Update `TopicProgress` for each topic (never decrease scores)
5. Repeat until all topics reach 5/5 comprehension

**Progress Tracking**:
```typescript
TopicProgress {
  topicName: string,
  currentComprehension: number,  // 0-5 scale
  attempts: ConceptAttempt[]
}
```

**User Controls**:
- `/skip` command → marks topic as mastered (5/5)
- Confirmation prompts every 3 questions
- Optional Q&A session at phase end

---

### 1.3 Concept Learning Phase
**File**: `conceptLearning.ts`
**Purpose**: Deep dive into individual concepts
**State Management**: `session.conceptsProgress.get(concept.name)`

**Process Flow**:
```
for each concept in course.concepts:
  1. Display concept.high-level[] topics
  2. Interactive Q&A loop:
     - Generate question targeting unmastered topics
     - Score comprehension for multiple topics per answer
     - Update TopicProgress (max of current/new scores)
     - Display progress bars for improvements
  3. Check mastery: unmasteredTopics.length === 0
  4. Transition to MemorizationPhase for this concept
```

**Key Features**:
- **Multi-topic scoring**: Single answer can advance multiple topics
- **Non-decreasing comprehension**: `Math.max(current, new)`
- **Progress visibility**: Shows improvements only (not static scores)
- **Question count tracking**: Offers exit every 3 questions
- **Automatic flashcard transition**: Triggers memorization when ready

**Transition Logic**:
```typescript
// Within learnConcept():
if (unmasteredTopics.length === 0) {
  // Trigger memorization for THIS concept
  const memorizationPhase = new MemorizationPhase();
  await memorizationPhase.start(concept, course, session);
}
```

---

### 1.4 Memorization Phase
**File**: `memorization.ts`
**Purpose**: Flashcard-based spaced repetition for concept items
**State Management**: `session.conceptsProgress.get(concept.name).itemsProgress`

**Spaced Repetition Algorithm**:
```typescript
// Constants
MIN_EASE = 1.3
MAX_EASE = 4.0
INITIAL_EASE = 2.5

// Ease Factor Updates
comprehension <= 1: ease *= 0.8
comprehension <= 3: ease *= 0.85
comprehension === 5: ease *= 1.15

// Interval Calculation
comprehension <= 1: interval = 1 (immediate review)
comprehension <= 3: interval = max(2, floor(ease * 0.8))
comprehension === 4: interval = ceil(ease * 3)
comprehension === 5: interval = ceil(ease * 5)
```

**Scheduling Mechanism**:
- **Global position counter**: Increments with each card review
- **Due position**: `currentPosition + interval`
- **Card selection**: Prioritizes overdue cards, then earliest due date
- **Mastery requirement**: 2 consecutive correct answers (comprehension >= 4)

**Special Question Types** (probabilistic):
1. **Elaboration** (40% if comprehension <= 2): Why-based questions
2. **Connection** (30% if comprehension === 5): Links to struggling items
3. **High-level** (20-50% based on performance): Bigger picture questions

**Item Progress Structure**:
```typescript
ItemProgress {
  itemName: string,
  attempts: FlashcardAttempt[],
  successCount: number,        // 0-2 (2 = mastered)
  easeFactor: number,           // 1.3-4.0
  interval: number,             // cards until next review
  lastReviewPosition: number,
  nextDuePosition: number
}
```

---

### 1.5 Drawing Connections Phase
**File**: `drawingConnections.ts`
**Purpose**: Synthesis and application through scenarios
**State Management**: Internal `questionsAsked[]` array

**Characteristics**:
- **Question limit**: Max 10 questions or 2x connection topics
- **Input mode**: Editor-based for longer responses
- **Follow-up mechanism**: AI can generate additional challenges
- **Completion criteria**: Question limit OR user opts out

**Interaction Flow**:
1. `ai.generateConnectionQuestion()` → scenario-based question
2. User answers via editor
3. `ai.evaluateConnectionAnswer()` → evaluation + optional follow-up
4. If follow-up exists, repeat evaluation
5. Every 3 questions: confirm continuation
6. Final course summary with statistics

**End-of-Course Metrics**:
```typescript
{
  courseName: string,
  conceptsMastered: course.concepts.length,
  totalItemsMemorized: sum(concept.memorize.items.length),
  connectionsExplored: questionsAsked.length,
  totalTime: `${hours}h ${minutes}m`
}
```

---

## 2. Phase Transition Mechanics

### 2.1 Transition Triggers

| From Phase | To Phase | Trigger Condition | Location |
|------------|----------|-------------------|----------|
| Initialization | High-Level | Automatic after course creation | `start.ts:20-21` |
| High-Level | Concept Learning | User confirms "Ready to dive into focused topics?" | `highLevel.ts:308-320` |
| Concept Learning | Memorization | Per-concept: `unmasteredTopics.length === 0` | `conceptLearning.ts:295-328` |
| Memorization | (next concept) | All items mastered for current concept | `conceptLearning.ts:19-49` |
| All concepts done | Drawing Connections | Implicit after concept loop completes | `start.ts:26-27` |
| Drawing Connections | END | Question limit or user exit | `drawingConnections.ts:22-96` |

### 2.2 Transition Flow Diagram

```
[Initialization Phase]
         |
         | (course created)
         v
  [High-Level Phase]
         |
         | (user confirms readiness)
         v
  [Concept Learning Phase] ←──┐
         |                     │
         | (topics mastered)   │
         v                     │
  [Memorization Phase]         │
         |                     │
         | (items mastered)    │
         └─────────────────────┘
                               │
         (all concepts done)   │
                               v
  [Drawing Connections Phase]
         |
         | (10 questions OR user exit)
         v
         [END]
```

### 2.3 Resume Logic

**File**: `resume.ts:91-128`

```typescript
switch (currentPhase) {
  case 'high-level':
    → HighLevel → ConceptLearning → DrawingConnections

  case 'concept-learning':
  case 'memorization':
    → ConceptLearning → DrawingConnections

  case 'drawing-connections':
    → DrawingConnections

  default:
    → HighLevel (restart)
}
```

**Key Points**:
- Memorization and ConceptLearning share the same resume path
- No backtracking to earlier phases
- State preserved in `session.conceptsProgress` maps

---

## 3. State Management Architecture

### 3.1 Session State Structure

```typescript
LearningSession {
  currentPhase: 'initialization' | 'high-level' | 'concept-learning' |
                'memorization' | 'drawing-connections',
  currentConcept?: string,
  conceptsProgress: Map<conceptName, ConceptProgress>,
  conversationHistory: Array<{role, content, timestamp}>,
  existingUnderstanding: string,
  timeAvailable: string,
  startTime: Date,
  lastActivityTime: Date
}

ConceptProgress {
  conceptName: string,
  itemsProgress: Map<itemName, ItemProgress>,     // flashcards
  topicProgress: Map<topicName, TopicProgress>,   // concepts
  specialQuestionsAsked: SpecialQuestion[],
  globalPositionCounter: number                    // for scheduling
}
```

### 3.2 CourseManager Methods

**Phase Management**:
```typescript
updateSessionPhase(session, phase, currentConcept?)
  → Updates currentPhase, currentConcept, lastActivityTime
  → Persists to file/database
```

**Topic Progress**:
```typescript
updateConceptTopicProgress(session, conceptName, attempt)
  → Creates/updates TopicProgress
  → Never decreases comprehension: Math.max(current, new)
  → Adds attempt to history

getUnmasteredTopics(session, conceptName, allTopics)
  → Returns topics with comprehension < 5
  → Triggers phase transitions when []

getAllTopicsComprehension(session, conceptName, topics)
  → Returns Map<topic, comprehension>
  → Used for progress displays
```

**Item Progress** (Flashcards):
```typescript
updateItemProgress(session, conceptName, itemName, attempt, scheduling)
  → Updates ItemProgress with ease, interval, due position
  → Increments successCount if comprehension >= 4

getItemScheduling(session, conceptName, itemName)
  → Returns {easeFactor, interval, nextDuePosition, successCount}

incrementGlobalPosition(session, conceptName)
  → Returns next position for due date calculations
```

**Analytics**:
```typescript
getStrugglingItems(session, conceptName, threshold=2)
  → Items with average comprehension <= threshold
  → Used for connection questions

getWellPerformingItems(session, conceptName, threshold=4)
  → Items with average comprehension >= threshold
```

---

## 4. Comprehension Scoring System

### 4.1 Scoring Process

**File**: `AIService.scoreComprehension()`

**Inputs**:
- User answer text
- Topic list to evaluate
- Conversation history (last 10 messages)
- Existing understanding level
- Phase context ("high-level" or "concept")
- Optional concept name

**Outputs**:
```typescript
Array<{
  topic: string,
  comprehension: number  // 1-5 scale
}>
```

### 4.2 Comprehension Scale

| Score | Meaning | Impact |
|-------|---------|--------|
| 1 | Fundamental misunderstanding | Ease *= 0.8, interval = 1 |
| 2 | Partial grasp, significant gaps | Ease *= 0.8, interval = 1 |
| 3 | Basic understanding | Ease *= 0.85, interval = max(2, ease*0.8) |
| 4 | Good understanding | Increments success count, interval = ease*3 |
| 5 | Mastery/Complete understanding | Increments success count, ease *= 1.15, interval = ease*5 |

### 4.3 Multi-Topic Scoring

**Key Feature**: Single user response can advance multiple topics

**Example Flow**:
```typescript
// User answers question about "React hooks"
const updates = await ai.scoreComprehension(
  answer,
  ["useState", "useEffect", "Custom hooks"],
  conversationHistory,
  existingUnderstanding,
  "concept",
  "React Fundamentals"
);

// Possible result:
[
  { topic: "useState", comprehension: 5 },      // mastered
  { topic: "useEffect", comprehension: 4 },     // good
  { topic: "Custom hooks", comprehension: 2 }   // needs work
]

// Each topic updated independently
for (const update of updates) {
  const finalScore = Math.max(currentScore, update.comprehension);
  await courseManager.updateConceptTopicProgress(...);
}
```

---

## 5. Key Decision Points

### 5.1 Topic Refinement (Initialization)

**Condition**: `timeAvailable === "<15min" || "15-60min"`

**Process**:
1. `ai.analyzeTopic()` checks appropriateness
2. If `!is_appropriate`:
   - Display `suggested_refinements[]`
   - Prompt with `clarifying_questions[0]`
   - Options: suggested topics, keep original, custom refinement
3. If custom: `ai.refineTopic()` processes user input

### 5.2 Learning Goal Generation (Initialization)

**Condition**: Short sessions (`<15min` or `15-60min`)

**Process**:
```typescript
const learningGoals = await ai.generateLearningGoals(
  topic,
  timeAvailable,
  existingUnderstanding
);

// User selects from AI-generated goals or provides custom
// Becomes course.focusDescription
```

### 5.3 Phase Continuation Checkpoints

**High-Level Phase**:
- Every 3 questions: "Continue with more high-level questions?"
- Max 15 questions enforced
- Exit option at Q&A prompt: "Ready to dive into focused topics?"

**Concept Learning Phase**:
- Every 3 questions: "Continue working on remaining topics?"
- Per concept: "Ready to move to next concept?"
- Automatic progression to flashcards when topics mastered

**Memorization Phase**:
- No explicit checkpoints (algorithm-driven)
- "Ready to continue with flashcards?" after special questions

**Drawing Connections Phase**:
- Every 3 questions: "Continue with more synthesis questions?"
- Hard limit: 10 questions OR 2x connection topics count

---

## 6. AI Service Integration

### 6.1 Question Generation Methods

| Method | Phase | Purpose |
|--------|-------|---------|
| `generateHighLevelQuestion()` | High-Level | Foundation questions, optional intro |
| `generateConceptQuestion()` | Concept Learning | Targeted concept exploration |
| `generateConnectionQuestion()` | Drawing Connections | Scenario-based synthesis |
| `generateElaborationQuestion()` | Memorization | Why-based deepening |
| `generateConnectionToStruggling()` | Memorization | Links strong↔weak items |
| `generateHighLevelRecall()` | Memorization | Big picture questions |

### 6.2 Response Generation Methods

| Method | Phase | Features |
|--------|-------|----------|
| `generateHighLevelResponse()` | High-Level | Feedback + follow-up question |
| `generateConceptResponse()` | Concept Learning | Targets unmastered topics |
| `evaluateFlashcardAnswer()` | Memorization | Comprehension scoring + feedback |
| `evaluateConnectionAnswer()` | Drawing Connections | Evaluation + optional follow-up |

### 6.3 Evaluation Methods

```typescript
// Multi-topic comprehension
scoreComprehension(answer, topics, history, understanding, phase, concept?)
  → Array<{topic, comprehension}>

// Flashcard evaluation
evaluateFlashcardAnswer(item, fields, answer, concept, otherConcepts, previousAttempts, understanding)
  → {comprehension, response}

// Special question evaluation
evaluateElaborationAnswer(question, answer, item, concept)
evaluateConnectionQuestionAnswer(question, answer, currentItem, strugglingItem, concept)
evaluateHighLevelAnswer(question, answer, concept, itemsCovered, understanding, weakTopics, strugglingItems)
```

---

## 7. Critical Transition Conditions

### 7.1 High-Level → Concept Learning

**Required**:
1. User answers "Ready to dive into focused topics?" with YES
2. Optional Q&A session completed (if user requested)

**Not Required**:
- Full mastery of high-level topics (can have unmasteredTopics > 0)
- Specific question count
- Time constraints

**Code Location**: `highLevel.ts:308-320`

### 7.2 Concept Learning → Memorization

**Required**:
1. `unmasteredTopics.length === 0` for current concept
2. User answers "Ready to start flashcard practice?" with YES

**Per-Concept Trigger**:
```typescript
// conceptLearning.ts:295-328
if (unmasteredTopics.length === 0) {
  console.log('✅ Excellent! You've mastered all topics');

  if (readyForFlashcards) {
    const memorizationPhase = new MemorizationPhase();
    await memorizationPhase.start(concept, course, session);
  }
}
```

### 7.3 Memorization → Next Concept

**Required**:
1. All items in `scheduleQueue` have `successCount >= 2`
2. Automatic progression (no user confirmation)

**Code Location**: `memorization.ts:74-122`

### 7.4 All Concepts → Drawing Connections

**Required**:
1. `for` loop over `course.concepts` completes
2. Automatic progression (sequential execution)

**Code Location**: `start.ts:23-27` or `resume.ts:101-105`

### 7.5 Drawing Connections → END

**Required** (either):
1. `questionCount >= maxQuestions` (10)
2. `questionCount >= connections.length * 2`
3. User declines "Continue with more synthesis questions?"

**Code Location**: `drawingConnections.ts:22-96`

---

## 8. Resume & Recovery Mechanisms

### 8.1 State Persistence

**Save Triggers**:
- `updateSessionPhase()` → every phase change
- `addConversationEntry()` → every message
- `updateItemProgress()` → every flashcard attempt
- `updateConceptTopicProgress()` → every topic update
- `addSpecialQuestion()` → every special question

**Serialization**:
```typescript
// Maps converted to arrays of {key, value} objects
{
  conceptsProgress: [{
    key: "concept-name",
    value: {
      itemsProgress: [{key: "item", value: ItemProgress}],
      topicProgress: [{key: "topic", value: TopicProgress}]
    }
  }]
}
```

### 8.2 Resume Strategy

**Phase Detection**:
```typescript
session.currentPhase → determines entry point
session.currentConcept → identifies active concept
```

**Recovery Paths**:
1. **High-Level**: Full sequence (high-level → concepts → connections)
2. **Concept/Memorization**: Concept loop → connections
3. **Connections**: Final phase only
4. **Unknown**: Restart from high-level

**Progress Preservation**:
- High-Level: Shows "📚 Resuming where we left off..." if `topicProgress.size > 0`
- Concept Learning: Continues from first unmastered topic
- Memorization: Resumes with preserved scheduling data

---

## 9. Architectural Patterns

### 9.1 Phase Orchestration

**Pattern**: Sequential composition with internal branching

```typescript
// start.ts
async function startLearningSession() {
  const {course, ...} = await initPhase.start();
  const session = await courseManager.createSession();

  await highLevelPhase.start(course, session);      // Phase 1
  await conceptLearningPhase.start(course, session); // Phase 2 (loops internally)
  await connectionsPhase.start(course, session);     // Phase 3
}
```

**Characteristics**:
- No centralized state machine
- Phases self-manage completion
- Linear progression enforced by `await` chain
- Internal loops within ConceptLearning/Memorization

### 9.2 State Management

**Pattern**: Hybrid persistence model

- **Session object**: Mutable, passed by reference
- **CourseManager**: Handles serialization/deserialization
- **Maps for nested data**: `conceptsProgress`, `itemsProgress`, `topicProgress`
- **Auto-save on mutations**: Every state change persisted

### 9.3 AI Integration

**Pattern**: Service layer with prompt abstraction

```typescript
class Phase {
  private ai = new AIService();

  async interact() {
    const question = await this.ai.generateQuestion(...);
    const evaluation = await this.ai.scoreComprehension(...);
    const response = await this.ai.generateResponse(...);
  }
}
```

**Parallel Execution**:
```typescript
const [response, comprehensionUpdates] = await Promise.all([
  this.ai.generateHighLevelResponse(...),
  this.ai.scoreComprehension(...)
]);
```

---

## 10. Edge Cases & Guardrails

### 10.1 Safety Limits

| Phase | Limit | Action |
|-------|-------|--------|
| High-Level | 15 questions | Force exit to next phase |
| Memorization | N/A | Algorithm-driven, no hard limit |
| Drawing Connections | 10 questions | Force completion |
| Concept Learning | 3-question intervals | Offer exit option |

### 10.2 Skip Functionality

**Mechanism**:
```typescript
if (answer === "/skip") {
  const skipAttempt = {
    userAnswer: "/skip",
    aiResponse: {
      comprehension: 5,  // Max score
      targetTopic: unmasteredTopics[0]
    }
  };

  await courseManager.updateConceptTopicProgress(...);
  // Marks topic as mastered, removes from unmastered list
}
```

**Available In**:
- High-Level Phase
- Concept Learning Phase
- NOT in Memorization (items must be practiced)
- NOT in Drawing Connections (scenario-based)

### 10.3 Empty State Handling

**No Background Knowledge**:
```typescript
// highLevel.ts:26-28
const highLevelTopics = course.backgroundKnowledge?.length > 0
  ? course.backgroundKnowledge
  : course.concepts.map(c => c.name);
```

**Already Mastered Items**:
```typescript
// memorization.ts:65-72
if (scheduleQueue.length === 0) {
  console.log('🎉 All items already mastered!');
  return;  // Skip memorization
}
```

**No Struggling Items**:
```typescript
// memorization.ts:385-388
if (!strugglingItem) {
  return;  // Skip connection question
}
```

---

## 11. Performance Considerations

### 11.1 AI Call Optimization

**Parallel Execution**:
- Response generation + comprehension scoring (all phases)
- Reduces latency by ~50% for user feedback

**Conversation Context**:
```typescript
session.conversationHistory.slice(-10)  // Last 10 messages only
```

**Rationale**: Balance between context and API costs

### 11.2 State Storage

**File-based** (CLI):
- JSON serialization per save
- `courses/` and `sessions/` directories
- No database overhead

**Potential Bottleneck**:
- Map serialization on every interaction
- Could optimize with dirty flags

---

## 12. Key Insights & Recommendations

### 12.1 Strengths

1. **Deterministic Transitions**: No AI decision-making for phase changes
2. **Granular Progress Tracking**: Per-topic, per-item comprehension
3. **Adaptive Scheduling**: Spaced repetition with ease factor adjustments
4. **Resume Capability**: Full state preservation
5. **User Control**: Exit points, skip commands, confirmation prompts

### 12.2 Potential Improvements

1. **Centralized State Machine**: Replace sequential execution with explicit FSM
2. **Adaptive Phase Durations**: AI-suggested question counts based on performance
3. **Backtracking Support**: Allow revisiting earlier phases
4. **Parallel Concept Learning**: Support multiple concepts simultaneously
5. **Difficulty Calibration**: Adjust question difficulty based on comprehension trends

### 12.3 Testing Considerations

**Critical Paths**:
- Topic mastery → phase transition
- Item mastery → next concept
- Resume from each phase
- Skip command handling

**State Invariants**:
- Comprehension never decreases
- Mastered topics/items never revert
- Global position counter monotonically increases

---

## 13. Flow Diagrams

### 13.1 Complete Learning Journey

```
START
  │
  ├─→ [Initialization]
  │     │
  │     ├─ Collect: topic, time, understanding, focus
  │     ├─ AI: analyzeTopic, refineTopic (if needed)
  │     ├─ AI: generateLearningGoals (if short session)
  │     └─ AI: generateCourseStructure
  │
  ├─→ [High-Level]
  │     │
  │     ├─ Loop:
  │     │   ├─ AI: generateHighLevelQuestion
  │     │   ├─ User: answer (or /skip)
  │     │   ├─ AI: scoreComprehension (multiple topics)
  │     │   ├─ Update: TopicProgress (max scores)
  │     │   └─ Check: unmasteredTopics.length === 0?
  │     │
  │     ├─ Optional: Q&A session
  │     └─ Confirm: "Ready to dive into focused topics?"
  │
  ├─→ [Concept Learning]
  │     │
  │     ├─ For each concept:
  │     │   │
  │     │   ├─ Loop:
  │     │   │   ├─ AI: generateConceptQuestion
  │     │   │   ├─ User: answer (or /skip)
  │     │   │   ├─ AI: scoreComprehension + generateConceptResponse
  │     │   │   ├─ Update: TopicProgress (per topic)
  │     │   │   └─ Check: unmasteredTopics.length === 0?
  │     │   │
  │     │   ├─ Confirm: "Ready for flashcards?"
  │     │   │
  │     │   └─→ [Memorization] (same concept)
  │     │         │
  │     │         ├─ Build schedule queue (unmastered items)
  │     │         ├─ Loop:
  │     │         │   ├─ Select next card (by due position)
  │     │         │   ├─ AI: evaluateFlashcardAnswer
  │     │         │   ├─ Update: ease, interval, due position
  │     │         │   ├─ Increment: globalPositionCounter
  │     │         │   ├─ Check: successCount >= 2?
  │     │         │   └─ Maybe: special question (elaboration/connection/high-level)
  │     │         └─ All mastered → return to concept loop
  │     │
  │     └─ Confirm: "Ready for next concept?"
  │
  └─→ [Drawing Connections]
        │
        ├─ Loop (max 10 questions):
        │   ├─ AI: generateConnectionQuestion
        │   ├─ User: editor-based answer
        │   ├─ AI: evaluateConnectionAnswer
        │   └─ Maybe: follow-up question
        │
        └─ Display: course summary & stats
           │
          END
```

### 13.2 State Transition Graph

```
┌─────────────────┐
│ Initialization  │
└────────┬────────┘
         │ course created
         ↓
┌─────────────────┐
│   High-Level    │◄────┐
└────────┬────────┘     │
         │ user ready   │ (resume: high-level)
         ↓              │
┌─────────────────┐     │
│ Concept Learning│◄────┼────┐
└────────┬────────┘     │    │
         │ topics       │    │ (resume: concept-learning)
         │ mastered     │    │
         ↓              │    │
┌─────────────────┐     │    │
│  Memorization   │     │    │
└────────┬────────┘     │    │
         │ items        │    │ (resume: memorization)
         │ mastered     │    │
         ↓              │    │
  ┌─────────────┐       │    │
  │ Next Concept?│       │    │
  └──┬──────┬───┘       │    │
     │ Y    │ N         │    │
     └──────┼───────────┘    │
            ↓                │
    ┌───────────────────┐    │
    │Drawing Connections│◄───┘
    └────────┬──────────┘
             │ 10 questions OR user exit
             ↓
           [END]
```

### 13.3 Comprehension Scoring Flow

```
User Answer
     │
     ↓
┌─────────────────────────────────┐
│ AI: scoreComprehension()        │
│ Input: answer, topics[], history│
└─────────────┬───────────────────┘
              │
              ↓
    ┌─────────────────────┐
    │ Returns Array<{     │
    │   topic: string,    │
    │   comprehension: 1-5│
    │ }>                  │
    └─────────┬───────────┘
              │
              ↓
    ┌─────────────────────────────┐
    │ For each {topic, score}:    │
    │                             │
    │  1. Get current score       │
    │  2. finalScore = max(       │
    │      currentScore,          │
    │      newScore               │
    │    )                        │
    │  3. If improved:            │
    │     - Add to improvedTopics │
    │  4. Create ConceptAttempt   │
    │  5. updateConceptTopicProgress│
    └─────────┬───────────────────┘
              │
              ↓
    ┌─────────────────────────────┐
    │ Display progress bars for   │
    │ improved topics only        │
    └─────────────────────────────┘
```

### 13.4 Flashcard Scheduling Algorithm

```
Card Review Triggered
     │
     ↓
┌─────────────────────────────────┐
│ AI: evaluateFlashcardAnswer()   │
│ Returns: {comprehension, response}│
└─────────────┬───────────────────┘
              │
              ↓
    ┌─────────────────────────────┐
    │ Update Ease Factor:         │
    │                             │
    │ comp <= 1: ease *= 0.8      │
    │ comp <= 3: ease *= 0.85     │
    │ comp == 5: ease *= 1.15     │
    │                             │
    │ Clamp: MIN_EASE - MAX_EASE  │
    └─────────┬───────────────────┘
              │
              ↓
    ┌─────────────────────────────┐
    │ Calculate Interval:         │
    │                             │
    │ comp <= 1: interval = 1     │
    │ comp <= 3: interval = max(2,│
    │              floor(ease*0.8))│
    │ comp == 4: interval = ceil( │
    │              ease * 3)      │
    │ comp == 5: interval = ceil( │
    │              ease * 5)      │
    └─────────┬───────────────────┘
              │
              ↓
    ┌─────────────────────────────┐
    │ Update Success Count:       │
    │                             │
    │ If comp >= 4:               │
    │   successCount++            │
    │ Else:                       │
    │   successCount = 0          │
    └─────────┬───────────────────┘
              │
              ↓
    ┌─────────────────────────────┐
    │ Schedule Next Review:       │
    │                             │
    │ globalPos = increment()     │
    │ duePosition = globalPos +   │
    │               interval      │
    └─────────┬───────────────────┘
              │
              ↓
    ┌─────────────────────────────┐
    │ Check Mastery:              │
    │                             │
    │ If successCount >= 2:       │
    │   Remove from queue         │
    │   Mark as mastered          │
    │ Else:                       │
    │   Keep in queue             │
    └─────────────────────────────┘
```

---

## 14. Code References

### 14.1 Phase Files

| File | Lines of Code | Key Functions |
|------|---------------|---------------|
| `initialization.ts` | 249 | `start()`, topic refinement, goal generation |
| `highLevel.ts` | 396 | `start()`, `handleUserQuestions()`, `displayHighLevelProgress()` |
| `conceptLearning.ts` | 345 | `start()`, `learnConcept()`, `displayTopicProgress()` |
| `memorization.ts` | 519 | `start()`, `selectNextCard()`, `askFlashcardQuestion()`, `askSpecialQuestion()` |
| `drawingConnections.ts` | 113 | `start()` |

### 14.2 Manager Methods

**CourseManager** (`courseManager.ts`):
- Lines 131-142: `updateSessionPhase()`
- Lines 241-276: `updateConceptTopicProgress()`
- Lines 286-297: `getUnmasteredTopics()`
- Lines 299-312: `getAllTopicsComprehension()`
- Lines 158-216: `updateItemProgress()`
- Lines 398-415: `getItemScheduling()`
- Lines 417-428: `incrementGlobalPosition()`
- Lines 332-356: `getStrugglingItems()`

### 14.3 Orchestration

**start.ts** (Lines 8-36):
```typescript
const initPhase = new InitializationPhase();
const { course, existingUnderstanding, timeAvailable } = await initPhase.start(options);

const session = await courseManager.createSession(course.name, 'cli-user');

await highLevelPhase.start(course, session);
await conceptLearningPhase.start(course, session);
await connectionsPhase.start(course, session);
```

**resume.ts** (Lines 91-128):
```typescript
switch (phase) {
  case 'high-level':
    // Full sequence
  case 'concept-learning':
  case 'memorization':
    // From concepts onward
  case 'drawing-connections':
    // Final phase only
}
```

---

## Appendix A: Type Definitions

```typescript
// Core Types
type Phase = 'initialization' | 'high-level' | 'concept-learning' |
             'memorization' | 'drawing-connections';

type TimeAvailable = '<15min' | '15-60min' | '1-6hours' |
                     '6-12hours' | '12hours+';

type Understanding = 'None - Complete beginner' |
                     'Some - I know the basics' |
                     'Strong - I want advanced insights';

type Comprehension = 1 | 2 | 3 | 4 | 5;

type SpecialQuestionType = 'elaboration' | 'connection' | 'high-level';

// Course Structure
interface Course {
  id?: string;
  name: string;
  userId?: string;
  backgroundKnowledge?: string[];
  concepts: Concept[];
  'drawing-connections': string[];
}

interface Concept {
  name: string;
  'high-level': string[];
  memorize: {
    fields: string[];
    items: string[];
  };
}

// Progress Tracking
interface LearningSession {
  userId: string;
  courseId: string;
  currentPhase: Phase;
  currentConcept?: string;
  conceptsProgress: Map<string, ConceptProgress>;
  conversationHistory: Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
  }>;
  startTime: Date;
  lastActivityTime: Date;
  existingUnderstanding: string;
  timeAvailable: string;
}

interface ConceptProgress {
  conceptName: string;
  itemsProgress: Map<string, ItemProgress>;
  topicProgress: Map<string, TopicProgress>;
  specialQuestionsAsked: SpecialQuestion[];
  globalPositionCounter: number;
}

interface TopicProgress {
  topicName: string;
  currentComprehension: Comprehension;
  attempts: ConceptAttempt[];
}

interface ItemProgress {
  itemName: string;
  attempts: FlashcardAttempt[];
  successCount: number;        // 0-2
  easeFactor: number;           // 1.3-4.0
  interval: number;
  lastReviewPosition: number;
  nextDuePosition: number;
}

interface FlashcardSchedule {
  item: string;
  easeFactor: number;
  interval: number;
  duePosition: number;
  successCount: number;
}
```

---

**Report End**

*This analysis is based on source code review and does not include runtime testing. For production deployment, comprehensive integration testing is recommended to validate transition logic and state persistence.*
