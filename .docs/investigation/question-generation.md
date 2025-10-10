# Question Generation & Prompt System Investigation

**Date:** 2025-10-09
**Source:** `/Users/silasrhyneer/Code/learning-ai/src/services/ai/`
**Status:** Research Complete

---

## Executive Summary

The learning-ai system uses a sophisticated multi-phase question generation approach with **7 distinct question types** distributed across 4 learning phases. Questions are dynamically generated based on learner performance, using spaced repetition algorithms and probabilistic special question insertion during memorization.

---

## Question Types & Purposes

### 1. High-Level Questions
**Phase:** Course Overview (high-level)
**Purpose:** Build foundational understanding of course topics before diving into specifics
**File:** `/src/services/ai/prompts/highLevel.ts`

**Key Characteristics:**
- Exploratory, not testing ("How do you think about X?" not "What is X?")
- Adapts to user level (beginner/intermediate/advanced)
- Builds progressively on conversation history
- Always includes response length guidance

**Prompt Strategy:**
```typescript
// System prompt adapts based on existingUnderstanding
- Beginner: "Define concepts with relatable examples, build vocabulary gradually"
- Intermediate: "Focus on connections and applications, introduce nuanced perspectives"
- Advanced: "Explore advanced context, current debates, connect to broader fields"
```

**Scoring:** Uses tool-calling to update comprehension 0-5 for multiple topics simultaneously

---

### 2. Concept Questions
**Phase:** Concept Learning
**Purpose:** Deep dive into specific concept topics with focused teaching
**File:** `/src/services/ai/prompts/conceptLearning.ts`

**Key Characteristics:**
- Focused on specific high-level topics within a concept
- Thought-provoking scenarios and concrete examples
- Prioritizes critical thinking over memorization
- Tracks unmastered topics and targets them

**Prompt Strategy:**
```typescript
// Adapts teaching approach by level
- Beginner: "Start basic, build gradually"
- Intermediate: "Build on existing knowledge"
- Advanced: "Challenge with advanced scenarios"
```

**Special Handling:**
- For "I don't know" responses: Finds EXACT question from history and answers it directly
- Uses conversation history (last 10 messages) for context
- Tracks which topics have been addressed to avoid redundancy

---

### 3. Flashcard Questions
**Phase:** Memorization (primary)
**Purpose:** Spaced repetition practice for memorizing structured information
**File:** `/src/services/ai/prompts/memorization/flashcard.ts`

**Key Characteristics:**
- Field-based evaluation (e.g., "Term", "Definition", "Example")
- Uses ease factor (1.3-4.0) for spaced repetition scheduling
- Requires 2 successful answers (score ≥4) to master an item
- Tracks previous attempts to avoid repetitive feedback

**Scoring Scale:**
- **5 (Excellent):** Perfect understanding → ✓ Perfect understanding!
- **4 (Good):** Correct with minor gaps → ✓ Good grasp! [add missing detail]
- **2-3 (Partial):** Getting there → Complete understanding with all fields explained
- **0-1 (Minimal):** Step-by-step teaching with memory aids and real-world applications

**Difficulty Algorithm:**
```typescript
// Ease factor adjustment based on comprehension
- Score ≤1: ease *= 0.8  (harder, review sooner)
- Score ≤3: ease *= 0.85
- Score 5: ease *= 1.15  (easier, review later)

// Interval calculation (positions until next review)
- Score ≤1: 1 position (immediate review)
- Score ≤3: max(2, floor(ease * 0.8))
- Score 4: ceil(ease * 3)
- Score 5: ceil(ease * 5)
```

---

### 4. Elaboration Questions (Special)
**Phase:** Memorization (inserted)
**Purpose:** Deepen understanding of struggling items by exploring "why" and "how"
**File:** `/src/services/ai/prompts/memorization/elaboration.ts`

**Insertion Logic:**
```typescript
// Triggered after flashcard with low comprehension
if (comprehension <= 2) {
  if (random < 0.4) return "elaboration";  // 40% chance
}
```

**Question Types:**
1. **Causal:** "Why does X lead to Y?"
2. **Mechanistic:** "How does X work fundamentally?"
3. **Comparative:** "Why is X different from Y?"
4. **Predictive:** "What if X changed?"
5. **Integrative:** "How does X connect to Y?"

