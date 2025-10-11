# Implementation Plan: Fix Deterministic Question Selection

## Context

Investigation revealed the system **already uses deterministic topic selection** - AI only generates question text. However, there are critical bugs causing the recurring problems seen in history.md:

1. **Duplicate logic** in two places (answer endpoint + question-selector)
2. **Stale phase context** after transitions
3. **Incomplete phase implementations**

## Goals

1. **Consolidate topic selection** into single source of truth
2. **Fix phase transition handling** to use correct phase context
3. **Properly handle post-scoring topic selection** with fresh data
4. **Complete missing phase implementations**

## Investigation Documents

- `.docs/investigation/question-selection-flow.md` - Architecture analysis
- `.docs/investigation/scoring-timing-analysis.md` - Timing and data flow
- `.docs/investigation/phase-requirements.md` - Phase implementation status
- `.docs/investigation/consolidated-findings.md` - Summary of all findings

## Implementation Stages

### Stage 1: Consolidate Topic Selection Logic (CRITICAL - DO FIRST)

#### Task 1.1: Enhance question-selector.ts with Post-Scoring Context

**File:** `src/lib/learning/question-selector.ts`

**Changes:**
1. Add optional `recentAnswer` parameter to selection functions:
```typescript
interface RecentAnswerContext {
  concept?: string;
  topic?: string;
  score?: number;
  sessionMemory?: TutorMessage[];
}

export async function selectNextQuestion(
  progress: CourseProgress,
  course: CourseJSON,
  recentAnswer?: RecentAnswerContext
): Promise<QuestionResult>
```

2. Integrate anti-repetition logic from answer endpoint:
   - Use `sessionMemory` to exclude last 3 topics (concept-learning)
   - Prevent asking same background knowledge item consecutively

3. Add score-aware selection:
   - If `recentAnswer.score < 0.4`, prefer related/easier topics
   - If `recentAnswer.score > 0.8`, can skip to harder topics

**Rationale:** Centralizes ALL topic selection logic while supporting both scenarios:
- Question endpoint: calls without `recentAnswer` (fresh session)
- Answer endpoint: calls with `recentAnswer` (follow-up with context)

#### Task 1.2: Remove Duplicate Logic from answer/route.ts

**File:** `src/app/api/courses/[courseId]/learn/answer/route.ts`

**Changes:**
1. Remove lines 378-434 (entire duplicate topic selection switch statement)
2. Replace with call to centralized `selectNextQuestion()`:

```typescript
// BEFORE Phase 5 (line 324):
// Check if phase transition occurred
const effectivePhase = transitionCheck?.shouldTransition
  ? transitionCheck.nextPhase!
  : progress.current_phase;

// Generate follow-up question using centralized logic
const questionResult = await selectNextQuestion(
  updatedProgress, // Fresh progress after scoring
  courseData,
  {
    concept: currentConcept,
    topic: currentTopic,
    score: comprehensionScore,
    sessionMemory: updatedProgress.session_memory
  }
);

// Stream the question
for await (const chunk of questionResult.textStream) {
  encoder.write({ type: 'question-delta', delta: chunk });
}
```

**Rationale:** Single source of truth eliminates inconsistencies.

#### Task 1.3: Fix Phase Context Bug

**File:** `src/app/api/courses/[courseId]/learn/answer/route.ts`

**Changes:**
1. Add `effectivePhase` calculation before question generation (line ~324):
```typescript
// Use new phase if transition occurred, otherwise current phase
const effectivePhase = transitionCheck?.shouldTransition
  ? transitionCheck.nextPhase!
  : progress.current_phase;
```

2. Pass `effectivePhase` to question generation instead of request `phase`

3. Update metadata sent to client to include actual phase:
```typescript
encoder.write({
  type: 'metadata',
  phase: effectivePhase, // Not the request phase
  transitioned: transitionCheck?.shouldTransition ?? false,
  newPhase: transitionCheck?.nextPhase
});
```

**Rationale:** Ensures follow-up questions match the correct phase after transitions.

**Testing:**
- Answer last background knowledge question → should get concept-learning question
- Answer last concept question → should get memorization flashcard
- Verify phase in UI updates correctly

### Stage 2: Implement Missing Phase Functionality (HIGH PRIORITY)

#### Task 2.1: Implement Special Questions in Memorization

**File:** `src/lib/learning/question-selector.ts`

**Current State:** Lines 399-424 return `{ type: null }` placeholder

