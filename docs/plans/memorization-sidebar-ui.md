# Plan: Memorization Phase Sidebar UI

## Summary

**Goal:** Display flashcard progress organized by concept with memorization items during the memorization phase, replacing the current topic-based display.

**Type:** Enhancement

**Problem:** The sidebar currently shows topic progress during all phases including memorization. In the memorization phase, the user needs to see their flashcard progress (memorization items) instead of topics, with a list of all items they need to memorize for the current concept.

---

## Reasoning

**Why this approach:**
- Memorization phase has fundamentally different data structure from concept-learning (`itemsProgress` with SM-2 scheduling vs `topicProgress` with comprehension tracking)
- Existing sidebar already handles phase-specific display logic (lines 332-417 for background-knowledge, lines 444-599 for concept/memorization/connections)
- Current concept display section (lines 444-599) is shared between concept-learning, memorization, and drawing-connections phases but only shows topics
- Need to branch UI at line 444 to render different content based on phase

**How SM-2 scheduling works (context for "due" items):**
- `globalPositionCounter`: Increments after each answer - like a turn counter (src/lib/learning/sm2-scheduler.ts:178)
- `nextDuePosition`: Calculated per item based on performance - when the item should be reviewed next (sm2-scheduler.ts:35)
- Better performance = longer intervals between reviews (sm2-scheduler.ts:81-91)
- **Note**: Due dates are implementation details - not shown to user in sidebar

**Why phase-specific display makes sense:**
- Background-knowledge phase shows terms with comprehension bars (lines 332-417)
- Concept-learning phase needs high-level topics (current implementation lines 540-595)
- Memorization phase needs flashcard items with due counts
- Drawing-connections phase can continue showing topics

**Data is already available:**
- `ConceptProgressTracking.itemsProgress` contains all flashcard data (src/types/course.ts:265)
- `ItemProgress` includes: `attempts` (with comprehension scores), `successCount` for mastery tracking (src/types/course.ts:223-231)
- Can calculate average comprehension from `attempts` array
- Mastery status: `successCount >= 2` (src/lib/learning/question-selector.ts:716)

**Alternatives considered:**
- Unified display showing both topics and items: Rejected - too cluttered and confusing, each phase has distinct learning goals
- Accordion to toggle between topics/items: Rejected - adds unnecessary complexity, user should see what's relevant to current phase

---

## Impact Analysis

### Main Affected Files

**Files requiring changes:** 1 file total

**Frontend (1 file):**
- `src/components/learning/progress-sidebar.tsx:444-599` - Branch rendering based on phase:
  - Lines 444-599: Current concept section renders for 3 phases
  - Split into separate sections:
    - concept-learning: Keep current topics display (lines 540-595)
    - memorization: New flashcard items display
    - drawing-connections: Keep current topics display (lines 540-595)

### Key Integration Points

1. **Concept progress data** (`progress-sidebar.tsx:280`) - Already loads `conceptProgress` with all data
2. **Phase detection** (`progress-sidebar.tsx:84`) - `currentPhase` already available
3. **Item data structure** (`src/types/course.ts:223-231`) - `ItemProgress` with SM-2 fields
4. **Memorize schema** (`src/types/course.ts:4-8`) - Each concept has `memorize: { fields, items }` in course definition

---

## Current System

### Relevant Files

**Frontend:**
- `src/components/learning/progress-sidebar.tsx` - Main sidebar component
  - Lines 84: `currentPhase` detection
  - Lines 216-273: `conceptsData` memo calculates mastery and due flashcards
  - Lines 276-298: `currentConceptWithTopics` memo gets current concept with topic details
  - Lines 444-599: Current concept display section (shared for 3 phases)
  - Lines 540-595: Topics list with progress bars

**Types:**
- `src/types/course.ts:4-8` - `MemorizeSchema` defines `fields` and `items` arrays
- `src/types/course.ts:223-231` - `ItemProgress` with SM-2 scheduling data
- `src/types/course.ts:265` - `ConceptProgressTracking.itemsProgress` Record

**Question Selection:**
- `src/lib/learning/question-selector.ts:695-759` - `selectFlashcardItem()` shows how items are selected
  - Due items: `nextDuePosition <= currentPosition` (line 715)
  - Overdueness calculation: `currentPosition - nextDuePosition` (line 722)
  - Success tracking: `successCount < 2` means not mastered (line 716)

### Current Flow

Phase check (line 444) → Render current concept card (lines 453-538) → Render topics list (lines 540-595)

