# Marketing Landing Page

## Overview
A modern, conversion-focused marketing landing page that showcases LearnFast's AI-powered adaptive learning platform, featuring animated gradients, social proof, and a comprehensive feature showcase to convert visitors into users.

## User Perspective
Visitors arrive at the landing page and experience a polished, professional marketing site with:
- Hero section with animated gradient orbs and compelling headline highlighting the value proposition
- Problem-solution comparison showing traditional learning vs. LearnFast
- Step-by-step "How It Works" guide (Upload → AI Generate → Learn & Master)
- Bento grid showcasing 5 key features powered by AI and science
- 5-phase mastery system explanation with visual progression
- Social proof testimonials from medical students, engineers, and product managers
- Final conversion-focused CTA with gradient background
- Automatic redirect to `/dashboard` for authenticated users

## Data Flow
1. User visits root path `/`
2. Server Component checks authentication via `createClient().auth.getUser()`
3. If authenticated → redirect to `/dashboard`
4. If not authenticated → render full marketing page
5. CTAs link to `/login` for signup/signin

## Implementation

### Key Files
- `src/app/page.tsx` - Main landing page Server Component (577 lines)
- `src/app/globals.css` - Custom gradient animations and utilities (lines 254-297)

### UI Components Used (shadcn/ui)
- `Button` - Primary CTAs with hover animations
- `Badge` - Trust badges and feature tags
- `Card` / `CardHeader` / `CardContent` / `CardTitle` / `CardDescription` - Feature showcases, testimonials, phase cards
- `Separator` - Visual dividers in social proof section

### Icons (lucide-react)
24 icons total including:
- `Sparkles` - AI features, mastery indicators
- `Zap`, `Brain`, `TrendingUp` - Feature icons
- `Upload`, `Wand2`, `GraduationCap` - "How It Works" steps
- `CheckCircle2` - Checkmarks for benefits and phases
- `ArrowRight` - CTA button arrows
- `Users`, `Star`, `BarChart3`, `Clock`, `FileText`, `Target`

## Page Sections

### 1. Hero Section (lines 40-98)
**Structure:**
- Gradient background: `bg-gradient-to-b from-violet-50 via-white to-white`
- Two animated gradient orbs (violet and blue) with `animate-pulse`
- Trust badge with Sparkles icon: "AI-Powered Adaptive Learning"
- Main headline with gradient text: "Turn Any Content Into **Mastery** in Half the Time"
- Subheadline explaining AI transformation of PDFs/articles
- Two CTAs: "Start Learning Free" (primary) and "See How It Works" (outline)
- Social proof stats: 10,000+ learners, 500K+ questions mastered

**Animations:**
- Gradient orbs: `animate-pulse` with `delay-1000` on second orb
- CTA arrow: `group-hover:translate-x-1 transition-transform`

### 2. Problem → Solution (lines 100-170)
**Structure:**
- Two-column grid comparing traditional learning vs. LearnFast
- Problem card: `border-destructive/50 bg-destructive/5` with red bullets
- Solution card: `border-green-500/50 bg-green-500/5` with green checkmarks
- Background: `bg-muted/50`

**Benefits Highlighted:**
- Traditional: PDFs never reviewed, passive reading, no mastery verification, generic courses, expensive tutoring
- LearnFast: Structured courses, active learning, proven mastery, AI adaptation, personal AI tutor

### 3. How It Works (lines 172-234)
**Structure:**
- Three-column grid with step cards
- Each card has:
  - Large number watermark (1, 2, 3) in faded color
  - Colored icon circle with `group-hover:scale-110 transition-transform`
  - Title and description
- Hover effect: `hover:shadow-xl transition-all`

**Steps:**
1. Upload Content (violet) - PDFs, articles, topics
2. AI Generates Course (blue) - Structured course in <30 seconds
3. Learn & Master (green) - AI tutor with adaptive questions

### 4. Key Features - Bento Grid (lines 236-340)
**Structure:**
- 2-column grid with mixed card sizes
- Large hero card spanning 2 columns with gradient background
- 4 standard cards with hover shadow effects
- Background: `bg-muted/50`

**Features:**
1. **Instant Course Generation** (large card, violet gradient)
   - Badges: PDF Support, AI Content Analysis, Structured Learning
2. **AI Adaptive Tutor** (blue) - Real-time comprehension tracking
3. **Spaced Repetition** (green) - SM-2 algorithm
4. **40% Faster Learning** (orange) - Personalized depth, time-aware planning
5. **Progress Tracking** (purple) - Detailed analytics

### 5. 5-Phase Mastery System (lines 342-443)
**Structure:**
- Vertical stack of 5 phase cards
- Each card has:
  - Numbered circle badge (1-5)
  - Title and description
  - Checkmark icon
- Hover effects: `hover:border-{color}-500 transition-colors`
- Phase 5 special styling: `border-2 border-primary shadow-lg` with Sparkles icon

**Phases:**
1. High-Level Overview (violet) - 70% comprehension threshold
2. Concept Learning (blue) - 100% mastery required
3. Memorization (green) - 2+ successful recalls with spaced repetition
4. Drawing Connections (orange) - Real-world application
5. Mastery Complete (primary) - Full comprehension with long-term retention

