# Question Generation + CourseManager Integration Synthesis

**Date:** 2025-10-09
**Purpose:** Understand the bidirectional data flow between question generation and course state management
**Status:** Research Complete

---

## Executive Summary

The learning system operates through a **sophisticated feedback loop** where courseManager state drives question selection, and question responses update courseManager state to adapt future question difficulty and type. This creates a dynamic learning experience that responds to learner performance in real-time.

**Key Integration Points:**
1. **State → Questions:** CourseManager analytics determine which questions to ask
2. **Questions → State:** AI evaluation results update progress tracking
3. **State → Difficulty:** Ease factors and comprehension scores adjust question scheduling
4. **State → Special Questions:** Performance patterns trigger intervention questions

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        COURSEMANAGER STATE                          │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ ConceptProgress {                                            │  │
│  │   topicProgress: Map<topic, TopicProgress>                   │  │
│  │   itemsProgress: Map<item, ItemProgress>                     │  │
│  │   globalPositionCounter: number                              │  │
│  │   specialQuestionsAsked: SpecialQuestion[]                   │  │
│  │ }                                                             │  │
│  └──────────────────────────────────────────────────────────────┘  │
└────────────┬────────────────────────────────────┬───────────────────┘
             │                                    │
             │ STATE DRIVES QUESTIONS             │ RESPONSES UPDATE STATE
             ↓                                    ↑
┌────────────▼────────────────────────────────────┴───────────────────┐
│                   QUESTION GENERATION SYSTEM                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ Question Selection Logic                                     │  │
│  │  • getUnmasteredTopics() → Concept Questions                 │  │
│  │  • getStrugglingItems() → Elaboration Questions              │  │
│  │  • getWellPerformingItems() → Connection Questions           │  │
│  │  • getItemScheduling() → Flashcard Selection                 │  │
│  │  • getAllTopicsComprehension() → High-Level Recall           │  │
│  └──────────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ AI Generation (gpt-4.1)                                      │  │
│  │  • generateConceptQuestion(unmasteredTopics, history)        │  │
│  │  • generateFlashcardQuestion(item, fields)                   │  │
│  │  • generateElaborationQuestion(strugglingItem, lastAttempt)  │  │
│  │  • generateConnectionToStruggling(mastered, struggling)      │  │
│  │  • generateHighLevelRecall(weakTopics, strugglingItems)      │  │
│  └──────────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ AI Evaluation (gpt-4.1-mini)                                 │  │
│  │  • evaluateConceptAnswer() → {comprehension, targetTopic}    │  │
│  │  • evaluateFlashcardAnswer() → {comprehension, response}     │  │
│  │  • scoreComprehension() → Array<{topic, comprehension}>      │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                           │                                          │
│                           ↓                                          │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ State Updates                                                │  │
│  │  • updateConceptTopicProgress(attempt)                       │  │
│  │  • updateItemProgress(attempt, scheduling)                   │  │
│  │  • incrementGlobalPosition()                                 │  │
│  │  • addSpecialQuestion()                                      │  │
│  └──────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Phase 1: High-Level Phase

### State-Driven Question Selection

**CourseManager Methods Used:**
- `getAllTopicsComprehension(session, conceptName, course["background-knowledge"])` → Returns comprehension map for all background topics

**Question Selection Flow:**
```typescript
// STATE READ
const topicsComprehension = courseManager.getAllTopicsComprehension(
  session,
  'background',
  course["background-knowledge"]
);

// FILTER UNMASTERED TOPICS
const unmasteredTopics = Array.from(topicsComprehension.entries())
  .filter(([_, comprehension]) => comprehension < 5)
  .map(([topic]) => topic);

// GENERATE QUESTION
const question = await ai.generateHighLevelQuestion(
  unmasteredTopics,
  session.conversationHistory.slice(-10),
  session.existingUnderstanding
);
```

**Adaptive Behavior:**
- **First question:** Includes 3-paragraph introduction to course
- **Subsequent questions:** Build on conversation history (last 10 messages)
- **Question difficulty:** Adapts based on `existingUnderstanding` (beginner/intermediate/advanced)

---

### Bidirectional Data Flow

```
┌────────────────────────────────────────────────────────────────┐
│ STATE → QUESTION                                               │
│                                                                │
│ topicsComprehension: {                                         │
│   "Neural Networks": 3,  ← Below mastery                       │
│   "Backpropagation": 0,  ← Never asked                         │
│   "Optimization": 5      ← Already mastered, skip              │
│ }                                                               │
│                                                                │
│ → unmasteredTopics: ["Neural Networks", "Backpropagation"]     │
│ → AI generates question targeting these topics                 │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│ USER ANSWER → AI EVALUATION → STATE UPDATE                    │
│                                                                │
│ User: "Neural networks learn by adjusting weights through      │
│        gradient descent to minimize loss."                     │
│                                                                │
│ AI Evaluation (parallel processing):                           │
│   ├─ generateResponse() → Teaching response + follow-up       │
│   └─ scoreComprehension() → [                                 │
│         {topic: "Neural Networks", comprehension: 4},          │
│         {topic: "Optimization", comprehension: 4}              │
│       ]                                                         │
│                                                                │
│ State Update:                                                  │
│   for each {topic, comprehension}:                             │
│     attempt = { question, userAnswer, aiResponse, timestamp }  │
│     courseManager.updateConceptTopicProgress(session, concept, attempt)
│       → topicProgress.currentComprehension = max(3, 4) = 4     │
│       → topicProgress.attempts.push(attempt)                   │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│ STATE UPDATE → NEXT QUESTION                                   │
│                                                                │
│ Updated comprehension:                                          │
│   "Neural Networks": 4 (was 3)                                 │
│   "Backpropagation": 0 (still unmastered)                      │
│   "Optimization": 5 (now mastered from answer)                 │
│                                                                │
│ → Next question will target "Backpropagation" and continue     │
│   building "Neural Networks" to 5/5                            │
└────────────────────────────────────────────────────────────────┘
```

**Key Pattern:**
- Comprehension is a **high-water mark** (never decreases)
- Multiple topics can be scored from a single answer
- Loop continues until ALL topics reach 5/5
- Skip command (`/skip`) immediately sets topic to 5/5

---

## Phase 2: Concept Learning Phase

### State-Driven Question Selection

**CourseManager Methods Used:**
- `getUnmasteredTopics(session, conceptName, concept["high-level"])` → Returns array of topic names with comprehension < 5

**Question Selection Flow:**
```typescript
// STATE READ
let unmasteredTopics = courseManager.getUnmasteredTopics(
  session,
  concept.name,
  concept["high-level"]
);

// MASTERY-DRIVEN LOOP
while (unmasteredTopics.length > 0) {
  // GENERATE QUESTION
  const question = await ai.generateConceptQuestion(
    concept,
    unmasteredTopics,
    session.conversationHistory.slice(-10),
    session.existingUnderstanding
  );

  // USER ANSWERS
  const answer = await getInput();

  // PARALLEL EVALUATION
  const [response, comprehensionUpdates] = await Promise.all([
    ai.evaluateConceptAnswer(question, answer, history, level),
    ai.scoreComprehension(answer, unmasteredTopics, history, level, "concept")
  ]);

  // UPDATE STATE
  for (const update of comprehensionUpdates) {
    await courseManager.updateConceptTopicProgress(session, concept.name, {
      question,
      userAnswer: answer,
      aiResponse: {
        comprehension: update.comprehension,
        response: response.response,
        targetTopic: update.topic
      },
      timestamp: new Date()
    });
  }

  // REFRESH UNMASTERED TOPICS (feedback loop)
  unmasteredTopics = courseManager.getUnmasteredTopics(session, concept.name, concept["high-level"]);
}
```