**Prompt Strategy:**
- Focus on ONE aspect revealing deeper understanding
- Answerable through reasoning, not memorization
- Maximum 1-2 sentences
- If user answer is provided: Target the specific gap revealed

**Response Framework:**
- **If uncertain:** Direct answer → Why it works → Example → Mental model → Key insight
- **If partial:** Acknowledge correct parts → Missing piece → Deeper insight
- **If correct:** Praise → Advanced insight → Related phenomena

---

### 5. Connection Questions (Special)
**Phase:** Memorization (inserted)
**Purpose:** Use mastered items to clarify struggling items via analogical reasoning
**File:** `/src/services/ai/prompts/memorization/connectionQuestion.ts`

**Insertion Logic:**
```typescript
// Triggered after flashcard with perfect score
if (comprehension === 5) {
  const strugglingItems = getStrugglingItems();
  if (strugglingItems.length > 0 && random < 0.3) {
    return "connection";  // 30% chance
  }
}
```

**Question Templates:**
1. **Structural:** "What mechanism in [mastered] works similarly to [struggling]?"
2. **Contrast:** "How does [struggling] achieve [outcome] differently than [mastered]?"
3. **Causal:** "How does [principle] in [mastered] explain [struggling]'s behavior?"
4. **Functional:** "What equivalent role does [struggling] play compared to [mastered]?"
5. **Extension:** "How does [struggling] extend the principle from [mastered]?"

**Cognitive Strategy:**
- Activates existing mental models from mastered content
- Creates knowledge bridges through explicit connections
- Uses concrete details and specific properties

---

### 6. High-Level Recall Questions (Special)
**Phase:** Memorization (inserted)
**Purpose:** Synthesize understanding across memorized items and concept topics
**File:** `/src/services/ai/prompts/memorization/conceptAwareHighLevel.ts`

**Insertion Logic:**
```typescript
// Triggered periodically during memorization
if (comprehension <= 2) {
  if (random < 0.6) return "high-level";  // 20% chance (after 40% elaboration)
} else if (comprehension === 5) {
  if (random < 0.5) return "high-level";  // 50% chance (if no connection)
} else {
  if (random < 0.2) return "high-level";  // 20% chance for medium scores
}
```

**Context-Aware Generation:**
- Targets weak topics from concept learning phase (comprehension < 5)
- Uses struggling flashcard items as examples
- Connects memorization to conceptual understanding

**Question Templates by Level:**
```typescript
// Beginner
- "How does [struggling item] relate to [weak topic]?"
- "What connects [item A] and [item B]?"
- "Which items best demonstrate [principle]?"

// Intermediate
- "How does [topic] explain [struggling items]' behavior?"
- "What pattern connects [items] to [topic]?"
- "Why might beginners confuse [item A] with [item B]?"

// Advanced
- "What non-obvious relationship exists between [items] and [topic]?"
- "How do edge cases in [topic] explain [struggling items]?"
- "Design a scenario where [items] behave counterintuitively."
```

---

### 7. Connection Synthesis Questions
**Phase:** Drawing Connections (final phase)
**Purpose:** Tie all concepts together with scenario-based synthesis
**File:** `/src/services/ai/prompts/connection.ts`

**Key Characteristics:**
- Real-world scenarios with multiple constraints
- Requires synthesizing 2-3 concepts
- Multiple valid approaches expected
- Moves beyond textbook knowledge

**Prompt Structure:**
```
1. Concrete scenario (2-3 sentences)
2. Specific challenge
3. Constrained analysis question
```

**Example:**
> "You're evaluating two wines for a restaurant. Wine A: high acidity, moderate tannins. Wine B: low acidity, bold tannins. Seafood-focused menu needs versatility. Which wine and why? Consider pairing, preferences, aging."

**Complexity by Level:**
- **Beginner:** Relatable situations, clear context, basic trade-offs, guided thinking
- **Intermediate:** Realistic problems, multiple constraints, prioritization required
- **Advanced:** Professional scenarios, competing factors, strategic thinking, edge cases, innovation required

---

## Generation Flow Diagrams

