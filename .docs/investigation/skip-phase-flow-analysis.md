# Skip Phase Flow Analysis

## Complete Data Flow Diagram

```
┌─────────────────────┐
│ 1. UI TRIGGER       │
└─────────────────────┘
         │
         ▼
┌─────────────────────┐      File: src/components/learning/progress-sidebar.tsx:411-419
│ ProgressSidebar     │      Trigger: Skip {Phase} button click
│ Skip Button         │      Handler: onSkipPhase prop
└─────────────────────┘
         │
         ▼
┌─────────────────────┐      File: src/app/(dashboard)/learn/[courseId]/page.tsx:48-69
│ handleSkipPhase()   │      Action: POST /api/courses/${courseId}/skip-phase
│ Function            │      Payload: {currentPhase, nextPhase}
└─────────────────────┘
         │
         ▼
┌─────────────────────┐
│ 2. API ENDPOINT     │
└─────────────────────┘
         │
         ▼
┌─────────────────────┐      File: src/app/api/courses/[courseId]/skip-phase/route.ts:16-185
│ skip-phase/route.ts │      ┌── Auth check (lines 24-39)
│ POST Handler        │      ├── Parse request body (lines 41-43)
└─────────────────────┘      ├── Fetch current progress (lines 45-55)
         │                   ├── Fetch course data (lines 57-67)
         ▼                   └── Mark phase complete (lines 70-151)
┌─────────────────────┐
│ 3. PHASE COMPLETION │
└─────────────────────┘
         │
         ▼
┌─────────────────────┐      PHASE-SPECIFIC MASTERY LOGIC:
│ Mark Items Mastered │
│ (Switch Statement)  │      ├── initialization/background-knowledge:
└─────────────────────┘      │   └── Mark all backgroundKnowledge as 100% mastered (lines 76-88)
         │                   │
         ▼                   ├── concept-learning:
┌─────────────────────┐      │   └── Mark all concept topics as 100% mastered (lines 91-113)
│ Update Database     │      │
│ Progress            │      ├── memorization:
└─────────────────────┘      │   └── Mark all flashcard items as mastered (lines 116-145)
         │                   │   └── Set successCount=2, easeFactor=2.5, interval=10
         ▼                   │
┌─────────────────────┐      └── drawing-connections:
│ 4. STATE TRANSITION │          └── No items to mark, just transition (lines 148-150)
└─────────────────────┘
         │
         ▼
┌─────────────────────┐      File: src/app/api/courses/[courseId]/skip-phase/route.ts:153-172
│ Database Update     │      Updates:
│ - current_phase     │      ├── current_phase → nextPhase
│ - progress data     │      ├── background_knowledge_progress (if applicable)
│ - last_accessed_at  │      ├── concepts_progress (if applicable)
└─────────────────────┘      └── last_accessed_at → now()
         │
         ▼
┌─────────────────────┐
│ 5. NEXT QUESTION    │      ⚠️  CRITICAL GAP: session_memory NOT UPDATED
└─────────────────────┘
         │
         ▼
┌─────────────────────┐      File: src/app/api/courses/[courseId]/learn/question/route.ts:83-143
│ Question Endpoint   │      Checks session_memory for unanswered questions:
│ GET Request         │      ├── Lines 87-143: Restore question from session_memory
└─────────────────────┘      ├── Lines 97-142: Return existing unanswered question
         │                   └── Lines 216-276: Generate new question + save to session_memory
         ▼
┌─────────────────────┐
│ Question Generation │      File: src/lib/learning/question-selector.ts
│ Algorithm           │      Logic: Uses updated progress data with phase transition
└─────────────────────┘      Context: session_memory from BEFORE skip (stale)
```

## State Transitions

### Database Schema Fields Updated by Skip Phase

| Field | Before Skip | After Skip | Notes |
|-------|-------------|------------|-------|
| `current_phase` | Current phase | Next phase | Direct transition |
| `background_knowledge_progress` | Partial progress | All items 100% mastered | Only for bg phases |
| `concepts_progress.{concept}.topicProgress` | Partial progress | All topics 100% mastered | Only for concept-learning |
| `concepts_progress.{concept}.itemsProgress` | Partial progress | All items mastered (SM-2) | Only for memorization |
| `last_accessed_at` | Previous timestamp | Current timestamp | Always updated |
| **`session_memory`** | **Previous conversation** | **UNCHANGED** | ⚠️ **CRITICAL GAP** |

### Phase Transition Matrix