**Adaptive Behavior:**
- **First question for concept:** Includes introduction to concept
- **Targeted teaching:** AI focuses on unmastered topics from state
- **Progress tracking:** Shows which topics improved after each answer
- **Context awareness:** Uses last 10 conversation messages for context

---

### Special Handling: "I Don't Know" Responses

**State Integration:**
```typescript
// AI detects "I don't know" response
if (userAnswerIndicatesUncertainty) {
  // AI searches conversation history for the EXACT question
  const exactQuestion = findInHistory(session.conversationHistory, currentQuestion);

  // Provides direct answer + explanation + example
  // No comprehension update (0/5 maintained)
  // Next question explores different aspect of same topic
}
```

**Result:**
- Topic remains at current comprehension level
- `getUnmasteredTopics()` will continue returning this topic
- Next iteration will ask a different angle on the same topic

---

## Phase 3: Memorization Phase (Spaced Repetition)

### State-Driven Flashcard Selection

**CourseManager Methods Used:**
- `getItemScheduling(session, conceptName, itemName)` → Returns scheduling data or null
- `isItemMastered(session, conceptName, itemName)` → Returns true if successCount >= 2
- `getGlobalPosition(session, conceptName)` → Returns current position counter
- `incrementGlobalPosition(session, conceptName)` → Advances counter, returns new value

**Flashcard Selection Algorithm:**
```typescript
// INITIALIZE QUEUE FROM STATE
const scheduleQueue: FlashcardSchedule[] = [];

for (const item of concept.memorize.items) {
  // CHECK IF ALREADY MASTERED
  const existingSchedule = courseManager.getItemScheduling(session, concept.name, item);

  if (existingSchedule && existingSchedule.successCount >= 2) {
    // Item already mastered in previous session, skip
    continue;
  }

  // ADD TO QUEUE (restore previous state or initialize)
  scheduleQueue.push({
    item: item,
    easeFactor: existingSchedule?.easeFactor || 2.5,
    interval: existingSchedule?.interval || 0,
    duePosition: existingSchedule?.nextDuePosition || 0,
    successCount: existingSchedule?.successCount || 0,
    lastReviewPosition: existingSchedule?.lastReviewPosition || 0
  });
}

// CARD SELECTION LOOP
while (scheduleQueue.length > 0) {
  const currentPosition = courseManager.getGlobalPosition(session, concept.name);

  // SELECT NEXT CARD (lowest duePosition among overdue cards)
  const overdueCards = scheduleQueue.filter(c => c.duePosition <= currentPosition);
  const nextCard = overdueCards.length > 0
    ? overdueCards.sort((a, b) => a.duePosition - b.duePosition)[0]
    : scheduleQueue.sort((a, b) => a.duePosition - b.duePosition)[0];

  // ASK QUESTION...
}
```

**Key State Behaviors:**
1. **Session resumption:** Restores exact scheduling state from previous session
2. **Position-based scheduling:** Uses global counter, not time
3. **Overdue prioritization:** Cards past their due position are reviewed first
4. **Skip handling:** Unmastered items remain in queue across sessions

---

### Bidirectional Data Flow: Flashcard Evaluation

```
┌────────────────────────────────────────────────────────────────┐
│ STATE → FLASHCARD QUESTION                                     │
│                                                                │
│ itemScheduling = {                                             │
│   easeFactor: 2.1,      ← Previous difficulty                  │
│   successCount: 1,      ← One success so far                   │
│   duePosition: 5,       ← Due for review                       │
│ }                                                               │
│ currentPosition = 6     ← We're past due                       │
│                                                                │
│ → Select this card for review                                  │
│ → Generate question asking for all fields                      │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│ USER ANSWER → AI EVALUATION → SCHEDULING UPDATE               │
│                                                                │
│ AI evaluates answer:                                           │
│   comprehension: 4 (Good understanding, minor gaps)            │
│                                                                │
│ Ease factor adjustment:                                        │
│   score 4 → ease unchanged (2.1)                               │
│                                                                │
│ Interval calculation:                                          │
│   interval = ceil(easeFactor * 3) = ceil(2.1 * 3) = 7         │
│                                                                │
│ Success count update:                                          │
│   comprehension >= 4 → successCount++ (1 → 2)                  │
│   successCount >= 2 → MASTERED!                                │
│                                                                │
│ Position update:                                               │
│   currentPosition = incrementGlobalPosition() = 7              │
│   nextDuePosition = 7 + 7 = 14 (won't see for 7 cards)        │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│ STATE UPDATE → COURSEMANAGER                                   │
│                                                                │
│ courseManager.updateItemProgress(session, concept, item, {     │
│   question,                                                     │
│   userAnswer,                                                   │
│   aiResponse: { comprehension: 4, response },                  │
│   timestamp                                                     │
│ }, {                                                            │
│   easeFactor: 2.1,                                             │
│   interval: 7,                                                 │
│   nextDuePosition: 14,                                         │
│   successCount: 2                                              │
│ })                                                              │
│                                                                │
│ → itemProgress.attempts.push(attempt)                          │
│ → itemProgress.easeFactor = 2.1                                │
│ → itemProgress.interval = 7                                    │
│ → itemProgress.nextDuePosition = 14                            │
│ → itemProgress.successCount = 2                                │
│ → itemProgress.lastReviewPosition = 7                          │
│                                                                │
│ → conceptProgress.globalPositionCounter = 7                    │
│                                                                │
│ REMOVE FROM QUEUE (mastered!)                                  │
└────────────────────────────────────────────────────────────────┘
```

---

### Difficulty Adjustment Algorithm

**Ease Factor Adjustment (affects interval growth):**
```typescript
function updateEaseFactor(comprehension: number, currentEase: number): number {
  let newEase = currentEase;

  if (comprehension <= 1) {
    newEase *= 0.8;   // Much harder, review much sooner
  } else if (comprehension <= 3) {
    newEase *= 0.85;  // Harder, review sooner
  } else if (comprehension === 5) {
    newEase *= 1.15;  // Easier, review later
  }
  // Score 4: no change to ease

  return Math.max(1.3, Math.min(4.0, newEase));  // Bounded [1.3, 4.0]
}
```

**Interval Calculation (questions until next review):**
```typescript
function calculateInterval(comprehension: number, ease: number): number {
  if (comprehension <= 1) {
    return 1;  // Immediate review
  } else if (comprehension <= 3) {
    return Math.max(2, Math.floor(ease * 0.8));  // Short interval
  } else if (comprehension === 4) {
    return Math.ceil(ease * 3);  // Medium interval
  } else {  // comprehension === 5
    return Math.ceil(ease * 5);  // Long interval
  }
}
```

**Visual Difficulty Indicators (CLI only):**
```typescript
if (easeFactor < 2.0) {
  displayColor = RED;
  label = "Difficult";
} else if (easeFactor < 3.0) {
  displayColor = YELLOW;
  label = "Medium";
} else {
  displayColor = GREEN;
  label = "Easy";
}
```

