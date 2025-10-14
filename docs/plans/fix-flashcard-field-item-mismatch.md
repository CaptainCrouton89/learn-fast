# Plan: Fix Flashcard Field-Item Mismatch in Course Generation

## Summary

**Goal:** Fix course generation prompt to produce coherent flashcard structures where fields apply to all items

**Type:** Bug Fix

**Problem:** Course generation produces mismatched flashcard data where fields and items don't relate to each other. Example: fields are `["Type of Connectivity Change", "Common Short-term Side Effects", ...]` but items are unrelated text blobs like `"Hyperconnectivity among cortical and subcortical areas"`. The AI is treating fields and items as independent lists instead of a structured relationship.

---

## Reasoning

**Why this happens:**

The prompt at `src/ai/prompts/course-generator.ts:131-134` is ambiguous:

```typescript
"memorize": {
  "fields": string[],    // 3-4 domain-specific field names (NOT "Term", "Definition")
  "items": string[]      // Items to memorize across those fields
}
```

The phrase "Items to memorize **across** those fields" doesn't clearly specify:
1. That fields are **properties/attributes** that describe items
2. That items are **entity names** (nouns) that can be described using those fields
3. That ALL items must be describable using the SAME field structure

The AI interprets this as two independent arrays and generates:
- Fields as question prompts or categories
- Items as complete factoids or descriptions

**Correct structure (what we want):**
- Fields: `["Residual Sugar (g/L)", "Food Pairings", "Common Regions"]`
- Items: `["Riesling", "Chardonnay", "Pinot Grigio"]` ← entity names only

**Current broken structure:**
- Fields: `["Type of Connectivity Change", "Side Effects", ...]` ← question-like
- Items: `["Hyperconnectivity among cortical areas"]` ← complete description

**Why this approach:**
- The schema is already correct (`src/types/course.ts:5-8`)
- Question generation already works with this structure (`history.md` line 19-23)
- Only the generation prompt needs clarification

---

## Impact Analysis

### Main Affected Files

**Files requiring changes:** 1 file total

**Prompts (1 file):**
- `src/ai/prompts/course-generator.ts:116-144` - Update output schema documentation and examples
- `src/ai/prompts/course-generator.ts:212-228` - Enhance field-principles section with entity-field relationship
- `src/ai/prompts/course-generator.ts:145-155` - Add examples of correct field-item pairings

---

## Current System

### Relevant Files

**Prompt Generation:**
- `src/ai/prompts/course-generator.ts` - Course generation prompt builder (used by course-generator.ts:26)

**Generation Flow:**
- `src/lib/ai/course-generator.ts:20-39` - Uses Vercel AI SDK with zod schema validation
- `src/types/course.ts:5-8` - MemorizeSchema defines correct structure (already correct)

### Current Prompt Flow

User submits course request → API calls `generateCourse()` →
Builds prompt via `getCourseGenerationPrompt()` →
OpenAI generates JSON → Zod validates against CourseJSONSchema →
Stored in database

---

## Fix Strategy

### Prompt Improvements Needed

**1. Schema Section (lines 116-144):**
- Add explicit entity-field relationship explanation
- Provide inline examples showing correct pairing
- Clarify that fields are **attributes** and items are **entity names**

**2. Field Principles Section (lines 212-228):**
- Add subsection explaining "Fields describe WHAT to learn about each item"
- Emphasize items must be entities (nouns) that can be described using the same fields
- Add anti-pattern examples showing what NOT to do

**3. New Examples Section (after line 228):**
- Add complete concept examples showing correct field-item pairing
- Show domain-specific examples: Science (Elements), CS (Algorithms), Wine, History
- Include reasoning annotations explaining why these pairings work

### Example Additions

```markdown
<memorization-structure>
**Critical Understanding:**
- **Fields** = Properties/attributes that describe items (columns in a table)
- **Items** = Entity names that share those properties (rows in a table)
- ALL items in a concept MUST be describable using the SAME fields

**Think of it as a table:**
| Item (name) | Field 1 | Field 2 | Field 3 |
|-------------|---------|---------|---------|
| Riesling    | 15-45   | Seafood | Germany |
| Chardonnay  | 0-5     | Chicken | Burgundy|

**During learning:**
- Course stores: fields + item names only
- AI generates questions: "What can you tell me about **Riesling**?"
- AI evaluates using fields as rubric: Residual Sugar, Food Pairings, Regions
- AI teaches field values dynamically based on student answer

**Examples of correct pairings:**

✓ Elements (Chemistry):
- Fields: ["Atomic Number", "Electron Configuration", "Industrial Uses"]
- Items: ["Carbon", "Oxygen", "Iron", "Gold"]

✓ Algorithms (CS):
- Fields: ["Time Complexity", "Space Complexity", "Ideal Use Cases"]
- Items: ["Quicksort", "Merge Sort", "Binary Search", "Dijkstra's Algorithm"]

✓ Historical Events:
- Fields: ["Date/Period", "Key Figures", "Long-term Impact"]
- Items: ["French Revolution", "Industrial Revolution", "World War I"]

✗ BAD - Items are descriptions, not entities:
- Fields: ["Type of Change", "Side Effects"]
- Items: ["Hyperconnectivity among cortical areas"] ← This is a description, not an entity name

✗ BAD - Items can't be described using these fields:
- Fields: ["Atomic Number", "Electron Config"]
- Items: ["French Revolution", "Oxygen"] ← Historical event + element don't share fields
</memorization-structure>
```

---

## Implementation Checklist

- [ ] Add `<memorization-structure>` section to prompt after line 210
- [ ] Update schema documentation at lines 131-134 with inline examples
- [ ] Enhance `<field-principles>` section with entity-field relationship
- [ ] Add anti-pattern examples showing mismatched structures
- [ ] Test with problematic course (psychedelics example) to verify fix