**Implementation:**
```typescript
async function selectMemorizationSpecialQuestion(
  progress: CourseProgress,
  concept: ConceptData,
  conceptName: string
): Promise<SpecialQuestionResult> {
  const conceptProg = progress.concepts_progress?.[conceptName];
  if (!conceptProg) throw new Error('Concept progress not found');

  // Categorize items by performance
  const strugglingItems = Object.entries(conceptProg.flashcardProgress || {})
    .filter(([, fp]) => fp.currentComprehension <= 0.4)
    .map(([item]) => item);

  const masteredItems = Object.entries(conceptProg.flashcardProgress || {})
    .filter(([, fp]) => fp.currentComprehension >= 0.8 && fp.successCount >= 2)
    .map(([item]) => item);

  const midRangeItems = Object.entries(conceptProg.flashcardProgress || {})
    .filter(([, fp]) => fp.currentComprehension > 0.4 && fp.currentComprehension < 0.8)
    .map(([item]) => item);

  // Priority 1: Elaboration for struggling items
  if (strugglingItems.length > 0) {
    const item = strugglingItems[Math.floor(Math.random() * strugglingItems.length)];
    return {
      type: 'elaboration',
      conceptName,
      item,
      prompt: memorizationPrompts.elaboration(concept, item)
    };
  }

  // Priority 2: Connection questions for mastered items
  if (masteredItems.length >= 2) {
    const items = masteredItems.slice(0, 2);
    return {
      type: 'connection',
      conceptName,
      items,
      prompt: memorizationPrompts.connection(concept, items)
    };
  }

  // Priority 3: High-level integration for mid-range items
  if (midRangeItems.length > 0) {
    const item = midRangeItems[Math.floor(Math.random() * midRangeItems.length)];
    return {
      type: 'high-level-integration',
      conceptName,
      item,
      prompt: memorizationPrompts.integration(concept, item)
    };
  }

  // No special questions needed
  return { type: null };
}
```

**Add Prompts:** Create `memorizationPrompts.ts` with:
- `elaboration()` - Deep understanding questions for struggling items
- `connection()` - Link multiple mastered items together
- `integration()` - Apply memorized items to scenarios

**Testing:**
- Item with ≤0.4 score → elaboration question
- Multiple items ≥0.8 score → connection question
- Items in 0.4-0.8 range → integration question

#### Task 2.2: Implement Drawing Connections Phase

**File:** `src/lib/learning/question-selector.ts`

**Current State:** Line 388 throws "Not implemented"

**Implementation:**
```typescript
async function selectDrawingConnectionsQuestion(
  progress: CourseProgress,
  course: CourseJSON
): Promise<QuestionResult> {
  const connectionScenarios = course['drawing-connections'];
  if (!connectionScenarios || connectionScenarios.length === 0) {
    throw new Error('No drawing connections scenarios in course');
  }

  // Track which scenarios have been covered
  const scenariosProgress = progress.connections_progress || {};

  // Find uncovered or least-practiced scenarios
  const scenarioScores = connectionScenarios.map((scenario, idx) => ({
    scenario,
    index: idx,
    timesAsked: scenariosProgress[`scenario_${idx}`]?.timesAsked || 0,
    lastScore: scenariosProgress[`scenario_${idx}`]?.lastScore || 0
  }));

  // Prioritize: unasked > low-scoring > least-recently-asked
  scenarioScores.sort((a, b) => {
    if (a.timesAsked === 0 && b.timesAsked > 0) return -1;
    if (b.timesAsked === 0 && a.timesAsked > 0) return 1;
    if (a.lastScore !== b.lastScore) return a.lastScore - b.lastScore;
    return a.timesAsked - b.timesAsked;
  });

  const targetScenario = scenarioScores[0];

  // Generate question using AI
  const messages = drawingConnectionsPrompts.questionSystem(
    course,
    targetScenario.scenario
  );

  const { textStream } = streamText({
    model: openai("gpt-4.1-mini"),
    messages
  });

  return {
    textStream,
    metadata: {
      type: 'drawing-connections',
      scenarioIndex: targetScenario.index,
      scenario: targetScenario.scenario
    }
  };
}
```

**Database Changes:**
Add `connections_progress` to `course_progress` table (JSONB):
```sql
ALTER TABLE course_progress
ADD COLUMN IF NOT EXISTS connections_progress JSONB DEFAULT '{}';
```

**Add Prompts:** Create `drawingConnectionsPrompts.ts`

**Testing:**
- First scenario → asks scenario 0
- Score low on scenario → prioritizes re-asking it
- All scenarios asked → cycles through least-mastered