**Feedback Loop Example:**
```
Card 1: Score 2 → ease 2.5 → 2.125 → interval 2
Card 2: Score 3 → ease 2.125 → 1.806 → interval 2
Card 3: Score 1 → ease 1.806 → 1.445 → interval 1 (immediate)
Card 4: Score 5 → ease 1.445 → 1.662 → interval 8
Card 5: Score 4 → ease 1.662 (unchanged) → interval 5
Card 6: Score 4 → successCount = 2 → MASTERED, remove from queue
```

---

## Special Question System: State-Driven Interventions

### Decision Tree for Special Question Insertion

**After each flashcard evaluation, state analytics determine if a special question should interrupt:**

```
┌─────────────────────────────────────────────────────────────────┐
│ POST-FLASHCARD STATE ANALYSIS                                   │
│                                                                 │
│ lastComprehension = 2 (struggling)                              │
│ random = Math.random() = 0.35                                   │
│                                                                 │
│ ┌─────────────────────────────────────────────────────────┐   │
│ │ IF comprehension ≤ 2 (STRUGGLING)                       │   │
│ │   random < 0.4 (40%) → ELABORATION QUESTION             │   │
│ │   random < 0.6 (20%) → HIGH-LEVEL RECALL QUESTION       │   │
│ │   else (40%) → No special question, continue            │   │
│ └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│ 0.35 < 0.4 → ELABORATION TRIGGERED                              │
│                                                                 │
│ STATE READ FOR ELABORATION QUESTION:                            │
│   - strugglingItem = current flashcard item                     │
│   - lastAttempt = itemProgress.attempts[last]                   │
│   - userAnswer = lastAttempt.userAnswer                         │
│                                                                 │
│ → generateElaborationQuestion(strugglingItem, lastAttempt)      │
└─────────────────────────────────────────────────────────────────┘
```

### Elaboration Questions (Comprehension ≤ 2)

**State Analytics:**
```typescript
// After flashcard with low score
if (lastComprehension <= 2) {
  const random = Math.random();

  if (random < 0.4) {  // 40% chance
    const strugglingItem = currentCard.item;
    const lastAttempt = courseManager.getLastAttemptComprehension(
      session,
      concept.name,
      strugglingItem
    );

    const elaborationQuestion = await ai.generateElaborationQuestion(
      strugglingItem,
      lastAttempt,
      concept,
      session.conversationHistory.slice(-10)
    );

    // Ask elaboration question (Why? How? What if?)
    // User answers
    // AI provides teaching response (no scoring)

    await courseManager.addSpecialQuestion(session, concept.name, {
      type: 'elaboration',
      question: elaborationQuestion,
      answer: userAnswer,
      targetItem: strugglingItem,
      timestamp: new Date()
    });
  }
}
```

**Question Types Generated:**
1. **Causal:** "Why does [mechanism] in [item] lead to [outcome]?"
2. **Mechanistic:** "How does [item] fundamentally work at its core?"
3. **Comparative:** "Why is [item] different from [related concept]?"
4. **Predictive:** "What would happen if [parameter] in [item] changed?"
5. **Integrative:** "How does [item] connect to [other memorized item]?"