Items that need to change:
1. Line 444: Condition check needs to differentiate memorization phase
2. Lines 540-599: Topics section should only render for concept-learning and drawing-connections
3. New section: Memorization items display for memorization phase

---

## New/Modified System Design

### Modified Files

**`src/components/learning/progress-sidebar.tsx`:**

1. **Lines 444-599** - Split rendering logic:
   ```typescript
   // Current: Single block for 3 phases
   {(currentPhase === 'concept-learning' || currentPhase === 'memorization' || currentPhase === 'drawing-connections') && ...}

   // New: Separate blocks per phase
   {currentPhase === 'concept-learning' && <ConceptTopicsDisplay />}
   {currentPhase === 'memorization' && <MemorizationItemsDisplay />}
   {currentPhase === 'drawing-connections' && <ConceptTopicsDisplay />}
   ```

2. **New memo: `currentConceptWithItems`** (after line 298):
   - Get current concept's `itemsProgress` from `concepts_progress`
   - Map items to progress data (comprehension, mastery status)
   - Calculate how many items are mastered (successCount >= 2)
   - Include `fields` array from course definition for display
   - Sort items by comprehension (lowest first)

3. **New section: Memorization Items Display** (replace lines 540-599 when in memorization):
   - **Header**: "Memorization Items" or "Flashcards"
   - **Summary line**: "X/Y items mastered" (successCount >= 2)
   - **Fields display**: Show all field names from `concept.memorize.fields`
     - Example: ["Residual Sugar (g/L)", "Food Pairings", "Typical Characteristics"]
     - Small badge or pill for each field
   - **Items list**: Scrollable list (max-h-60) of all items from `concept.memorize.items`
     - Each item shows:
       - Name (from course definition)
       - Progress indicator: mastered (≥2 successes, green checkmark) vs learning (blue circle) vs not started (muted)
       - Comprehension score: average of all attempts' comprehension scores (on right, like topics)
     - Sort: By comprehension (lowest first) - helps user see which items need more work

### Display Structure (Memorization Phase)

**UPDATED DESIGN:** The Current Concept card should be **simplified** to remove confusing metrics and focus user attention on the memorization items list.

**Problems with original design:**
- Circular progress showing 100% while items are 0/4 mastered is confusing
- Items mastered count + progress bar duplicate information shown in items list
- "Flashcards due" count is unnecessary noise during active learning
- Too much visual weight on the concept card distracts from actual flashcard items

**New simplified design:**

```
┌─ Current Concept ─────────────────┐
│ [Memorizing] Concept Name          │  ← Simple badge + name, no metrics
└───────────────────────────────────┘

Memorization Items

Fields to Remember:
[Residual Sugar] [Food Pairings] [Characteristics]

Items (sorted by comprehension, lowest first):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
│ - Tempranillo          0% │ ← Not started
│ ○ Chardonnay          45% │ ← Needs work
│ ○ Pinot Noir          52% │
│ ○ Merlot              68% │
│ ○ Cabernet Sauvignon  71% │
│ ✓ Syrah               88% │ ← Mastered
│ ✓ Sauvignon Blanc     92% │
│ ✓ Riesling            95% │
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**Card changes:**
- Remove circular mastery progress (confusing when items not mastered)
- Remove "X/Y items mastered" count (shown in items list below)
- Remove progress bar (redundant)
- Remove "flashcards due" badge (unnecessary during active study)
- Remove chevron icon (card not clickable)
- Add small "Memorizing" badge for phase context
- Lighter styling to reduce visual weight

---

## Implementation Checklist

- [x] Main affected files identified
- [x] Key integration points validated
- [x] Data structure understood (itemsProgress, fields, items)
- [x] Visual design specified (fields display + items list)
- [x] Sorting logic defined (by comprehension, lowest first)

---

## Design Decisions

1. **How to display fields?**
   - **Decision**: Small badges above items list (e.g., `[Sugar] [Pairing] [Characteristics]`)
   - Simple, always visible, matches current design patterns

2. **Show comprehension percentage for items?**
   - **Decision**: Yes, show average of all attempts
   - Display on right like topics (line 588-590 pattern)
   - More stable indicator than latest attempt

3. **Visual distinction for due items?**
   - **Decision**: No - don't show due status to user
   - Due dates are algorithm implementation details (SM-2 scheduling)
   - User only cares about their mastery/score on each item
   - Show comprehension percentage instead

4. **Handle concepts with no memorization items?**
   - **Decision**: Throw error - course generation always includes items
   - This should never happen in practice
   - If it does, it's a data integrity issue that needs to be caught
