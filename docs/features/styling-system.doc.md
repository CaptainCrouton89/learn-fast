# Tailwind CSS v4 Styling System

## Overview
Tailwind CSS v4 styling system with PostCSS integration, CSS variable-based theming using OKLCH color format, and custom dark mode implementation. Features a custom blue and coral color palette with specialized shadow tokens, comprehensive design tokens for colors, typography, spacing, and dedicated tokens for charts and sidebar components. Includes custom utility classes for glassmorphism effects, gradient backgrounds, enhanced shadows, and smooth animations.

## User Perspective
Users experience a modern, cohesive visual design with a distinctive blue and coral color palette across the application with automatic dark mode support. The design system provides accessible color contrast, generous border radii (16px base), custom shadows with color tints, and professional typography using Geist Sans and Geist Mono fonts. Theme switching is handled via the `.dark` class on parent elements.

## Data Flow
1. Fonts are loaded via `next/font/google` in `layout.tsx` and exposed as CSS variables
2. Global CSS defines theme tokens in `:root` (light mode) and `.dark` (dark mode)
3. Tailwind v4 `@theme` block maps theme variables to Tailwind utilities
4. Components use Tailwind classes (`bg-background`, `text-primary`, `shadow-md`, etc.)
5. Custom `dark` variant (`dark:bg-muted`) applies dark mode styles automatically

## Implementation

### Key Files
- `src/app/globals.css` - Theme system with CSS variables, Tailwind v4 configuration, custom dark mode variant, blue/coral color palette
- `src/app/layout.tsx` - Font configuration using Geist Sans and Geist Mono
- `postcss.config.mjs` - PostCSS configuration for Tailwind v4 processing
- `components.json` - shadcn/ui configuration specifying color tokens

### Theme Architecture

**CSS Variable System:**
- `:root` selector defines light mode color values using OKLCH format
- `.dark` class selector defines dark mode color value overrides
- `@theme inline` block bridges CSS variables to Tailwind utilities
- All colors use OKLCH color space for perceptual uniformity and color accuracy

**Color Palette Theme:**
The application uses a custom blue and coral color scheme:
- Primary colors: Ocean blues (hue 240-250)
- Accent colors: Vibrant corals (hue 25-30)
- Neutral tones: Blue-tinted grays for backgrounds and borders

**Color Token Categories:**

1. **Base Colors** (lines 58-67, 122-131 in globals.css)
   - `--background` - Light: `oklch(0.98 0.005 240)`, Dark: `oklch(0.15 0.02 250)` - Subtle blue-tinted page background
   - `--foreground` - Light: `oklch(0.2 0.02 250)`, Dark: `oklch(0.95 0.01 240)` - Primary text color
   - `--card` / `--card-foreground` - Card backgrounds with blue tint
   - `--popover` / `--popover-foreground` - Popover/dropdown backgrounds

2. **Semantic Colors** (lines 69-86, 133-150 in globals.css)
   - `--primary` - Rich Ocean Blue (light: `oklch(0.55 0.18 240)`, dark: `oklch(0.65 0.2 240)`)
   - `--secondary` - Soft/Deep Blue for secondary actions
   - `--muted` - Cool Blue Gray for subdued states
   - `--accent` - Vibrant Coral for highlights (light: `oklch(0.75 0.15 25)`, dark: `oklch(0.7 0.18 25)`)
   - `--destructive` - Coral Red for errors and destructive actions

3. **Utility Colors** (lines 88-93, 152-157 in globals.css)
   - `--border` - Blue-tinted borders
   - `--input` - Input field borders with blue tint
   - `--ring` - Coral accent for focus rings

4. **Chart Colors** (lines 95-100, 159-164 in globals.css)
   - `--chart-1` through `--chart-5` - Data visualization palette mixing blues and corals
   - Distinct hues for multi-series charts (240, 25, 260, 30, 220)

5. **Sidebar Colors** (lines 102-110, 166-174 in globals.css)
   - `--sidebar` through `--sidebar-ring` - Dedicated sidebar component tokens
   - Combines blue theme with coral accents
   - Enables independent sidebar theming

6. **Shadow System** (lines 50-55, 114-119 in globals.css)
   - `--shadow-sm`, `--shadow`, `--shadow-md`, `--shadow-lg` - Multi-layer shadows with blue tints
   - `--shadow-coral` - Special coral-tinted shadow for accent elements
   - Dark mode shadows use deeper blues with higher opacity
   - Not exposed to Tailwind (custom CSS variables only)

**Border Radius System** (lines 40-43, 47-48 in globals.css):
- `--radius` base value: 1rem (16px) - More pronounced and modern
- `--radius-sm`: base - 4px = 12px
- `--radius-md`: base - 2px = 14px
- `--radius-lg`: base value = 16px
- `--radius-xl`: base + 4px = 20px

### Dark Mode Implementation

**Custom Variant** (line 4 in globals.css):
```css
@custom-variant dark (&:is(.dark *));
```
This creates a `dark:` variant that applies when any ancestor has the `.dark` class, enabling descendant-based dark mode toggling.