### High-Level Phase Flow
```
START
  ↓
Generate High-Level Question (with intro if first)
  ↓
User Answers (/skip allowed)
  ↓
[Parallel Processing]
  ├─→ Generate Response (with follow-up question)
  └─→ Score Comprehension (tool-calling for multiple topics)
  ↓
Update Topic Progress (never decrease scores)
  ↓
Display Improved Topics with Progress Bars
  ↓
Check: All Topics Mastered (≥5/5)?
  ├─ YES → End Phase
  └─ NO → Continue (response contains next question)
```

### Concept Learning Phase Flow
```
START
  ↓
For Each Concept:
  ↓
  Generate Concept Question (with intro if first)
  ↓
  User Answers (/skip allowed)
  ↓
  [Parallel Processing]
    ├─→ Generate Response (with follow-up)
    └─→ Score Comprehension (multiple topics)
  ↓
  Update Topic Progress
  ↓
  Display Improvements
  ↓
  Check: All High-Level Topics Mastered?
    ├─ YES → Move to Memorization
    └─ NO → Continue
```

### Memorization Phase Flow with Special Questions
```
START
  ↓
Initialize Schedule Queue (items needing mastery)
  ↓
┌─────────────────────────────────┐
│ MAIN LOOP                       │
│                                 │
│ Select Next Card (by due position)
│   ↓                             │
│ Ask Flashcard Question          │
│   ↓                             │
│ User Answers                    │
│   ↓                             │
│ Evaluate (score 0-5)            │
│   ↓                             │
│ Update Ease Factor & Interval   │
│   ↓                             │
│ Update Success Count            │
│   ├─ Score ≥4: success++        │
│   └─ Score <4: success=0        │
│   ↓                             │
│ Check: Success Count ≥2?        │
│   ├─ YES: Remove from queue     │
│   └─ NO: Keep in queue          │
│   ↓                             │
│ Increment Global Position       │
│   ↓                             │
│ SPECIAL QUESTION LOGIC          │
│   ↓                             │
│   determineSpecialQuestion()    │
│   ├─ Low (≤2): 40% elaboration  │
│   │             20% high-level  │
│   ├─ Perfect (5): 30% connection│
│   │               50% high-level│
│   └─ Medium: 20% high-level     │
│   ↓                             │
│   IF special question triggered:│
│     ├─ Elaboration: Explore why │
│     ├─ Connection: Link to struggling item
│     └─ High-Level: Synthesize concepts
│   ↓                             │
│ Check: Queue Empty?             │
│   ├─ YES → END                  │
│   └─ NO → Loop                  │
└─────────────────────────────────┘
```

### Special Question Decision Tree
```
After Flashcard Evaluation (comprehension score)
  ↓
Random Number Generated (0-1)
  ↓
┌─────────────────────────────────────────────┐
│ IF comprehension ≤ 2 (STRUGGLING)           │
│   ├─ random < 0.4 → ELABORATION (40%)       │
│   └─ random < 0.6 → HIGH-LEVEL (20%)        │
├─────────────────────────────────────────────┤
│ IF comprehension = 5 (PERFECT)              │
│   ├─ Has struggling items?                  │
│   │   ├─ YES: random < 0.3 → CONNECTION (30%)│
│   │   └─ NO: skip connection check          │
│   └─ random < 0.5 → HIGH-LEVEL (50% or 20%)│
├─────────────────────────────────────────────┤
│ IF comprehension = 3-4 (MEDIUM)             │
│   └─ random < 0.2 → HIGH-LEVEL (20%)        │
└─────────────────────────────────────────────┘
  ↓
ELSE: No special question, continue to next card
```

---

## Key Parameters & Configurations

### Models Used
```typescript
models = {
  fast: "gpt-4.1-mini",      // Used for: evaluations, scoring, flashcards
  standard: "gpt-4.1",       // Used for: question generation, responses
  reasoningMini: "gpt-5-mini",
  reasoningHigh: "gpt-5"
}
```

### Spaced Repetition Parameters
```typescript
MIN_EASE = 1.3
MAX_EASE = 4.0
INITIAL_EASE = 2.5
SUCCESS_THRESHOLD = 4  // Score needed for success
MASTERY_REQUIRED = 2   // Successful answers to master
```

### Comprehension Scoring Scale
```
0-2: No or incorrect understanding
3: Basic understanding demonstrated
4: Good understanding with minor gaps
5: Full mastery demonstrated
```

