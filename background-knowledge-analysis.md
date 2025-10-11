# Background Knowledge Phase Question Selection Analysis

## Overview

This analysis examines how questions are selected in the background-knowledge phase, focusing on the current user progress where they're working on "encoding" with currentComprehension: 0.3 and one attempt.

## Current User State

From the database query, the user is working on the "Learning and Memory" course:
- **Current Phase**: `background-knowledge`
- **Target Term**: `encoding` (vocabulary type)
- **Current Comprehension**: 0.3 (30%)
- **Attempts**: 1 attempt with comprehension score of 0.5
- **Session Memory**: Contains conversation history for this term

## Background Knowledge Structure

### Course Background Knowledge Items
The "Learning and Memory" course has these background knowledge items:
```json
[
  {"term": "neuron", "type": "vocabulary"},
  {"term": "encoding", "type": "vocabulary"},
  {"term": "cognition", "type": "vocabulary"},
  {"term": "synaptic plasticity", "type": "concept"},
  {"term": "attention", "type": "concept"}
]
```

### Progress Tracking Structure
```typescript
interface BackgroundKnowledgeProgress {
  term: string;
  type: 'vocabulary' | 'concept';
  currentComprehension: number; // 0-1 score using exponential moving average
  attempts: BackgroundKnowledgeAttempt[];
}
```

## Question Selection Logic

### 1. Entry Point (`question-selector.ts`)

In the `selectNextQuestion()` function, background-knowledge phase routes to:
```typescript
case 'background-knowledge':
  return generateBackgroundKnowledgeQuestion(course, progress, depth, existingUnderstanding, timeAvailable, recentContext);
```

### 2. Background Knowledge Question Generation

The `generateBackgroundKnowledgeQuestion()` function follows this logic:

#### Step 1: Get Unmastered Items
```typescript
// Uses getUnmasteredBackgroundKnowledge() with 0.8 threshold
let unmasteredItems = getUnmasteredBackgroundKnowledge(backgroundKnowledgeProgress);
```

The `getUnmasteredBackgroundKnowledge()` function:
- Filters items with `currentComprehension < 0.8` (mastery threshold)
- Sorts by comprehension (lowest first)
- Returns array of `{term, type}` objects

#### Step 2: Item Selection Strategy
```typescript
// Select random item from worst 3
const itemsToFocus = unmasteredItems.slice(0, 3);
const targetItem = itemsToFocus[Math.floor(Math.random() * itemsToFocus.length)];
```

**Key Insight**: The system prioritizes struggling items by:
1. Taking the 3 items with lowest comprehension
2. Randomly selecting from those 3 to avoid predictability

#### Step 3: Conversation History Extraction
```typescript
const termHistory = sessionMemory
  .filter(msg =>
    msg.targetBackgroundTerm === targetItem.term &&
    msg.messageType !== 'feedback'
  )
  .slice(-6); // Last 6 messages only
```

This provides context-aware question generation based on previous interactions with the specific term.

## Current User Analysis: "Encoding"

### Why "Encoding" is Being Selected

1. **Comprehension Score**: 0.3 (below 0.8 mastery threshold)
2. **Item Ranking**: Likely among the lowest comprehension scores
3. **Random Selection**: Chosen from top 3 struggling items

### Comprehension Calculation

The `currentComprehension` uses exponential moving average in `progress-tracker.ts`:
```typescript
// α = 0.6 (new score has 60% weight, previous has 40%)
const alpha = 0.6;
bgProgress.currentComprehension =
  alpha * comprehension + (1 - alpha) * bgProgress.currentComprehension;
```

**Current State Calculation**:
- Previous: 0 (initial)
- New score: 0.5 (from first attempt)
- Result: `0.6 * 0.5 + 0.4 * 0 = 0.3`

This explains the currentComprehension of 0.3.

## Question Generation Process

### 1. AI Prompt Construction

Uses `backgroundKnowledgePrompts.questionSystem()` with:
- **Target term**: "encoding"
- **Type**: "vocabulary"
- **Course context**: "Learning and Memory"
- **User level**: From preferences
- **Conversation history**: Term-specific history

### 2. Question Adaptation

The prompt adapts based on conversation history:
```typescript
const messages = [
  { role: 'system', content: systemPrompt },
  ...termHistory.map(msg => ({ role: msg.role, content: msg.content })),
  {
    role: 'user',
    content: termHistory.length > 0
      ? `Ask me another question to assess my understanding of "${targetItem.term}".`
      : `Ask me a question to assess my understanding of "${targetItem.term}".`
  }
];
```

### 3. Follow-Up Question Logic

After receiving an answer, the system uses `followUpQuestionPrompts.backgroundKnowledge()` which adapts based on comprehension score:

**For score 0.3 (current user state)**:
- **Range**: 0.0-0.3 → "Start with basics, define clearly with simple examples"
- **Approach**: Build foundational understanding before advancing

## Session Memory Integration

### Message Structure
```typescript
{
  role: "assistant" | "user",
  content: string,
  targetBackgroundTerm: string,  // "encoding"
  backgroundType: "vocabulary",
  messageType: "question" | "answer" | "feedback"
}
```

### Current Session State
Based on the query results, the session contains:
1. Assistant question about encoding
2. User answer: "Cognition."
3. Assistant feedback with comprehension score 0.5
4. Next assistant question about encoding importance

## Decision Logic Summary

### What Determines Next Question Selection:

1. **Phase Check**: Must be in `background-knowledge` phase
2. **Mastery Filter**: Only items with comprehension < 0.8 are considered
3. **Priority Ranking**: Items sorted by lowest comprehension first
4. **Focus Strategy**: Select randomly from worst 3 items
5. **Term History**: Use conversation history for that specific term
6. **Adaptive Questioning**: Question difficulty adapted to comprehension level

### For Current User ("encoding", comprehension 0.3):

1. "encoding" is among unmastered items (0.3 < 0.8)
2. Likely in top 3 struggling items
3. System will continue with "encoding" until comprehension ≥ 0.8
4. Questions adapted for 0.0-0.3 comprehension range (basic/foundational)
5. Follow-up questions build on previous conversation history

## Origin of "encoding" Term

The "encoding" term comes from the course generation AI when creating the `CourseJSON` structure. During course creation:

1. **AI Analysis**: Course generator analyzes learning material
2. **Background Knowledge Extraction**: AI identifies essential vocabulary and concepts
3. **Structure Creation**: Terms added to `course.backgroundKnowledge` array
4. **Type Classification**: AI determines whether each item is "vocabulary" or "concept"

For "Learning and Memory" course, AI determined these terms were prerequisites:
- Core vocabulary: neuron, encoding, cognition
- Foundational concepts: synaptic plasticity, attention

## Key Thresholds & Constants

- **Mastery Threshold**: 0.8 (80% comprehension)
- **Exponential Moving Average**: α = 0.6 (60% weight to new scores)
- **Focus Window**: Top 3 struggling items
- **History Limit**: Last 6 messages per term
- **Session Memory**: Last 20 messages total

This analysis shows how the system balances adaptive difficulty, personalized focus, and systematic coverage of prerequisite knowledge before advancing to main course concepts.