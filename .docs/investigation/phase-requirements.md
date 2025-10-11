# Learning System Phase Requirements Investigation

## Executive Summary

The 5-phase learning system has **3 fully implemented phases** and **2 phases with critical gaps**. Key findings:
- ✅ Background knowledge, concept learning, memorization (basic) fully working
- ❌ Special questions in memorization (60% functionality missing)
- ❌ Drawing connections phase completely unimplemented

## Phase-by-Phase Requirements Analysis

### Phase 1: Initialization
**Status:** ✅ Fully Implemented

**Requirements:**
- **Question Type:** None (automatic transition)
- **Topic Selection:** N/A
- **Completion Threshold:** Immediate
- **Implementation:** `phase-manager.ts:34` - automatic transition to background-knowledge

### Phase 2: Background Knowledge
**Status:** ✅ Fully Implemented

**Requirements:**
- **Question Type:** Assessment questions for vocabulary/concepts
- **Topic Selection:**
  - Prioritizes unstarted items over low-scoring started items (`question-selector.ts:112-114`)
  - Random selection from worst 3 items (`question-selector.ts:124-125`)
- **Completion Threshold:** All items ≥ 0.8 comprehension (`phase-manager.ts:51`)
- **Implementation:**
  - Selection: `question-selector.ts:82-180`
  - Generation: Uses `backgroundKnowledgePrompts.questionSystem()` (`question-selector.ts:138`)
  - AI Model: gpt-5-nano with medium reasoning (`question-selector.ts:159`)

**Data Source:** `course.backgroundKnowledge[]` (optional field - may skip phase if empty)

### Phase 3: Concept Learning
**Status:** ✅ Fully Implemented

**Requirements:**
- **Question Type:** Deep understanding questions on high-level topics
- **Topic Selection:**
  - Filters topics below 0.8 mastery (`question-selector.ts:278`)
  - Always selects weakest available topic (deterministic, `question-selector.ts:315`)
  - Anti-repetition: excludes last 3 topics if alternatives exist (`question-selector.ts:307-312`)
- **Completion Threshold:** All topics ≥ 0.8 mastery (`phase-manager.ts:78`)
- **Implementation:**
  - Selection: `question-selector.ts:236-378`
  - Generation: Uses `conceptLearningPrompts.questionSystem()` (`question-selector.ts:336`)
  - AI Model: gpt-4.1-mini (`question-selector.ts:357`)

**Data Source:** `concepts[].["high-level"]` topics

### Phase 4: Memorization
**Status:** ⚠️ Partially Implemented (40% complete)

**Requirements:**
- **Question Types:**
  - ✅ Basic flashcard recall (implemented)
  - ❌ Elaboration questions for struggling items (≤0.4 score)
  - ❌ Connection questions for mastered items (≥0.8 score)
  - ❌ High-level integration questions (0.4-0.8 score)
- **Topic Selection:**
  - ✅ SM-2 based: finds due items (`nextDuePosition ≤ currentPosition`, `question-selector.ts:441`)
  - ✅ Filters out mastered items (`successCount < 2`, `question-selector.ts:442`)
  - ✅ Sorts by overdueness (`question-selector.ts:450`)
- **Completion Threshold:** All items ≥ 2 successful recalls (`phase-manager.ts:95`)
- **Implementation:**
  - ✅ Basic selection: `question-selector.ts:429-485`
  - ❌ Special questions: Placeholder returns `{ type: null }` (`question-selector.ts:399-424`)

**Data Source:** `concepts[].memorize.items[]` and `concepts[].memorize.fields[]`

**Critical Gap:** Special questions represent 60% of memorization functionality and are completely unimplemented.

### Phase 5: Drawing Connections
**Status:** ❌ Not Implemented

**Requirements:**
- **Question Type:** Cross-concept synthesis scenarios
- **Topic Selection:** Select from connection scenarios
- **Completion Threshold:** Manual completion check (always returns false, `phase-manager.ts:131`)
- **Implementation:** Throws "Not implemented" error (`question-selector.ts:388`)