**Dark Mode Color Adjustments:**
- Background shifts from near-white to near-black with blue tints
- Primary blue brightens for better contrast on dark backgrounds
- Coral accent maintains vibrancy with adjusted lightness
- Borders and inputs use more saturated blues in dark mode
- Shadows use darker blues with higher opacity

**Usage Pattern:**
```tsx
<div className="bg-background dark:bg-background">
  <p className="text-foreground dark:text-foreground">Text</p>
</div>
```
The CSS variables automatically adjust based on `.dark` class presence on ancestors.

### Font Configuration

**Font Loading** (lines 5-13 in layout.tsx):
- `Geist` (sans-serif) loaded with CSS variable `--font-geist-sans`
- `Geist_Mono` (monospace) loaded with CSS variable `--font-geist-mono`
- Both fonts use `["latin"]` subset for optimal performance

**Theme Integration** (lines 9-10 in globals.css):
- `--font-sans` mapped to `--font-geist-sans`
- `--font-mono` mapped to `--font-geist-mono`
- Accessible via Tailwind classes: `font-sans`, `font-mono`

**Application** (line 28 in layout.tsx):
```tsx
<body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
```
Variables injected at body level with `antialiased` for smooth font rendering.

### Tailwind v4 Configuration

**PostCSS Integration:**
Tailwind v4 uses `@import "tailwindcss"` instead of traditional config files. PostCSS processes this directive to generate utility classes.

**Animation Plugin** (line 2 in globals.css):
```css
@import "tw-animate-css";
```
Provides animation utilities for shadcn/ui components.

**Theme Mapping** (lines 6-44 in globals.css):
The `@theme inline` block connects CSS variables to Tailwind:
- `--color-*` properties enable `bg-background`, `text-foreground`, `text-primary`, etc.
- `--font-*` properties enable `font-sans`, `font-mono`
- `--radius-*` properties enable `rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`

**Note on Shadows:**
Shadow variables (`--shadow-*`) are exposed as custom Tailwind utilities in the `@layer utilities` block.

### Base Layer Styles

**Global Defaults** (lines 177-183 in globals.css):
```css
@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground antialiased;
  }
}
```
- All elements use `border-border` (blue-tinted) color and `ring` (coral) focus outline with 50% opacity
- Body applies background and text colors from theme variables with antialiased font rendering

### Custom Utility Classes

**Shadow Utilities** (lines 187-202 in globals.css):
- `.shadow-custom-sm`, `.shadow-custom`, `.shadow-custom-md`, `.shadow-custom-lg` - Blue-tinted shadow utilities
- `.shadow-coral` - Coral-tinted shadow for accent elements

**Glassmorphism Effect** (lines 204-213 in globals.css):
- `.glass` - Frosted glass effect with blue tint, backdrop blur, and semi-transparent background
- Automatically adjusts for dark mode with `.dark .glass`

**Gradient Backgrounds** (lines 215-224 in globals.css):
- `.bg-gradient-blue` - Blue gradient (ocean blue to purple blue)
- `.bg-gradient-coral` - Coral gradient (vibrant to warm coral)
- `.bg-gradient-mixed` - Mixed gradient (ocean blue to coral)

**Custom Border Radius** (lines 226-235 in globals.css):
- `.rounded-custom` - Applies base radius (16px)
- `.rounded-custom-lg` - Applies large radius
- `.rounded-custom-xl` - Applies extra large radius (20px)

**Animation Utilities** (lines 237-252 in globals.css):
- `.transition-custom` - Smooth 0.3s transition with custom easing
- `.transition-shadow` - Dedicated shadow transition
- `.hover-lift` - Hover effect with upward translation and shadow enhancement

## Configuration

**Environment Variables:**
None required for styling system.

**PostCSS Configuration:**
```javascript
// postcss.config.mjs
export default {
  plugins: {
    tailwindcss: {},
  },
};
```

**shadcn/ui Integration:**
The `components.json` file references these color tokens for component generation. All shadcn/ui components automatically inherit the blue and coral theme system.

## Usage Example