### Conversation History Limits
- **Question Generation:** Last 10 messages
- **Evaluation:** Last 10 messages
- **Comprehension Scoring:** Last 6 messages

### Phase Limits
- **High-Level Phase:** 15 questions max (safety limit)
- **Drawing Connections:** 10 questions max

---

## Prompt Template Patterns

### 1. Response Length Guidance (Universal)
All question prompts include explicit length expectations:
- `"In a few words..."` → Quick definitions/naming
- `"In 2-3 sentences..."` → Brief explanations
- `"In a short paragraph..."` → Detailed responses
- `"Take your time to explain..."` → Complex topics

### 2. Handling "I Don't Know" Responses
Special instruction in all evaluation prompts:
```
For "I don't know" responses:
1. Find the EXACT question from conversation history
2. Answer THAT SPECIFIC question thoroughly
3. Don't provide generic background
4. Ask a follow-up exploring a different aspect
```

### 3. Adaptive Teaching by User Level
All prompts branch on `existingUnderstanding`:
- `"None - Complete beginner"`
- `"Some - I know the basics"`
- `"Expert - I want to deepen my knowledge"`

### 4. Response Format Template
```
✓ Acknowledge their response (specific feedback)
+ Teach any gaps or add depth
+ Connect to real-world applications
+ Ask follow-up question with length guidance
```

### 5. Avoiding Negative Language
From guidelines: "Never use negative language. Always teach immediately and progress forward."

---

## Question Difficulty Management

### 1. Flashcard Difficulty (Ease Factor)
- **Dynamic adjustment** based on comprehension scores
- **Visual indicators** in CLI:
  - `Ease < 2.0` → RED "Difficult"
  - `Ease 2.0-3.0` → YELLOW "Medium"
  - `Ease > 3.0` → GREEN "Easy"
- **Scheduling impact:** Lower ease = more frequent reviews

### 2. Progressive Difficulty in Phases
- **High-Level:** Foundational → Introduction of complexity
- **Concept Learning:** Specific aspects → Interconnections
- **Memorization:** Facts → Application through special questions
- **Drawing Connections:** Synthesis across all concepts

### 3. Adaptive Question Targeting
- **Tracks unmastered topics** and prioritizes them
- **Uses struggling items** as examples in high-level recall
- **Leverages mastered content** to explain struggling content
- **Never re-tests demonstrated knowledge** (progression over repetition)

### 4. User-Driven Difficulty Control
- **Skip command:** `/skip` marks topic as mastered
- **Continue prompts:** Every 3 questions, user can opt out
- **Existing understanding:** Initial user level affects all prompts

---

## Special Question Insertion Logic

### Purpose
Special questions interrupt flashcard drilling to:
1. **Elaboration:** Build conceptual understanding when struggling
2. **Connection:** Transfer knowledge from strong to weak areas
3. **High-Level Recall:** Synthesize memorization with concept learning

### Insertion Rates Summary
| Comprehension Score | Elaboration | Connection | High-Level | No Special |
|---------------------|-------------|------------|------------|------------|
| 0-2 (Struggling)    | 40%         | 0%         | 20%        | 40%        |
| 3-4 (Medium)        | 0%          | 0%         | 20%        | 80%        |
| 5 (Perfect)*        | 0%          | 30%        | 20%        | 50%        |

*Connection only triggers if struggling items exist, otherwise 50% high-level, 50% nothing

### Design Rationale
1. **Struggling users** need conceptual help (elaboration) or broader context (high-level)
2. **Perfect scores** indicate readiness to help others (connection) or synthesize (high-level)
3. **Medium scores** get occasional synthesis (high-level) but mostly continue drilling
4. **Prevents disruption:** Even struggling users get uninterrupted flashcards 40% of the time

### Tracking Weak Areas
```typescript
// From concept learning phase
weakTopics = topicsWithComprehension < 5

// From memorization phase
strugglingItems = itemsWithAverageComprehension < 4
```

High-level recall questions use this data to target specific gaps.

---

## Summary of Generation Service Methods

