# Progress Sidebar Component

A comprehensive sidebar component displaying course progress, concept mastery, and learning journey visualization.

## Features

### 1. Course Header
- **Course Name**: Truncated with line-clamp-2 for long titles
- **Current Phase Badge**: Color-coded badge indicating the active learning phase
- **Overall Progress**: Percentage completion with visual progress bar

### 2. Session Statistics
- **Questions Answered Today**: Count of all attempts since midnight
- **Average Comprehension**: Mean score across today's session (0-100%)
- **Current Streak**: Consecutive days of learning activity

### 3. Concept Tree
Interactive list of all course concepts with:
- **Mastery Indicator**: Circular progress showing 0-100% mastery
- **Topic Progress**: "X/Y topics mastered" with progress bar
- **Due Flashcards**: Badge showing flashcards ready for review
- **Active Indicator**: Chevron for currently selected concept
- **Click Interaction**: Calls `onConceptSelect` callback

### 4. Learning Journey Timeline
Visual phase progression showing:
- All 6 phases: initialization → high-level → concept-learning → memorization → connections → complete
- **Past phases**: Filled with checkmarks
- **Current phase**: Highlighted with primary color
- **Future phases**: Muted appearance
- **Connector lines**: Visual flow between phases

## Usage

```tsx
import { ProgressSidebar } from "@/components/learning/progress-sidebar";

<ProgressSidebar
  course={{
    name: "Introduction to Wine",
    concepts: courseData.concepts,
  }}
  progress={userProgress}
  onConceptSelect={(conceptName) => {
    // Handle concept navigation
    console.log("Selected:", conceptName);
  }}
/>
```

## Responsive Behavior

- **Desktop (≥1024px)**: Fixed sidebar on right side (w-80, ~320px)
- **Mobile (<1024px)**: Rendered in Sheet drawer (handled by parent)

## Calculations

### Mastery Calculation
Concept mastery = average of all topic comprehension scores (0-1)
- Topics with ≥0.8 comprehension count as "mastered"

### Session Stats
- Filters attempts by timestamp >= today's date at 00:00:00
- Streak counts consecutive days with at least one attempt

### Due Flashcards
Items where `nextDuePosition <= globalPositionCounter` are considered due

## Styling

- Follows shadcn/ui "new-york" style preset
- Uses Tailwind v4 with CSS variables from globals.css
- Color scheme:
  - Primary: Ocean blue for active states
  - Accent: Coral for special indicators (streaks, due items)
  - Muted: Blue-gray for backgrounds
- Smooth transitions on hover/focus states
- Circular progress indicators using SVG

## Icons (Lucide React)

- BookOpen: Concepts header
- Target: Session stats
- TrendingUp: Average comprehension
- CheckCircle2: Completed phases, questions answered
- Circle: Pending phases
- Clock: Due flashcards
- Flame: Streak indicator
- ChevronRight: Current concept indicator

## Integration

The component is integrated into:
- `/app/(dashboard)/learn/[courseId]/page.tsx` - Desktop sidebar
- Sheet component (mobile) - Same data, different container

## Future Enhancements

- [ ] Implement `onConceptSelect` navigation logic
- [ ] Add phase transition animations
- [ ] Include time estimates for remaining phases
- [ ] Add concept search/filter
- [ ] Export progress as image/PDF