```typescript
// Using blue and coral semantic colors
<div className="bg-card text-card-foreground rounded-lg">
  <button className="bg-primary text-primary-foreground hover:bg-primary/90">
    Ocean Blue Primary Action
  </button>
  <button className="bg-accent text-accent-foreground">
    Coral Accent Action
  </button>
  <button className="bg-secondary text-secondary-foreground">
    Soft Blue Secondary Action
  </button>
</div>

// Dark mode with custom variant
<div className="bg-background dark:bg-background">
  <p className="text-muted-foreground dark:text-muted-foreground">
    Blue-gray muted text that automatically adjusts based on .dark class
  </p>
</div>

// Typography with Geist fonts
<h1 className="font-sans text-4xl">Heading in Geist Sans</h1>
<code className="font-mono">Code in Geist Mono</code>

// Chart colors for data visualization (blues and corals)
<div className="flex gap-2">
  <div className="bg-chart-1 h-20 w-20" /> {/* Ocean Blue */}
  <div className="bg-chart-2 h-20 w-20" /> {/* Coral */}
  <div className="bg-chart-3 h-20 w-20" /> {/* Purple Blue */}
  <div className="bg-chart-4 h-20 w-20" /> {/* Warm Coral */}
  <div className="bg-chart-5 h-20 w-20" /> {/* Cool Blue */}
</div>

// Border radius variants (generous, modern sizing)
<div className="rounded-sm">Small radius (12px)</div>
<div className="rounded-md">Medium radius (14px)</div>
<div className="rounded-lg">Large radius (16px)</div>
<div className="rounded-xl">Extra large radius (20px)</div>

// Custom shadow utilities with blue tints
<div className="shadow-custom-sm">Small shadow</div>
<div className="shadow-custom">Default shadow</div>
<div className="shadow-custom-md">Medium shadow</div>
<div className="shadow-custom-lg">Large shadow</div>
<div className="shadow-coral">Coral accent shadow</div>

// Glassmorphism effect (auto-adjusts for dark mode)
<div className="glass p-6 rounded-lg">
  Frosted glass card with blue tint and backdrop blur
</div>

// Gradient backgrounds
<div className="bg-gradient-blue text-white p-8">Ocean to Purple Blue</div>
<div className="bg-gradient-coral text-white p-8">Vibrant Coral Gradient</div>
<div className="bg-gradient-mixed text-white p-8">Blue to Coral Mix</div>

// Hover lift effect with shadow
<button className="hover-lift bg-primary text-primary-foreground p-4 rounded-lg">
  Lifts on hover with enhanced shadow
</button>

// Custom transitions
<div className="transition-custom hover:bg-accent">Smooth transition</div>
<div className="transition-shadow shadow-custom hover:shadow-custom-lg">
  Shadow transition
</div>

// Focus states with coral ring
<input className="border-input focus:outline-none focus:ring-2 focus:ring-ring" />
```

## Testing

**Manual test - Light mode:**
1. Open application without `.dark` class on any ancestor
2. Verify background has subtle blue tint (`oklch(0.98 0.005 240)`)
3. Verify text is dark with slight blue tint (`oklch(0.2 0.02 250)`)
4. Verify primary buttons use rich ocean blue (`oklch(0.55 0.18 240)`)
5. Verify accent elements use vibrant coral (`oklch(0.75 0.15 25)`)
6. Verify focus rings use coral color

**Manual test - Dark mode:**
1. Add `.dark` class to `<html>` or `<body>` element
2. Verify background is dark with blue tint (`oklch(0.15 0.02 250)`)
3. Verify text is near-white (`oklch(0.95 0.01 240)`)
4. Verify primary buttons use bright ocean blue (`oklch(0.65 0.2 240)`)
5. Verify accent elements use bright coral (`oklch(0.7 0.18 25)`)
6. Verify cards have deep blue tint (`oklch(0.2 0.03 245)`)

**Manual test - Font loading:**
1. Open browser DevTools Network tab
2. Verify Geist Sans and Geist Mono fonts are loaded
3. Inspect elements with `font-sans` and `font-mono` classes
4. Verify computed font-family matches Geist fonts

**Manual test - Shadow utilities:**
1. Apply `shadow-custom-md` class to an element
2. Verify shadow has subtle blue tint in light mode
3. Toggle to dark mode and verify shadow uses darker blue with higher opacity
4. Apply `shadow-coral` class and verify coral-tinted shadow
5. Test `hover-lift` class and verify shadow enhances on hover

**Manual test - Glassmorphism:**
1. Apply `glass` class to a card element
2. Verify semi-transparent background with blue tint
3. Verify backdrop blur effect works
4. Toggle to dark mode and verify glass effect adjusts to darker background
5. Verify border has appropriate transparency

**Manual test - Gradient backgrounds:**
1. Apply `bg-gradient-blue` and verify smooth blue gradient
2. Apply `bg-gradient-coral` and verify coral gradient
3. Apply `bg-gradient-mixed` and verify blue-to-coral transition
4. Verify gradients maintain sufficient contrast for white text

**Manual test - Custom animations:**
1. Apply `hover-lift` to a button and verify 2px upward translation on hover
2. Apply `transition-custom` and verify smooth 0.3s transitions
3. Apply `transition-shadow` and verify shadow changes smoothly
4. Verify easing curve feels natural (cubic-bezier)

**Expected behavior:**
- All colors maintain accessible contrast ratios
- Blue and coral palette creates cohesive, modern aesthetic
- Dark mode toggles smoothly when `.dark` class is added/removed
- Fonts load without layout shift (font-display: swap)
- Border radius values are noticeably generous (16px base)
- Chart colors are visually distinct in both themes
- Shadows have subtle color tints matching the theme
- Custom utilities work consistently across light and dark modes
- Animations use hardware acceleration and feel smooth
- Glassmorphism effect provides visual depth without compromising readability

## Related Documentation
- shadcn/ui Configuration: `components.json`
- PostCSS Setup: `postcss.config.mjs`
- Next.js Font Optimization: `src/app/layout.tsx`
- Tailwind v4 Documentation: https://tailwindcss.com/docs/v4-beta
- OKLCH Color Format: https://oklch.com