### Core Question Generators
| Method | Purpose | Model | Returns |
|--------|---------|-------|---------|
| `generateHighLevelQuestion()` | Course overview questions | standard | `string` |
| `generateConceptQuestion()` | Focused concept teaching | standard | `string` |
| `generateConnectionQuestion()` | Synthesis scenarios | standard | `string` |
| `generateElaborationQuestion()` | Why/how exploration | standard | `string` |
| `generateConnectionToStruggling()` | Mastered→struggling bridge | standard | `string` |
| `generateHighLevelRecall()` | Concept-aware synthesis | standard | `string` |

### Core Evaluation Methods
| Method | Purpose | Model | Returns |
|--------|---------|-------|---------|
| `evaluateFlashcardAnswer()` | Score flashcard recall | fast | `{comprehension, response}` |
| `evaluateConceptAnswer()` | Score concept understanding | fast | `{comprehension, response, targetTopic}` |
| `evaluateElaborationAnswer()` | Teaching response | fast | `string` |
| `evaluateConnectionQuestionAnswer()` | Connection feedback | fast | `string` |
| `evaluateHighLevelAnswer()` | Synthesis feedback | fast | `string` |
| `scoreComprehension()` | Multi-topic scoring | fast | `Array<{topic, comprehension}>` |

---

## Architectural Insights

### 1. Separation of Concerns
- **Generation Service:** Creates questions (uses standard model)
- **Evaluation Service:** Scores and responds (uses fast model)
- **Phase Logic:** Orchestrates flow and special question insertion

### 2. Context Management
- **Conversation history:** Maintained in session, passed to all prompts
- **Last N messages:** Different limits for different operations (6-10)
- **Topic progress:** Tracked per concept, never decreases

### 3. Probabilistic vs. Deterministic
- **Deterministic:** Card selection (due position), mastery criteria (2 successes)
- **Probabilistic:** Special question insertion, ease factor adjustments

### 4. Parallel Processing
Both high-level and concept learning phases use parallel processing:
```typescript
const [response, comprehensionUpdates] = await Promise.all([
  generateResponse(),
  scoreComprehension()
]);
```
This optimizes latency by evaluating and responding simultaneously.

### 5. Progressive Disclosure
- First questions include 3-paragraph introductions
- Subsequent questions build on established context
- Special questions provide breaks and synthesis opportunities

---

## Recommendations for Implementation

### 1. Direct Adaptations
These patterns can be used as-is in learn-fast:
- Response length guidance in all questions
- "I don't know" handling strategy
- Adaptive teaching by user level
- Progress tracking that never decreases
- Skip command functionality

### 2. Simplifications for Web
- **Reduce conversation history:** Web apps can use 5 messages instead of 10
- **Simplify scheduling:** Use simpler intervals (1, 3, 7 positions) instead of dynamic ease
- **Batch special questions:** Instead of probabilistic insertion, trigger after every N flashcards
- **Pre-generate options:** For faster response times, generate multiple questions in advance

### 3. Enhancements to Consider
- **Difficulty calibration:** User feedback on question difficulty
- **Question variety tracking:** Ensure distribution of question types
- **Adaptive timing:** Insert special questions based on time spent, not just comprehension
- **Confidence scoring:** Ask users how confident they are (separate from correctness)

### 4. Model Selection Strategy
Following learning-ai's pattern:
- **Fast model (gpt-4.1-mini):** All evaluations, scoring, comprehension updates
- **Standard model (gpt-4.1):** Question generation, teaching responses
- This balances cost and quality effectively

---

## Conclusion

The learning-ai question generation system is remarkably sophisticated, using:
1. **7 distinct question types** tailored to specific learning objectives
2. **Probabilistic special question insertion** during memorization to build understanding
3. **Spaced repetition algorithms** with dynamic ease factors
4. **Context-aware prompts** that adapt to user level and performance
5. **Parallel processing** for improved latency
6. **Progressive tracking** that never penalizes learners

The key innovation is the **interruption strategy** during memorization: instead of pure drilling, the system intelligently inserts elaboration, connection, and synthesis questions based on performance patterns. This prevents rote memorization and ensures conceptual understanding.

For learn-fast implementation, the most valuable patterns are:
- The prompt templates with response length guidance
- The special question insertion logic (though simplified)
- The adaptive teaching approach by user level
- The "I don't know" handling strategy
- The parallel evaluation architecture

---

**End of Investigation Report**