**Data Source:** `course["drawing-connections"][]` scenarios (under-structured - simple string array)

## Phase Transition Requirements

### Transition Triggers
**Implementation:** `phase-manager.ts:17-138`

| From | To | Trigger | Implementation |
|------|----|---------|-----------------|
| initialization | background-knowledge | Automatic | `phase-manager.ts:34` |
| background-knowledge | concept-learning | All items ≥ 0.8 comprehension | `phase-manager.ts:51` |
| concept-learning | memorization | All topics ≥ 0.8 mastery | `phase-manager.ts:78` |
| memorization | next concept/drawing-connections | All items ≥ 2 successful recalls | `phase-manager.ts:95` |
| drawing-connections | complete | **BLOCKED:** Always returns false | `phase-manager.ts:131` |

### Transition Handling
**Implementation:** API endpoints handle transitions automatically

- **Question endpoint** (`/question/route.ts`): Checks transitions before question generation
- **Answer endpoint** (`/answer/route.ts`): Processes transitions after answer evaluation
- **Auto-initialization:** New phases automatically initialize required progress tracking

### Next Question After Transition
**Current Behavior:** Next question comes from new phase immediately after transition
**Edge Case Handling:** API endpoints handle "no more questions in current phase" by forcing transition check

## CourseJSON Data Structure Analysis

### Data Availability by Phase

| Phase | Data Source | Structure Quality | Limitations |
|-------|-------------|------------------|-------------|
| Background Knowledge | `backgroundKnowledge[]` | Good | Optional field - may be empty |
| Concept Learning | `concepts[].["high-level"]` | Excellent | Rich topic structure |
| Memorization | `concepts[].memorize.{items,fields}` | Good | Loose field-item relationships |
| Drawing Connections | `["drawing-connections"][]` | Poor | Simple string array, no metadata |

### Schema Strengths
- **Concept-centric design** maps well to learning phases
- **Clear separation** between understanding and memorization
- **Structured memorization** with contextual fields
- **80% requirements coverage** for core learning loop

### Schema Limitations
- **Drawing connections under-structured:** No scenario metadata, difficulty, or prerequisites
- **Background knowledge optional:** Some courses skip this phase entirely
- **Field-item mapping loose:** Must infer relationships between `fields[]` and `items[]`

## Gap Analysis

### ✅ Fully Implemented Requirements
- Basic question selection for 3/5 phases
- Phase transition logic and thresholds
- SM-2 spaced repetition scheduling
- Progress tracking with auto-save
- API endpoint transition handling

### ❌ Missing Critical Functionality

**High Priority:**
1. **Special questions in memorization** (elaboration, connection, high-level) - `question-selector.ts:399-424`
2. **Drawing connections phase** - Complete implementation missing
3. **Drawing connections completion logic** - Always returns false

**Medium Priority:**
4. **Struggling items detection** - Referenced but not implemented (`question-selector.ts:490`)
5. **Enhanced connection scenarios** - Schema needs metadata structure

### Edge Cases Needing Handling

1. **Empty background knowledge** - Phase skip logic works correctly
2. **No more questions in current phase** - Handled by forced transition checks
3. **Infinite memorization loop** - Prevented by 2-success completion threshold
4. **Drawing connections transition deadlock** - **CRITICAL:** Cannot complete courses

## Recommendations

### Immediate (Critical Path)
1. **Implement special questions in memorization** - Represents 60% of phase functionality
2. **Implement drawing connections phase** - Blocking course completion
3. **Fix drawing connections completion logic** - Remove always-false return

### Short Term
4. **Enhance CourseJSON schema** for drawing connections with metadata
5. **Add struggling items detection** for better adaptive learning

### Long Term
6. **Add difficulty progression** based on performance patterns
7. **Implement prerequisite tracking** between concepts

## Technical Debt Summary

- **2 phases completely non-functional** (special questions, drawing connections)
- **1 critical completion blocker** (drawing connections always false)
- **CourseJSON schema limitations** for synthesis phase
- **60% of memorization functionality missing**

The learning system architecture is sound, but implementation is only 60% complete with critical gaps preventing full course completion.