| From Phase | To Phase | Items Marked Mastered |
|------------|----------|----------------------|
| initialization | background-knowledge | All `backgroundKnowledge` terms → 100% |
| background-knowledge | concept-learning | All `backgroundKnowledge` terms → 100% |
| concept-learning | memorization | All concept `high-level` topics → 100% |
| memorization | concept-learning (next) | All concept `memorize.items` → SM-2 mastered |
| memorization | drawing-connections | All concept `memorize.items` → SM-2 mastered |
| drawing-connections | complete | No items marked |

## Critical Inconsistency Points

### 🚨 **PRIMARY ISSUE: session_memory Stale State**

**Problem**: Skip-phase API does not update `session_memory`, but question endpoint relies on it

**Location**:
- Skip API: `src/app/api/courses/[courseId]/skip-phase/route.ts` (NO session_memory update)
- Question API: `src/app/api/courses/[courseId]/learn/question/route.ts:87-143` (READS session_memory)

**Impact**:
```
1. User skips phase → progress data updated, session_memory unchanged
2. User requests next question → question endpoint checks session_memory
3. Finds old unanswered question from PREVIOUS phase
4. Returns stale question incompatible with new phase
5. User answers → mismatch between question metadata and current progress state
```

**Evidence**:
```typescript
// skip-phase/route.ts:156-168 - NO session_memory update
const { data: savedProgress, error: updateError } = await supabase
  .from('course_progress')
  .update({
    current_phase: nextPhase,
    background_knowledge_progress: updatedProgress.background_knowledge_progress,
    concepts_progress: updatedProgress.concepts_progress,
    last_accessed_at: new Date().toISOString(),
    // ❌ session_memory: NOT UPDATED
  })

// question/route.ts:87-98 - READS stale session_memory
if (sessionMemory.length > 0) {
  const lastMessage = sessionMemory[sessionMemory.length - 1];
  // Returns question from OLD phase if unanswered
  if (lastMessage.role === 'assistant' && lastMessage.messageType === 'question') {
    return NextResponse.json(restoredQuestion);
  }
}
```

### 🚨 **SECONDARY ISSUE: Phase Manager Not Used**

**Problem**: Skip-phase API implements manual phase transitions instead of using centralized `phase-manager.ts`

**Location**:
- Manual logic: `src/app/api/courses/[courseId]/skip-phase/route.ts:153-154`
- Centralized logic: `src/lib/learning/phase-manager.ts:23-163`

**Impact**: Inconsistent transition logic, potential for bugs when phase transition rules change

### 🚨 **TERTIARY ISSUE: No Conversation Context Reset**

**Problem**: Conversation history contains questions/answers from old phase, creating confusing context

**Impact**: AI-generated questions may reference previous phase topics inappropriately

## Potential Fix Strategy

### 1. **Clear session_memory on Skip**
```typescript
// In skip-phase/route.ts, add:
session_memory: {
  messages: [] // Clear conversation history
}
```

### 2. **Use Phase Manager for Transitions**
```typescript
// Replace manual phase transition with:
import { checkPhaseTransition } from '@/lib/learning/phase-manager';
const transitionCheck = await checkPhaseTransition(progress, courseData);
```

### 3. **Add Phase Transition Metadata**
```typescript
// Add transition context to session_memory:
session_memory: {
  messages: [{
    role: "system",
    content: `Phase skipped from ${currentPhase} to ${nextPhase}`,
    messageType: "transition",
    timestamp: new Date().toISOString()
  }]
}
```

## Code References

### Primary Flow Files
- **UI Trigger**: `src/components/learning/progress-sidebar.tsx:411-419`
- **Handler**: `src/app/(dashboard)/learn/[courseId]/page.tsx:48-69`
- **API Endpoint**: `src/app/api/courses/[courseId]/skip-phase/route.ts:16-185`
- **Question Generation**: `src/app/api/courses/[courseId]/learn/question/route.ts:87-143`
- **Phase Manager**: `src/lib/learning/phase-manager.ts:23-163`

### Supporting Files
- **Progress Tracker**: `src/lib/learning/progress-tracker.ts:29-43`
- **Question Selector**: `src/lib/learning/question-selector.ts`
- **Database Schema**: `course_progress` table with `session_memory` JSONB field

### Database Tables Affected
- `course_progress.current_phase`
- `course_progress.background_knowledge_progress`
- `course_progress.concepts_progress`
- `course_progress.session_memory` (⚠️ NOT updated by skip)
- `course_progress.last_accessed_at`