**Key Behavior:**
- No comprehension scoring (doesn't affect itemProgress)
- Purely educational intervention
- Helps build mental models for struggling items
- Tracked in `specialQuestionsAsked[]` for analytics

---

### Connection Questions (Comprehension = 5)

**State Analytics:**
```typescript
// After flashcard with perfect score
if (lastComprehension === 5) {
  // CHECK FOR STRUGGLING ITEMS
  const strugglingItems = courseManager.getStrugglingItems(
    session,
    concept.name,
    2  // threshold: average comprehension ≤ 2
  );

  if (strugglingItems.length > 0) {
    const random = Math.random();

    if (random < 0.3) {  // 30% chance
      const masteredItem = currentCard.item;
      const strugglingItem = strugglingItems[0].item;  // Worst performing

      const connectionQuestion = await ai.generateConnectionToStruggling(
        masteredItem,
        strugglingItem,
        concept,
        session.existingUnderstanding
      );

      // Ask connection question
      // User answers
      // AI provides feedback

      await courseManager.addSpecialQuestion(session, concept.name, {
        type: 'connection',
        question: connectionQuestion,
        answer: userAnswer,
        targetItem: strugglingItem,
        connectedItem: masteredItem,
        timestamp: new Date()
      });
    }
  }
}
```

**getStrugglingItems() Implementation:**
```typescript
getStrugglingItems(session, conceptName, threshold = 2) {
  const conceptProgress = session.conceptsProgress.get(conceptName);
  const results = [];

  for (const [itemName, itemProgress] of conceptProgress.itemsProgress) {
    if (itemProgress.attempts.length === 0) continue;

    // Calculate average comprehension across all attempts
    const avgComprehension = itemProgress.attempts
      .reduce((sum, att) => sum + att.aiResponse.comprehension, 0)
      / itemProgress.attempts.length;

    if (avgComprehension <= threshold) {
      results.push({ item: itemName, averageComprehension: avgComprehension });
    }
  }

  // Sort by worst performing first
  return results.sort((a, b) => a.averageComprehension - b.averageComprehension);
}
```

**Question Templates:**
1. **Structural:** "What mechanism in [mastered] works similarly to [struggling]?"
2. **Contrast:** "How does [struggling] achieve [outcome] differently than [mastered]?"
3. **Causal:** "How does [principle] in [mastered] explain [struggling]'s behavior?"
4. **Functional:** "What equivalent role does [struggling] play compared to [mastered]?"
5. **Extension:** "How does [struggling] extend the principle from [mastered]?"

**Cognitive Strategy:**
- Uses strong knowledge (mastered item) as anchor
- Builds bridge to struggling item through explicit connections
- Leverages analogical reasoning
- Tracked for analytics (which connections helped most)

---

### High-Level Recall Questions (All Comprehension Levels)

**State Analytics:**
```typescript
// Triggered probabilistically based on last comprehension
let shouldAskHighLevel = false;

if (lastComprehension <= 2) {
  // After elaboration check (40%), 20% chance for high-level
  if (Math.random() < 0.6) shouldAskHighLevel = true;
} else if (lastComprehension === 5) {
  // After connection check (30%), 50% or 20% chance for high-level
  if (Math.random() < 0.5) shouldAskHighLevel = true;
} else {
  // Medium scores: 20% chance
  if (Math.random() < 0.2) shouldAskHighLevel = true;
}

if (shouldAskHighLevel) {
  // GATHER STATE ANALYTICS
  const weakTopics = Array.from(
    courseManager.getAllTopicsComprehension(session, concept.name, concept["high-level"])
  )
    .filter(([_, comp]) => comp < 5)
    .map(([topic]) => topic);

  const strugglingItems = courseManager.getStrugglingItems(session, concept.name, 4);

  const highLevelQuestion = await ai.generateHighLevelRecall(
    concept,
    weakTopics,
    strugglingItems.map(s => s.item),
    session.existingUnderstanding
  );

  // Ask question, user answers, AI evaluates

  await courseManager.addSpecialQuestion(session, concept.name, {
    type: 'high-level',
    question: highLevelQuestion,
    answer: userAnswer,
    timestamp: new Date()
  });
}
```

**Question Generation Strategy:**
```typescript
// AI targets WEAK TOPICS from concept-learning phase
// Uses STRUGGLING ITEMS as concrete examples
// Creates synthesis question bridging memorization and concepts

// Beginner examples:
"How does [struggling item] relate to [weak topic]?"
"What connects [item A] and [item B] regarding [weak topic]?"

// Intermediate examples:
"How does [topic] explain why [struggling items] behave differently?"
"What pattern connects [items] to the principle of [topic]?"

// Advanced examples:
"What non-obvious relationship exists between [items] and [topic]?"
"How do edge cases in [topic] explain [struggling items]' exceptions?"
```

**Purpose:**
- Prevents rote memorization by requiring synthesis
- Connects memorized facts back to conceptual understanding
- Identifies gaps in conceptual knowledge exposed by memorization struggles
- Provides breaks in flashcard drilling

---

### Special Question Insertion Rates Summary

| Last Comprehension | Elaboration | Connection | High-Level | No Special | Total |
|-------------------|-------------|------------|------------|------------|-------|
| 0-2 (Struggling)  | 40%         | 0%         | 20%        | 40%        | 100%  |
| 3-4 (Medium)      | 0%          | 0%         | 20%        | 80%        | 100%  |
| 5 (Perfect)       | 0%          | 30%*       | 20%**      | 50%        | 100%  |

*Connection only if struggling items exist
**Adjusted to 50% if no struggling items exist (since connection is skipped)

**Design Rationale:**
1. **Struggling learners** get conceptual help (elaboration) or broader synthesis (high-level)
2. **Perfect scores** trigger peer teaching (connection) or synthesis (high-level)
3. **Medium scores** get occasional synthesis but mostly continue drilling
4. **Maintains flow:** Even struggling learners get uninterrupted flashcards 40% of time

---

## Phase 4: Drawing Connections

### State-Driven Synthesis Questions

**CourseManager Methods Used:**
- `getAllTopicsComprehension(session, conceptName, topics)` → Comprehension map for all concepts
- `session.conceptsProgress` → Iterate all mastered concepts

**Question Selection Flow:**
```typescript
// STATE READ: All mastered concepts
const masteredConcepts = Array.from(session.conceptsProgress.keys());

// STATE READ: Check all concepts are fully mastered
let allConceptsMastered = true;
for (const conceptName of masteredConcepts) {
  const concept = course.concepts.find(c => c.name === conceptName);
  const topicsComprehension = courseManager.getAllTopicsComprehension(
    session,
    conceptName,
    concept["high-level"]
  );

  const unmasteredTopics = Array.from(topicsComprehension.values())
    .filter(comp => comp < 5);

  if (unmasteredTopics.length > 0) {
    allConceptsMastered = false;
    break;
  }
}

if (!allConceptsMastered) {
  // User should complete concept-learning first
  return;
}

// GENERATE SYNTHESIS QUESTION
const question = await ai.generateConnectionQuestion(
  masteredConcepts,
  course["drawing-connections"],
  session.conversationHistory.slice(-10),
  session.existingUnderstanding
);
```

**Adaptive Behavior:**
- Requires ALL concepts mastered (all topics at 5/5)
- Synthesizes across 2-3 concepts per question
- Real-world scenarios with multiple constraints
- Difficulty adapts to `existingUnderstanding`

**No State Updates:**
- This phase doesn't update comprehension scores
- Purely synthesis practice
- Completes after fixed number of questions (10 max)

---

## Complete State-Driven Question Flow

### Example: Full Learning Journey for One Concept

```
┌─────────────────────────────────────────────────────────────────┐
│ INITIAL STATE                                                   │
├─────────────────────────────────────────────────────────────────┤
│ conceptProgress: {                                              │
│   topicProgress: {}     // Empty                                │
│   itemsProgress: {}     // Empty                                │
│   globalPositionCounter: 0                                      │
│   specialQuestionsAsked: []                                     │
│ }                                                               │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ CONCEPT-LEARNING PHASE                                          │
├─────────────────────────────────────────────────────────────────┤
│ Question 1: "How do you think about attention mechanisms?"      │
│ Answer: "They help focus on relevant parts..."                  │
│ State Update:                                                   │
│   topicProgress["Attention Mechanism"] = {                      │
│     currentComprehension: 4,                                    │
│     attempts: [attempt1]                                        │
│   }                                                             │
│                                                                 │
│ Question 2: "What makes self-attention different?"              │
│ Answer: "It compares tokens within same sequence..."            │
│ State Update:                                                   │
│   topicProgress["Self-Attention"] = {                           │
│     currentComprehension: 5,  // MASTERED                       │
│     attempts: [attempt1]                                        │
│   }                                                             │
│   topicProgress["Attention Mechanism"] = {                      │
│     currentComprehension: 5,  // Also improved                  │
│     attempts: [attempt1, attempt2]                              │
│   }                                                             │
│                                                                 │
│ getUnmasteredTopics() returns []                                │
│ → Phase complete                                                │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ MEMORIZATION PHASE                                              │
├─────────────────────────────────────────────────────────────────┤
│ Initialize queue:                                               │
│   - Query Mechanism (easeFactor: 2.5, due: 0)                   │
│   - Key Matrix (easeFactor: 2.5, due: 0)                        │
│   - Value Matrix (easeFactor: 2.5, due: 0)                      │
│                                                                 │
│ Flashcard 1: "Query Mechanism"                                  │
│   Comprehension: 3                                              │
│   → easeFactor: 2.5 → 2.125                                     │
│   → interval: 2                                                 │
│   → successCount: 0                                             │
│   → globalPosition: 0 → 1                                       │
│   → duePosition: 1 + 2 = 3                                      │
│   State:                                                        │
│     itemsProgress["Query Mechanism"] = {                        │
│       attempts: [attempt1],                                     │
│       easeFactor: 2.125,                                        │
│       interval: 2,                                              │
│       successCount: 0,                                          │
│       nextDuePosition: 3                                        │
│     }                                                           │
│     globalPositionCounter: 1                                    │
│                                                                 │
│ Flashcard 2: "Key Matrix"                                       │
│   Comprehension: 4                                              │
│   → successCount: 1                                             │
│   → globalPosition: 2                                           │
│   State updated for "Key Matrix"                                │
│                                                                 │
│ Flashcard 3: "Value Matrix"                                     │
│   Comprehension: 2                                              │
│   → successCount: 0                                             │
│   → globalPosition: 3                                           │
│                                                                 │
│   Special Question Check:                                       │
│     comprehension = 2 (≤ 2)                                     │
│     random = 0.25 < 0.4                                         │
│     → ELABORATION TRIGGERED                                     │
│                                                                 │
│   Elaboration: "Why do transformers need separate value         │
│                 matrices rather than reusing keys?"             │
│   Answer: "Values contain the actual information to pass..."    │
│   State:                                                        │
│     specialQuestionsAsked.push({                                │
│       type: 'elaboration',                                      │
│       targetItem: 'Value Matrix',                               │
│       question: "...",                                          │
│       answer: "..."                                             │
│     })                                                          │
│                                                                 │
│ Flashcard 4: "Query Mechanism" (due again at position 3)        │
│   Comprehension: 5                                              │
│   → successCount: 1                                             │
│   → globalPosition: 4                                           │
│                                                                 │
│   Special Question Check:                                       │
│     comprehension = 5                                           │
│     strugglingItems = getStrugglingItems(threshold: 2)          │
│       → ["Value Matrix"] (avg comp: 2)                          │
│     random = 0.15 < 0.3                                         │
│     → CONNECTION TRIGGERED                                      │
│                                                                 │
│   Connection: "The query mechanism determines relevance         │
│                scores. How does the value matrix use those      │
│                scores differently than the key matrix?"         │
│   Answer: "Value matrix content is weighted by attention..."    │
│   State: specialQuestionsAsked.push(...)                        │
│                                                                 │
│ ... Continue until all items have successCount >= 2 ...         │
│                                                                 │
│ Final State:                                                    │
│   itemsProgress: {                                              │
│     "Query Mechanism": { successCount: 2, easeFactor: 2.42 }    │
│     "Key Matrix": { successCount: 2, easeFactor: 2.5 }          │
│     "Value Matrix": { successCount: 2, easeFactor: 1.85 }       │
│   }                                                             │
│   globalPositionCounter: 15                                     │
│   specialQuestionsAsked: [elaboration1, connection1, ...]       │
└─────────────────────────────────────────────────────────────────┘
```

---

## Key Integration Patterns

### 1. Parallel Processing for Efficiency

**Pattern:**
```typescript
// ANTI-PATTERN (sequential)
const response = await ai.evaluateConceptAnswer(...);
const comprehension = await ai.scoreComprehension(...);

// BEST PRACTICE (parallel)
const [response, comprehension] = await Promise.all([
  ai.evaluateConceptAnswer(...),
  ai.scoreComprehension(...)
]);
```

**Used in:**
- High-level phase
- Concept-learning phase

**Benefit:** Reduces latency by ~50% (two model calls happen simultaneously)

---

### 2. State-First Architecture

**Pattern:**
```typescript
// Always read state before generating questions
const unmasteredTopics = courseManager.getUnmasteredTopics(...);

// Generate question targeting state-identified gaps
const question = await ai.generateConceptQuestion(unmasteredTopics, ...);

// Update state immediately after evaluation
await courseManager.updateConceptTopicProgress(...);

// Re-query state for next iteration (feedback loop)
unmasteredTopics = courseManager.getUnmasteredTopics(...);
```

**Benefits:**
- Questions always target current learning needs
- Progress is persistent (survives session interruptions)
- AI doesn't need to track progress (stateless)
- Clear separation of concerns

---

### 3. High-Water Mark Comprehension

**Pattern:**
```typescript
topicProgress.currentComprehension = Math.max(
  topicProgress.currentComprehension,
  newComprehension
);
```

**Rationale:**
- Learners shouldn't be penalized for occasional weak answers
- Once knowledge is demonstrated, it's considered learned
- Prevents discouragement from fluctuating performance
- Matches real pedagogy: you don't "unlearn" mastered concepts

**Trade-off:** Can't detect knowledge degradation over time

---

### 4. Probabilistic Intervention

**Pattern:**
```typescript
const random = Math.random();

if (strugglingIndicator && random < 0.4) {
  // 40% chance of intervention
  insertSpecialQuestion('elaboration');
} else if (excellingIndicator && random < 0.3) {
  // 30% chance of peer teaching
  insertSpecialQuestion('connection');
}
```

**Benefits:**
- Prevents predictability (keeps learners engaged)
- Balances drilling with understanding
- Ensures most time on flashcards (not constant interruptions)
- Allows A/B testing of intervention rates

**Design Principle:** Higher intervention rate for struggling learners (60% special questions) vs medium learners (20%)

---

### 5. Conversation History as Context

**Pattern:**
```typescript
const recentHistory = session.conversationHistory.slice(-10);

const question = await ai.generateConceptQuestion(
  concept,
  unmasteredTopics,
  recentHistory,  // ← AI uses for context
  level
);
```

**Benefits:**
- Questions build on previous discussion
- Avoids redundant questions
- AI can reference earlier examples
- Creates coherent learning narrative

**Trade-off:** Longer prompts, slightly slower generation

---

### 6. Position-Based Scheduling

**Pattern:**
```typescript
const currentPosition = courseManager.incrementGlobalPosition(session, concept.name);
schedule.nextDuePosition = currentPosition + interval;

// Later...
const overdueCards = scheduleQueue.filter(c => c.duePosition <= currentPosition);
```

**Benefits:**
- Deterministic (not affected by session gaps)
- Fixed number of cards between reviews
- Easy to resume interrupted sessions
- No timezone or date math complications

**Limitations:**
- Doesn't account for time-based memory decay
- 7 cards over 1 week ≠ 7 cards over 1 day (but treated same)

---

## Decision Trees

### Master Decision Tree: Question Type Selection

```
┌─────────────────────────────────────────────────────────────────┐
│ START: Which question should I ask next?                        │
└───────────────────────────┬─────────────────────────────────────┘
                            ↓
                    ┌───────────────────┐
                    │ Check Phase       │
                    └───────┬───────────┘
                            ↓
        ┌───────────────────┼───────────────────┐
        ↓                   ↓                   ↓
┌───────────────┐   ┌───────────────┐   ┌──────────────┐
│ High-Level    │   │ Concept       │   │ Memorization │
│ Phase         │   │ Learning      │   │ Phase        │
└───────┬───────┘   └───────┬───────┘   └──────┬───────┘
        ↓                   ↓                   ↓
┌───────────────────────────────────────────────────────────────┐
│ STATE QUERY                                                   │
├───────────────────────────────────────────────────────────────┤
│ unmasteredTopics =                                            │
│   getAllTopicsComprehension()                                 │
│   .filter(comp < 5)                                           │
└───────────────────┬───────────────────────────────────────────┘
                    ↓
            ┌───────────────┐
            │ Any unmastered│
            │ topics?       │
            └───┬───────┬───┘
                │ YES   │ NO
                ↓       ↓
        ┌───────────┐ ┌─────────────┐
        │ Generate  │ │ End Phase   │
        │ High-Level│ └─────────────┘
        │ Question  │
        └───────────┘

┌───────────────────────────────────────────────────────────────┐
│ STATE QUERY                                                   │
├───────────────────────────────────────────────────────────────┤
│ unmasteredTopics =                                            │
│   getUnmasteredTopics(concept["high-level"])                  │
└───────────────────┬───────────────────────────────────────────┘
                    ↓
            ┌───────────────┐
            │ Any unmastered│
            │ topics?       │
            └───┬───────┬───┘
                │ YES   │ NO
                ↓       ↓
        ┌───────────┐ ┌─────────────┐
        │ Generate  │ │ Move to     │
        │ Concept   │ │ Memorization│
        │ Question  │ └─────────────┘
        └───────────┘

┌───────────────────────────────────────────────────────────────┐
│ STATE QUERY                                                   │
├───────────────────────────────────────────────────────────────┤
│ scheduleQueue = []                                            │
│ for each item:                                                │
│   scheduling = getItemScheduling(item)                        │
│   if (!scheduling || successCount < 2):                       │
│     scheduleQueue.push(item, scheduling || defaults)          │
└───────────────────┬───────────────────────────────────────────┘
                    ↓
            ┌───────────────┐
            │ Queue empty?  │
            └───┬───────┬───┘
                │ NO    │ YES
                ↓       ↓
        ┌───────────┐ ┌─────────────┐
        │ Select    │ │ Move to     │
        │ Next Card │ │ Drawing     │
        │           │ │ Connections │
        └─────┬─────┘ └─────────────┘
              ↓
    ┌─────────────────────┐
    │ currentPosition =   │
    │ getGlobalPosition() │
    └─────────┬───────────┘
              ↓
    ┌─────────────────────────┐
    │ overdueCards =          │
    │ queue.filter(           │
    │   due <= currentPos     │
    │ )                       │
    └─────────┬───────────────┘
              ↓
      ┌───────────────┐
      │ Any overdue?  │
      └───┬───────┬───┘
          │ YES   │ NO
          ↓       ↓
  ┌───────────┐ ┌─────────────────┐
  │ Select    │ │ Select earliest │
  │ lowest    │ │ upcoming card   │
  │ duePos    │ └─────────────────┘
  └─────┬─────┘
        ↓
┌───────────────────┐
│ Generate Flashcard│
│ Question          │
└─────────┬─────────┘
          ↓
  ┌───────────────┐
  │ User Answers  │
  └───────┬───────┘
          ↓
  ┌───────────────────────┐
  │ AI Evaluates          │
  │ → comprehension score │
  └───────┬───────────────┘
          ↓
  ┌───────────────────────────┐
  │ Update State:             │
  │ - incrementGlobalPosition │
  │ - updateItemProgress      │
  │ - adjust easeFactor       │
  │ - calculate interval      │
  └───────┬───────────────────┘
          ↓
  ┌───────────────────┐
  │ successCount >= 2?│
  └───┬───────────┬───┘
      │ YES       │ NO
      ↓           ↓
  ┌─────────┐ ┌──────────────┐
  │ Remove  │ │ Keep in queue│
  │ from    │ └──────┬───────┘
  │ queue   │        │
  └────┬────┘        │
       │             │
       └─────┬───────┘
             ↓
     ┌───────────────────────┐
     │ Special Question?     │
     │ (probabilistic check) │
     └───────┬───────────────┘
             ↓
     ┌───────────────────┐
     │ Comprehension ≤ 2?│
     └───┬───────────┬───┘
         │ YES       │ NO
         ↓           ↓
  ┌──────────────┐  │
  │ random < 0.4?│  │
  └───┬──────┬───┘  │
      │ YES  │ NO   │
      ↓      │      │
  ┌─────────────┐  │
  │ ELABORATION │  │
  │ Question    │  │
  └─────────────┘  │
                   ↓
           ┌───────────────────┐
           │ Comprehension = 5?│
           └───┬───────────┬───┘
               │ YES       │ NO
               ↓           ↓
        ┌──────────────────┐ │
        │ strugglingItems  │ │
        │ exist?           │ │
        └───┬──────────┬───┘ │
            │ YES      │ NO  │
            ↓          │     │
      ┌──────────────┐│     │
      │random < 0.3? ││     │
      └───┬──────┬───┘│     │
          │ YES  │ NO │     │
          ↓      │    │     │
      ┌─────────────┐│     │
      │ CONNECTION  ││     │
      │ Question    ││     │
      └─────────────┘│     │
                     │     │
                     └──┬──┘
                        ↓
                ┌───────────────┐
                │ random < 0.5? │
                │ (or 0.2)      │
                └───┬───────┬───┘
                    │ YES   │ NO
                    ↓       ↓
            ┌──────────────┐ ┌────────────┐
            │ HIGH-LEVEL   │ │ No special │
            │ RECALL       │ │ question   │
            └──────────────┘ └────────────┘
```

---

### Special Question Type Selection Tree

```
┌─────────────────────────────────────────────────────────────────┐
│ POST-FLASHCARD: Determine if special question should trigger    │
└───────────────────────────┬─────────────────────────────────────┘
                            ↓
                    ┌───────────────────┐
                    │ Get last          │
                    │ comprehension     │
                    │ score             │
                    └───────┬───────────┘
                            ↓
            ┌───────────────┼───────────────────┐
            ↓               ↓                   ↓
    ┌───────────────┐ ┌──────────────┐ ┌──────────────┐
    │ Score 0-2     │ │ Score 3-4    │ │ Score 5      │
    │ (Struggling)  │ │ (Medium)     │ │ (Perfect)    │
    └───────┬───────┘ └──────┬───────┘ └──────┬───────┘
            │                │                 │
            ↓                ↓                 ↓
┌─────────────────────┐ ┌─────────────┐ ┌────────────────────────┐
│ Generate random     │ │ Generate    │ │ Generate random        │
│ number [0, 1)       │ │ random      │ │ number [0, 1)          │
└─────────┬───────────┘ └──────┬──────┘ └────────┬───────────────┘
          ↓                    ↓                  ↓
  ┌───────────────┐    ┌───────────────┐  ┌──────────────────┐
  │ random < 0.4? │    │ random < 0.2? │  │ Check struggling │
  └───┬───────┬───┘    └───┬───────┬───┘  │ items exist?     │
      │ YES   │ NO         │ YES   │ NO   └───┬──────────┬───┘
      ↓       │            ↓       │          │ YES      │ NO
  ┌─────────────────┐    ┌──────────────┐   ↓          │
  │ ELABORATION     │    │ HIGH-LEVEL   │ ┌──────────────────┐
  │ 40%             │    │ RECALL       │ │ random < 0.3?    │
  │                 │    │ 20%          │ └───┬──────────┬───┘
  │ Generate        │    │              │     │ YES      │ NO
  │ elaboration     │    │ Generate     │     ↓          │
  │ question        │    │ high-level   │ ┌────────────────┐
  │ targeting       │    │ recall       │ │ CONNECTION     │
  │ why/how for     │    │ question     │ │ 30%            │
  │ struggling item │    │              │ │                │
  └─────────────────┘    └──────────────┘ │ Generate       │
          │                      │         │ connection     │
          │                      │         │ question       │
          ↓                      │         │ linking        │
  ┌───────────────┐              │         │ mastered item  │
  │ random < 0.6? │              │         │ to struggling  │
  └───┬───────┬───┘              │         │ item           │
      │ YES   │ NO               │         └────────────────┘
      ↓       │                  │                 │
  ┌──────────────┐               │                 │
  │ HIGH-LEVEL   │               │                 ↓
  │ RECALL       │               │         ┌───────────────┐
  │ 20%          │               │         │ random < 0.5? │
  │              │               │         └───┬───────┬───┘
  │ Generate     │               │             │ YES   │ NO
  │ high-level   │               │             ↓       │
  │ recall       │               │         ┌──────────────┐
  │ question     │               │         │ HIGH-LEVEL   │
  └──────────────┘               │         │ RECALL       │
      │                          │         │ 50%/20%*     │
      │                          │         │              │
      └──────────┬───────────────┘         │ Generate     │
                 │                         │ high-level   │
                 ↓                         │ recall       │
         ┌───────────────┐                │ question     │
         │ NO SPECIAL    │                └──────────────┘
         │ QUESTION      │                        │
         │ 40%/80%/50%   │                        │
         │               │                        │
         │ Continue to   │                        │
         │ next flashcard│◄───────────────────────┘
         └───────────────┘

*50% if struggling items exist, 20% if not
```

---

## Analytics Methods & Their Usage

### CourseManager Analytics API

| Method | Returns | Used By | Purpose |
|--------|---------|---------|---------|
| `getUnmasteredTopics()` | `string[]` | Concept-learning phase | Drive mastery loop |
| `getUnmasteredItems()` | `string[]` | Unknown (analytics?) | Find incomplete flashcards |
| `isItemMastered()` | `boolean` | Memorization phase | Check if item should be queued |
| `isTopicMastered()` | `boolean` | Unknown | Single topic mastery check |
| `getAllTopicsComprehension()` | `Map<string, number>` | High-level phase, Drawing connections | Progress display, phase gating |
| `getStrugglingItems(threshold)` | `Array<{item, avgComp}>` | Connection question generation | Find weakest items for intervention |
| `getWellPerformingItems(threshold)` | `Array<{item, avgComp}>` | Connection question generation | Find strong items for peer teaching |
| `getLastAttemptComprehension()` | `number \| null` | Unknown | Recent performance check |
| `getItemScheduling()` | `ScheduleData \| null` | Memorization phase | Restore session state |
| `getGlobalPosition()` | `number` | Memorization phase | Check current position |

### State Analytics for Question Generation

**High-Level Phase:**
```typescript
const analytics = {
  unmasteredTopics: getAllTopicsComprehension()
    .filter(([_, comp]) => comp < 5)
    .map(([topic]) => topic),

  conversationHistory: session.conversationHistory.slice(-10),

  userLevel: session.existingUnderstanding
};

// AI uses these to generate targeted questions
```

**Concept-Learning Phase:**
```typescript
const analytics = {
  unmasteredTopics: getUnmasteredTopics(concept.name, concept["high-level"]),

  topicsAlreadyAddressed: Array.from(
    session.conceptsProgress.get(concept.name)?.topicProgress.keys() || []
  ),

  conversationHistory: session.conversationHistory.slice(-10)
};

// AI avoids redundant topics, targets gaps
```

**Memorization Phase:**
```typescript
const analytics = {
  strugglingItems: getStrugglingItems(concept.name, 2),

  wellPerformingItems: getWellPerformingItems(concept.name, 4),

  weakTopics: getAllTopicsComprehension(concept.name, concept["high-level"])
    .filter(([_, comp]) => comp < 5),

  lastAttemptComprehension: currentCard.lastComprehension,

  currentItem: currentCard.item,

  easeFactor: currentCard.easeFactor
};

// Used for:
// - Elaboration question generation (currentItem, lastAttempt)
// - Connection question generation (wellPerforming → struggling)
// - High-level recall question generation (weakTopics, strugglingItems)
// - Difficulty adjustment (easeFactor)
```

---

## State Persistence Patterns

### 1. Immediate Persistence

**Every state-modifying method calls `saveSession()`:**
```typescript
async updateItemProgress(session, conceptName, itemName, attempt, scheduling?) {
  // ... mutate session ...
  await this.saveSession(session);  // ← Immediate write
}
```

**Implications:**
- No risk of data loss
- High I/O overhead (every question → database write)
- Enables session interruption/resumption seamlessly

**Optimization Opportunity:**
```typescript
// Batch writes within a learning loop
session.pendingWrites = true;
for (const question of questions) {
  await courseManager.updateItemProgress(...);  // Skip save if pending
}
session.pendingWrites = false;
await courseManager.saveSession(session);  // Single write
```

---

### 2. Map Serialization

**In-Memory vs Persisted:**
```typescript
// In-memory (JavaScript Map)
conceptsProgress: Map<string, ConceptProgress>

// Serialized to JSON
conceptsProgress: [
  { key: "Transformers", value: { conceptName: "Transformers", ... } },
  { key: "Attention", value: { conceptName: "Attention", ... } }
]

// Deserialization
const conceptsMap = new Map(
  sessionData.conceptsProgress.map(item => [item.key, item.value])
);
```

**Why Maps:**
- Fast O(1) lookups by concept name
- Preserves insertion order
- Better semantics than `Record<string, T>`

**Limitation:** MongoDB doesn't have native Map type

---

### 3. Lazy Initialization

**Concepts/Items created on-demand:**
```typescript
if (!session.conceptsProgress.has(conceptName)) {
  session.conceptsProgress.set(conceptName, {
    conceptName,
    itemsProgress: new Map(),
    topicProgress: new Map(),
    specialQuestionsAsked: [],
    globalPositionCounter: 0
  });
}
```

**Benefits:**
- No need to pre-populate all concepts
- Session starts with minimal data
- Concepts only created when first accessed

**Trade-off:** Can't distinguish "not started" from "skipped"

---

### 4. Unbounded Growth

**No limits on:**
- `conversationHistory` array
- `itemProgress.attempts[]` arrays
- `topicProgress.attempts[]` arrays

**Mitigation in learning-ai:**
```typescript
// Phases slice history before passing to AI
const recentHistory = session.conversationHistory.slice(-10);
```

**Recommendation for learn-fast:**
```typescript
// Prune old history during save
if (session.conversationHistory.length > 100) {
  session.conversationHistory = session.conversationHistory.slice(-100);
}

// Or separate attempts to different table
// attempts table (session_id, item_id, attempt_data, timestamp)
```

---

## Recommendations for learn-fast Implementation

### 1. Adapt State Schema for PostgreSQL

**Current (MongoDB/File):**
```typescript
sessions {
  conceptsProgress: [
    {
      conceptName,
      itemsProgress: [{ itemName, attempts: [...], easeFactor, ... }],
      topicProgress: [{ topicName, attempts: [...], comprehension }]
    }
  ]
}
```

**Recommended (PostgreSQL):**
```sql
-- Sessions table
sessions (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES auth.users,
  course_id uuid REFERENCES courses,
  current_phase text,
  current_concept text,
  metadata jsonb,  -- existingUnderstanding, timeAvailable
  created_at timestamptz,
  updated_at timestamptz
)

-- Concept progress table
concept_progress (
  id uuid PRIMARY KEY,
  session_id uuid REFERENCES sessions ON DELETE CASCADE,
  concept_name text,
  global_position_counter integer DEFAULT 0,
  UNIQUE(session_id, concept_name)
)

-- Item progress table (flashcards)
item_progress (
  id uuid PRIMARY KEY,
  concept_progress_id uuid REFERENCES concept_progress ON DELETE CASCADE,
  item_name text,
  success_count integer DEFAULT 0,
  ease_factor decimal DEFAULT 2.5,
  interval integer DEFAULT 0,
  last_review_position integer DEFAULT 0,
  next_due_position integer DEFAULT 0,
  UNIQUE(concept_progress_id, item_name)
)

-- Topic progress table (concept-learning)
topic_progress (
  id uuid PRIMARY KEY,
  concept_progress_id uuid REFERENCES concept_progress ON DELETE CASCADE,
  topic_name text,
  current_comprehension integer DEFAULT 0,
  UNIQUE(concept_progress_id, topic_name)
)

-- Attempts table (separate for both items and topics)
attempts (
  id uuid PRIMARY KEY,
  item_progress_id uuid REFERENCES item_progress ON DELETE CASCADE,
  topic_progress_id uuid REFERENCES topic_progress ON DELETE CASCADE,
  question text,
  user_answer text,
  comprehension integer,
  ai_response text,
  created_at timestamptz,
  CHECK ((item_progress_id IS NULL) != (topic_progress_id IS NULL))
)

-- Special questions table
special_questions (
  id uuid PRIMARY KEY,
  concept_progress_id uuid REFERENCES concept_progress ON DELETE CASCADE,
  question_type text, -- 'elaboration' | 'connection' | 'high-level'
  question text,
  answer text,
  target_item text,
  connected_item text,
  created_at timestamptz
)

-- Conversation history table
conversation_messages (
  id uuid PRIMARY KEY,
  session_id uuid REFERENCES sessions ON DELETE CASCADE,
  role text, -- 'user' | 'assistant'
  content text,
  created_at timestamptz
)
```

**Benefits:**
- Proper foreign keys and cascading deletes
- Queryable attempts (e.g., "show all struggling items across all sessions")
- Efficient indexes for due item queries
- No unbounded document growth
- Row-level security for multi-user

---

### 2. Add Optimized Query Methods

**Current limitation:** Must load entire session to find struggling items

**Recommended API additions:**
```typescript
interface CourseManagerQueries {
  // Spaced repetition queries
  getItemsDueNow(sessionId: string, conceptName?: string): Promise<DueItem[]>;
  getUpcomingReviews(sessionId: string, days: number): Promise<ReviewSchedule>;

  // Analytics queries
  getStrugglingItemsAcrossConcepts(sessionId: string): Promise<StrugglingItem[]>;
  getConceptMasteryProgress(sessionId: string): Promise<ConceptMastery[]>;
  getSessionStatistics(sessionId: string): Promise<Statistics>;

  // Targeted queries
  getWeakTopicsForConcept(sessionId: string, conceptName: string): Promise<string[]>;
  getItemsByDifficulty(sessionId: string, conceptName: string): Promise<ItemsByDifficulty>;
}
```

**Example implementation:**
```typescript
async getItemsDueNow(sessionId: string, conceptName?: string): Promise<DueItem[]> {
  // PostgreSQL version
  const result = await db.query(`
    SELECT
      ip.item_name,
      ip.ease_factor,
      ip.next_due_position,
      cp.global_position_counter AS current_position
    FROM item_progress ip
    JOIN concept_progress cp ON ip.concept_progress_id = cp.id
    WHERE cp.session_id = $1
      AND ip.next_due_position <= cp.global_position_counter
      AND ip.success_count < 2
      ${conceptName ? 'AND cp.concept_name = $2' : ''}
    ORDER BY ip.next_due_position ASC
  `, conceptName ? [sessionId, conceptName] : [sessionId]);

  return result.rows;
}
```

---

### 3. Implement Conversation History Pruning

**Add to `saveSession()`:**
```typescript
async saveSession(session: LearningSession): Promise<void> {
  // Prune conversation history to last 100 messages
  const MAX_HISTORY = 100;
  if (session.conversationHistory.length > MAX_HISTORY) {
    // Keep most recent messages
    session.conversationHistory = session.conversationHistory.slice(-MAX_HISTORY);
  }

  // Proceed with save...
}
```

**Or in PostgreSQL, auto-delete old messages:**
```sql
-- Delete conversation messages older than 30 days
DELETE FROM conversation_messages
WHERE session_id = $1
  AND created_at < NOW() - INTERVAL '30 days';
```

---

### 4. Add Time-Based Scheduling Option

**Current:** Position-based only (interval = number of cards)

**Recommended:** Hybrid approach
```typescript
interface ItemSchedule {
  // Position-based (current)
  nextDuePosition: number;
  interval: number;

  // Time-based (new)
  nextDueDate: Date;
  timeInterval: number; // days

  // Hybrid strategy
  schedulingMode: 'position' | 'time' | 'hybrid';
}

function isItemDue(schedule: ItemSchedule, currentPosition: number): boolean {
  if (schedule.schedulingMode === 'position') {
    return schedule.nextDuePosition <= currentPosition;
  } else if (schedule.schedulingMode === 'time') {
    return schedule.nextDueDate <= new Date();
  } else {
    // Hybrid: due if EITHER condition met
    return schedule.nextDuePosition <= currentPosition
        || schedule.nextDueDate <= new Date();
  }
}
```

**Use case:**
- Position-based during active learning session
- Time-based for "come back tomorrow" long-term retention

---

### 5. Extract Spaced Repetition Service

**Current:** Algorithm scattered across memorization phase and courseManager

**Recommended:**
```typescript
class SpacedRepetitionService {
  calculateEaseFactor(
    currentEase: number,
    comprehension: number
  ): number {
    // SM-2 algorithm implementation
  }

  calculateInterval(
    ease: number,
    comprehension: number
  ): number {
    // Interval calculation based on ease and performance
  }

  selectNextCard(
    queue: FlashcardSchedule[],
    currentPosition: number
  ): FlashcardSchedule {
    // Card selection logic
  }

  updateSchedule(
    currentSchedule: FlashcardSchedule,
    comprehension: number,
    currentPosition: number
  ): FlashcardSchedule {
    // Complete scheduling update
  }
}
```

**Benefits:**
- Centralized algorithm (easier to modify/test)
- Can A/B test different SR algorithms
- Reusable across different learning modes

---

### 6. Add Batch State Updates

**Current:** Each question triggers database write

**Recommended:**
```typescript
class BatchedCourseManager {
  private pendingUpdates: Map<string, LearningSession> = new Map();
  private flushInterval: NodeJS.Timeout;

  constructor() {
    // Auto-flush every 30 seconds
    this.flushInterval = setInterval(() => this.flush(), 30000);
  }

  async updateItemProgress(...args): Promise<void> {
    // Update in-memory session
    // Add to pendingUpdates map
    // Don't save immediately
  }

  async flush(): Promise<void> {
    // Write all pending sessions to database
    for (const [sessionId, session] of this.pendingUpdates) {
      await this.saveSession(session);
    }
    this.pendingUpdates.clear();
  }

  async forceFlush(sessionId: string): Promise<void> {
    // Explicit flush for important milestones
    const session = this.pendingUpdates.get(sessionId);
    if (session) {
      await this.saveSession(session);
      this.pendingUpdates.delete(sessionId);
    }
  }
}
```

**Use explicit flush after:**
- Phase transitions
- User requests to end session
- Before generating recommendations

---

## Summary

### Core Integration Flow

```
STATE DRIVES QUESTIONS
  ↓
CourseManager analytics identify gaps
  ↓
Question generation targets those gaps
  ↓
AI evaluates user response
  ↓
Evaluation updates CourseManager state
  ↓
Updated state influences next question
  ↓
Repeat (feedback loop)
```

### Key Principles

1. **State-First Architecture:** Always query state before generating questions
2. **High-Water Mark Comprehension:** Never penalize learners for weak answers
3. **Position-Based Scheduling:** Deterministic, session-resumable spaced repetition
4. **Probabilistic Interventions:** Special questions trigger based on performance patterns
5. **Immediate Persistence:** Every state change is saved (prevents data loss)
6. **Parallel Processing:** Evaluation and response generation happen simultaneously
7. **Conversation Context:** Recent history informs question generation

### State → Questions Mappings

| Phase | State Query | Question Type |
|-------|-------------|---------------|
| High-Level | `getAllTopicsComprehension()` → filter < 5 | High-level background questions |
| Concept-Learning | `getUnmasteredTopics()` | Concept deep-dive questions |
| Memorization | `getItemScheduling()` + `getGlobalPosition()` | Flashcard questions |
| Memorization (intervention) | `getStrugglingItems()` | Elaboration questions |
| Memorization (intervention) | `getWellPerformingItems()` + `getStrugglingItems()` | Connection questions |
| Memorization (intervention) | `getAllTopicsComprehension()` + `getStrugglingItems()` | High-level recall questions |
| Drawing Connections | All concepts mastered | Synthesis scenarios |

### Questions → State Updates

| Evaluation Result | State Update Method | Effect on Future Questions |
|-------------------|---------------------|---------------------------|
| Topic comprehension score | `updateConceptTopicProgress()` | Topic marked as mastered (5/5), removed from unmastered list |
| Flashcard comprehension | `updateItemProgress()` + scheduling | Ease factor adjusted, interval calculated, due position set |
| Global position increment | `incrementGlobalPosition()` | Advances "time", makes more cards overdue |
| Success count = 2 | Item removed from queue | Item won't appear in future flashcards |
| Special question asked | `addSpecialQuestion()` | Tracked for analytics, doesn't affect scoring |

---

**End of Synthesis Report**