### 6. Social Proof / Testimonials (lines 445-528)
**Structure:**
- Three testimonial cards with:
  - Gradient avatar circles (violet-blue, green-teal, orange-red)
  - Name and role
  - 5-star rating (yellow filled stars)
  - Testimonial quote
- Background: `bg-muted/50`

**Testimonials:**
- Sarah Chen (Medical Student) - 3x retention vs traditional studying
- Marcus Rodriguez (Software Engineer) - Best way to master frameworks
- Priya Patel (Product Manager) - AI tutor effectiveness

### 7. Final CTA (lines 530-567)
**Structure:**
- Full-width gradient background: `bg-gradient-to-br from-violet-600 to-blue-600`
- Grid pattern overlay: `bg-grid-white/10` with mask
- White text on gradient
- Large headline: "Ready to Learn Smarter, Not Harder?"
- CTA button with arrow animation
- Trust indicators: No credit card, Free forever, 10,000+ learners

## Custom Animations

### Gradient Animations (globals.css)
**Line 254-267: fade-in animation**
```css
@keyframes fade-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.animate-fade-in {
  animation: fade-in 0.4s cubic-bezier(0.4, 0, 0.2, 1) forwards;
}
```

**Line 269-279: typing-pulse animation**
```css
@keyframes typing-pulse {
  0%, 100% {
    opacity: 0.3;
    transform: scale(0.8);
  }
  50% {
    opacity: 1;
    transform: scale(1);
  }
}
```

**Line 282-286: bg-grid-white/10**
Grid pattern for final CTA background overlay

**Line 294-296: delay-1000**
Animation delay utility for staggered gradient orbs

### Component-Level Animations
- **Hero gradient orbs**: `animate-pulse` (built-in Tailwind) with `delay-1000` on second orb
- **CTA arrows**: `group-hover:translate-x-1 transition-transform`
- **Feature icons**: `group-hover:scale-110 transition-transform`
- **Feature cards**: `hover:shadow-xl transition-all`
- **Phase cards**: `hover:border-{color}-500 transition-colors`

## Styling Patterns

### Gradient Text
```tsx
<span className="bg-gradient-to-r from-violet-600 to-blue-600 bg-clip-text text-transparent">
  Mastery
</span>
```

### Colored Icon Containers
```tsx
<div className="h-12 w-12 rounded-lg bg-violet-600 flex items-center justify-center mb-4">
  <Zap className="h-6 w-6 text-white" />
</div>
```

### Card Hover Effects
- Standard: `hover:shadow-lg transition-shadow`
- Dramatic: `hover:shadow-xl transition-all`
- Border color: `hover:border-{color}-500 transition-colors`

### Number Watermarks
```tsx
<div className="absolute top-4 right-4 text-6xl font-bold text-violet-100 dark:text-violet-950">
  1
</div>
```

## Configuration
- Environment: None required (static marketing page)
- Authentication: Server-side check via `createClient().auth.getUser()`
- Routing: Authenticated users redirect to `/dashboard`

## Usage Example
```typescript
// Server Component - src/app/page.tsx
import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';

export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Redirect authenticated users
  if (user) {
    redirect('/dashboard');
  }

  // Render marketing page for visitors
  return (
    <div className="min-h-screen">
      {/* Hero, Features, Testimonials, CTA */}
    </div>
  );
}
```

## Design System

### Color Palette
- **Primary**: Violet-to-Blue gradients (`from-violet-600 to-blue-600`)
- **Secondary**: Green for positive/solution (`border-green-500/50`)
- **Destructive**: Red for problems (`border-destructive/50`)
- **Feature Colors**: Violet, Blue, Green, Orange, Purple

### Typography Scale
- **Mega Headline**: `text-5xl sm:text-6xl lg:text-7xl font-bold`
- **Section Headlines**: `text-4xl font-bold`
- **Subheadlines**: `text-xl sm:text-2xl text-muted-foreground`
- **Body**: `text-sm text-muted-foreground`

### Spacing
- **Section Padding**: `py-24` (vertical sections)
- **Container**: `max-w-4xl mx-auto` (hero) or `max-w-6xl mx-auto` (features)
- **Card Gaps**: `gap-6` (features), `gap-8` (how-it-works)

### Responsive Breakpoints
- Mobile-first approach
- `sm:` - Flex direction, font sizes
- `md:` - Grid columns (2-3 columns)
- `lg:` - Largest font sizes

## Testing
**Manual test:**
1. Visit `/` while logged out → should see full landing page
2. Visit `/` while logged in → should redirect to `/dashboard`
3. Click "Start Learning Free" → should navigate to `/login`
4. Scroll to "How It Works" section → smooth scroll behavior
5. Hover over feature cards → shadow and transform animations
6. Test responsive design on mobile/tablet/desktop

**Expected behavior:**
- Gradient orbs pulse with staggered timing
- All CTAs navigate correctly
- Authenticated users never see landing page
- Smooth scroll to anchored sections (#how-it-works)
- Hover animations smooth and performant
- Dark mode support via CSS variables

## Related Documentation
- Architecture: `.docs/architecture/`
- UI Components: `.docs/features/ui-components.doc.md`
- Styling System: `.docs/features/styling-system.doc.md`
- Authentication: `.docs/features/authentication.doc.md`