#### Task 2.3: Fix Drawing Connections Completion Logic

**File:** `src/lib/learning/phase-manager.ts`

**Current State:** Line 131 always returns `{ shouldTransition: false }`

**Implementation:**
```typescript
// Drawing Connections → Complete
if (current_phase === 'drawing-connections') {
  const scenariosProgress = concepts_progress?.connections_progress || {};
  const totalScenarios = course['drawing-connections']?.length || 0;

  if (totalScenarios === 0) {
    return {
      shouldTransition: true,
      nextPhase: 'complete',
      reason: 'No drawing connections scenarios'
    };
  }

  // Check if all scenarios have been asked at least once with decent score
  const completedScenarios = Object.values(scenariosProgress).filter(
    (sp: any) => sp.timesAsked >= 1 && sp.lastScore >= 0.7
  ).length;

  if (completedScenarios >= totalScenarios) {
    return {
      shouldTransition: true,
      nextPhase: 'complete',
      reason: 'All connection scenarios completed'
    };
  }

  return {
    shouldTransition: false,
    reason: `${completedScenarios}/${totalScenarios} scenarios completed`
  };
}
```

**Threshold:** Each scenario must be asked at least once with score ≥ 0.7

**Testing:**
- Complete all scenarios with ≥0.7 → course completes
- One scenario below 0.7 → stays in drawing-connections
- No scenarios in course → auto-completes

### Stage 3: Validation and Testing

#### Task 3.1: Create Comprehensive Test Suite

**File:** `.docs/testing/question-selection-test-plan.md`

**Test Scenarios:**
1. **Topic Selection Consistency**
   - Question endpoint and answer endpoint choose same topics given same state
   - Anti-repetition works across both endpoints
   - Fresh scores influence next topic selection

2. **Phase Transition Handling**
   - Last background knowledge question → concept-learning follow-up
   - Last concept question → memorization flashcard
   - Last memorization item → next concept or drawing-connections
   - Last drawing-connections → course complete

3. **Special Questions**
   - Low-scoring item triggers elaboration question
   - Multiple mastered items trigger connection question
   - Mid-range items trigger integration question

4. **Edge Cases**
   - Empty background knowledge → skips phase
   - No drawing connections → completes after memorization
   - Single concept course → works correctly
   - Phase transition mid-session → correct question type

#### Task 3.2: Implementation Validation Agent

Deploy validation agent after implementation to verify:
- No duplicate topic selection logic remains
- Phase context always uses effective phase
- All 5 phases fully implemented
- Courses can complete end-to-end

## Success Criteria

### Must-Have (Stage 1)
- ✅ Single source of truth for topic selection
- ✅ No duplicate logic in answer endpoint
- ✅ Phase transitions use correct context
- ✅ Follow-up questions match new phase after transition
- ✅ Anti-repetition works consistently

### Should-Have (Stage 2)
- ✅ Special questions in memorization work
- ✅ Drawing connections phase implemented
- ✅ Courses can complete (drawing-connections completion logic)

### Nice-to-Have (Future)
- Score-adaptive topic selection
- Enhanced CourseJSON schema for connections
- Struggling items detection and intervention

## Implementation Order

1. **Task 1.1** - Enhance question-selector (30 min)
2. **Task 1.3** - Fix phase context bug (10 min)
3. **Task 1.2** - Remove duplicate logic (15 min)
4. **Task 2.1** - Special questions in memorization (45 min)
5. **Task 2.2** - Drawing connections phase (30 min)
6. **Task 2.3** - Fix completion logic (15 min)
7. **Task 3.1** - Create test plan (20 min)
8. **Task 3.2** - Validation (30 min)

**Total Estimated Time:** ~3 hours

## Risks and Mitigations

**Risk 1:** Changing centralized logic affects all phases
**Mitigation:** Test each phase individually after changes

**Risk 2:** Database schema changes for connections_progress
**Mitigation:** Use ALTER TABLE IF NOT EXISTS, default empty object

**Risk 3:** Breaking existing working phases
**Mitigation:** Keep existing phase logic intact, only refactor topic selection

## Rollback Plan

If issues occur:
1. Revert answer/route.ts to use duplicate logic temporarily
2. Fix centralized question-selector issues
3. Re-attempt consolidation

## Next Steps

1. Review this plan with user
2. Begin Stage 1 implementation (critical fixes)
3. Test thoroughly after each task
4. Proceed to Stage 2 (complete phases)
5. Final validation of entire system
