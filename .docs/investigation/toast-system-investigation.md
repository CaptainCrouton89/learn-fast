# Toast System Investigation

## Overview
The codebase uses **Sonner** as the toast notification library with a custom wrapper component for theming integration.

## Components

### Primary Toast Component
**File:** `src/components/ui/sonner.tsx` (lines 1-26)
```tsx
"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
```

### Global Setup
**File:** `src/app/(dashboard)/layout.tsx` (lines 3, 24)
```tsx
import { Toaster } from "sonner";

// In layout return:
<>
  {children}
  <Toaster />
</>
```

## Usage Patterns

### Standard Import
```tsx
import { toast } from "sonner";
```

### Toast Types and Examples

#### Success Messages
```tsx
// Simple success
toast.success("Course created successfully!");

// Success with dynamic content
toast.success(`Course moved to ${folderName}`);

// Folder creation
toast.success("Folder created successfully!");
```

#### Error Messages
```tsx
// Basic error handling
toast.error(
  error instanceof Error ? error.message : "Failed to create course"
);

// With fallback message
toast.error(
  error instanceof Error ? error.message : "Failed to move course"
);

// Simple error
toast.error("Failed to delete course");
```

#### Info Messages
```tsx
// Informational toast
toast.info("Course is already in this folder");
```

## Implementation Locations

### Files Using Toast
- `src/components/dashboard/move-course-dialog.tsx:27` - Move course operations
- `src/components/dashboard/create-folder-dialog.tsx:27` - Folder creation
- `src/components/courses/create-course-wizard.tsx:39` - Course generation
- `src/app/(dashboard)/dashboard/page.tsx:14` - Course deletion

### Common Use Cases Found
1. **Course Operations** (lines 86, 96 in create-course-wizard.tsx)
   - Success: Course creation completion
   - Error: Course generation failures

2. **Folder Management** (lines 54, 59 in create-folder-dialog.tsx)
   - Success: Folder creation
   - Error: Creation failures with error message extraction

3. **Course Movement** (lines 58, 70, 74 in move-course-dialog.tsx)
   - Info: Same location notification
   - Success: Move completion with target folder
   - Error: Move failures

4. **Course Deletion** (lines 55, 65 in dashboard/page.tsx)
   - Success: Deletion confirmation
   - Error: Deletion failures

## Recommended Error Handling Pattern

Based on the codebase patterns:

```tsx
import { toast } from "sonner";

// For async operations with try/catch
try {
  await someAsyncOperation();
  toast.success("Operation completed successfully!");
} catch (error) {
  console.error("Operation error:", error);
  toast.error(
    error instanceof Error ? error.message : "Operation failed"
  );
}

// For immediate feedback
toast.info("Processing...");

// For validation errors
if (validationFailed) {
  toast.error("Invalid input provided");
  return;
}
```

## Setup Requirements

1. **Global Toaster:** Already configured in dashboard layout
2. **Import:** `import { toast } from "sonner";`
3. **No additional setup needed** - ready to use in any component

## Notes
- Toaster is globally available in dashboard layout
- Uses next-themes integration for dark/light mode
- Custom CSS variables for consistent styling with shadcn/ui
- Error messages consistently extract message from Error instances with fallbacks