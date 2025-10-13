# UI Patterns Investigation for Voice Recording Feature

## Icon Import Patterns

### Standard lucide-react Usage
```typescript
// Common pattern across components
import { IconName } from "lucide-react";

// Examples from codebase:
import { Loader2, AlertCircle } from "lucide-react"; // learning-canvas.tsx:7
import { Mic, MicOff, Square } from "lucide-react"; // Potential microphone icons
import { Play, Pause, Volume2 } from "lucide-react"; // Audio-related icons
```

### Icon Categories Found
- **Loading states**: `Loader2` (with `animate-spin`)
- **Navigation**: `ArrowLeft`, `ArrowRight`, `ChevronDown`, `ChevronRight`
- **Actions**: `Play`, `Trash2`, `Send`, `Plus`, `Search`
- **Interface**: `Menu`, `X`, `MoreVertical`, `Home`, `Folder`
- **Status**: `AlertTriangle`, `Check`, `AlertCircle`

### Microphone Icon Recommendations
```typescript
// Recommended icons for voice feature:
import { Mic, MicOff, Square, Play, Pause } from "lucide-react";
// Mic - for recording state
// MicOff - for muted/disabled state
// Square - for stop recording
// Play/Pause - for playback controls
```

## Button Styling Patterns

### shadcn/ui Button Component Variants
**File**: `src/components/ui/button.tsx`

#### Size Variants
```typescript
size: {
  default: "h-9 px-4 py-2 has-[>svg]:px-3",
  sm: "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
  lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
  icon: "size-9",           // Perfect for microphone button
  "icon-sm": "size-8",      // Compact microphone button
  "icon-lg": "size-10",     // Larger microphone button
}
```

#### Style Variants
```typescript
variant: {
  default: "bg-primary text-primary-foreground hover:bg-primary/90",
  destructive: "bg-destructive text-white hover:bg-destructive/90",
  outline: "border bg-background shadow-xs hover:bg-accent",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  ghost: "hover:bg-accent hover:text-accent-foreground",      // Minimal style
  link: "text-primary underline-offset-4 hover:underline",
}
```

### Icon Button Usage Examples
```typescript
// Icon-only button pattern from codebase:
<Button variant="ghost" size="icon">
  <Loader2 className="h-4 w-4 animate-spin" />
</Button>

// Icon with text pattern:
<Button variant="default" size="sm">
  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
  Evaluating...
</Button>
```

### SVG Sizing Convention
```typescript
// Standard icon sizing from button.tsx:
"[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4"

// Manual sizing patterns found:
className="h-4 w-4"      // Standard small icons
className="h-8 w-8"      // Medium icons for loading states
className="h-12 w-12"    // Large icons for primary actions
```

## Animation & Loading State Patterns

### Tailwind Animation Classes
```typescript
// Spinner animation (most common):
"animate-spin"           // Used with Loader2 icon

// Pulse animation:
"animate-pulse"          // Found in skeleton.tsx and message-stream.tsx
"animate-pulse delay-1000" // With delay for gradient orbs

// Context usage:
<Loader2 className="h-4 w-4 mr-2 animate-spin" />
<div className="bg-accent animate-pulse rounded-md" />
```

### Loading State Patterns
```typescript
// Button loading state pattern:
{isSubmitting ? (
  <>
    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
    Evaluating...
  </>
) : (
  "Submit Answer"
)}

// Component loading pattern:
{isLoading && (
  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
)}
```

### Recording State Animation Recommendations
```typescript
// For recording indicator:
"animate-pulse"                    // Gentle pulsing
"animate-ping"                     // Ring expanding effect
"animate-bounce"                   // Attention-grabbing
"bg-red-500 animate-pulse"         // Red pulsing for recording
"border-2 border-red-500 animate-ping" // Red ring pulse
```

## Accessibility Patterns

### ARIA Labels & Descriptions
```typescript
// Pattern from sidebar.tsx:289:
aria-label="Toggle Sidebar"

// Pattern from breadcrumb.tsx:8:
aria-label="breadcrumb"

// Pattern from pagination.tsx:74:
aria-label="Go to previous page"

// Pattern from form.tsx:114:
aria-describedby={!formFieldState.invalid ? descriptionId : `${descriptionId} ${errorId}`}
```

### Role Attributes
```typescript
// Common role patterns:
role="combobox"           // folder-selector.tsx:88
role="navigation"         // pagination.tsx:14
role="region"             // carousel.tsx:124
role="button"             // For custom interactive elements
role="alert"              // alert.tsx:30 for status messages
```

### Keyboard Navigation
```typescript
// Pattern from learning-canvas.tsx:948:
onKeyDown={(e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    // Handle action
  }
}}

// Pattern from context-menu.tsx:188:
onKeyDown={handleKeyDown}

// Pattern from sidebar.tsx:290:
tabIndex={-1}  // Remove from tab order when appropriate
```

### Focus Management
```typescript
// Button component includes focus styles:
"focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"

// Focus patterns for interactive elements:
"outline-none focus-visible:ring-2 focus-visible:ring-ring"
```

## Recommended Voice Recording Button Implementation

### Component Structure
```typescript
interface VoiceRecordingButtonProps {
  isRecording: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  disabled?: boolean;
  className?: string;
}

// Implementation pattern:
<Button
  variant="ghost"
  size="icon"
  onClick={isRecording ? onStopRecording : onStartRecording}
  disabled={disabled}
  aria-label={isRecording ? "Stop recording" : "Start voice recording"}
  aria-pressed={isRecording}
  className={cn(
    "transition-all duration-200",
    isRecording && "bg-red-500 hover:bg-red-600 text-white animate-pulse",
    className
  )}
>
  {isRecording ? (
    <Square className="h-4 w-4" />
  ) : (
    <Mic className="h-4 w-4" />
  )}
</Button>
```

### Visual State Design
```typescript
// Idle state:
variant="ghost" + <Mic className="h-4 w-4" />

// Recording state:
className="bg-red-500 hover:bg-red-600 text-white animate-pulse"
+ <Square className="h-4 w-4" />

// Disabled state:
disabled={true} + opacity-50 (automatic from button.tsx)

// Loading/processing state:
<Loader2 className="h-4 w-4 animate-spin" />
```

### Accessibility Implementation
```typescript
// Required ARIA attributes:
aria-label={isRecording ? "Stop recording" : "Start voice recording"}
aria-pressed={isRecording}  // Toggle button state
role="button"               // Explicit role if not using Button component

// Keyboard support:
onKeyDown={(e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    isRecording ? onStopRecording() : onStartRecording();
  }
}}

// Focus management:
// Button component automatically includes proper focus styles
```

## Summary

- **Icons**: Use `Mic`, `MicOff`, `Square` from lucide-react with standard `h-4 w-4` sizing
- **Button**: Use `variant="ghost" size="icon"` for minimal microphone button
- **Animation**: Use `animate-pulse` for recording state, `bg-red-500` for visual feedback
- **Accessibility**: Include `aria-label`, `aria-pressed`, and keyboard navigation support
- **Loading**: Follow existing `Loader2 + animate-spin` pattern for processing states