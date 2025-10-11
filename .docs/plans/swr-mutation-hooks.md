# Plan: SWR Mutation Hooks for Course Generation

## Summary

**Goal:** Convert course generation wizard to use SWR mutation hooks for better state management and error handling

**Type:** Refactor

**Problem:** Course generation wizard uses manual fetch + useState pattern which lacks proper request deduplication, caching, and error recovery

---

## Reasoning

**Why this approach:**
- SWR mutations provide built-in loading/error states (`create-course-wizard.tsx:76-90` currently manages this manually)
- `useSWRMutation` is designed for POST/PUT/DELETE operations with side effects
- Consistent with read operations using `useSWR` hooks in `@/lib/swr/hooks.ts`
- Automatic retry and error handling without manual implementation

**Alternatives considered:**
- Keep manual fetch - Rejected: Inconsistent with new SWR pattern, more boilerplate

---

## Impact Analysis

### Main Affected Files

**Files requiring changes:** 2 files total

**Hooks (1 file):**
- `src/lib/swr/hooks.ts` - Add `useGenerateCourse` mutation hook

**Components (1 file):**
- `src/components/courses/create-course-wizard.tsx:76-90` - Replace manual fetch with `useGenerateCourse()` hook

### Key Integration Points

1. **Course generation API** (`/api/courses/generate`) - POST endpoint that creates new course
2. **Courses list** - Needs revalidation after successful generation (use SWR's `mutate`)

---

## Current System

### Relevant Files

**Components:**
- `src/components/courses/create-course-wizard.tsx:76-90` - Manual fetch with loading state

**API:**
- `src/app/api/courses/generate/route.ts` - Course generation endpoint (streaming response)

### Current Flow

User submits form → `handleSubmit` (wizard:76) →
Manual `fetch("/api/courses/generate")` →
Loading state toggle →
Response parsing →
Success/error handling →
Wizard state update

---

## New/Modified System Design

### Modified Files

- `src/lib/swr/hooks.ts` - Add `useGenerateCourse()` mutation hook using `useSWRMutation`
- `src/components/courses/create-course-wizard.tsx:76-90` - Replace manual fetch with hook

### New Flow

User submits form → `generateCourse()` from hook →
SWR mutation triggers →
Built-in loading state →
API response →
Automatic course list revalidation →
Success/error handling →
Wizard state update

---

## Implementation Checklist

- [ ] Add `useGenerateCourse` mutation hook to `@/lib/swr/hooks.ts`
- [ ] Refactor wizard component to use the hook
- [ ] Handle automatic revalidation of courses list
- [ ] Test error states and retry behavior
