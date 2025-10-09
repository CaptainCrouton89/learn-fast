# shadcn/ui Component Library

## Overview
shadcn/ui is a collection of re-usable components built on Radix UI primitives with Tailwind CSS styling. Components are installed directly into the project source code, providing full ownership and customization while maintaining consistency through a shared configuration and theming system.

## User Perspective
Developers can quickly build accessible, professional UIs by importing pre-built components from `@/components/ui/*`. Each component follows consistent patterns for styling, theming, and composition. Dark mode is fully supported through CSS variables that automatically adapt when the `.dark` class is applied to the document root.

## Data Flow
1. Developer adds component via CLI: `npx shadcn@latest add [component-name]`
2. Component files are copied to `src/components/ui/` directory
3. Component imports Radix UI primitives and applies Tailwind classes using the `cn()` utility
4. Theme CSS variables from `globals.css` provide consistent colors across all components
5. Components render with full accessibility features from Radix UI + custom styling

## Implementation

### Key Files
- `components.json` - shadcn/ui configuration (style, paths, aliases)
- `src/lib/utils.ts` - Core `cn()` utility for className merging
- `src/components/ui/` - All installed component modules
- `src/app/globals.css` - Theme system with CSS variables for light/dark modes

### Configuration
The `components.json` file defines the entire shadcn/ui setup:

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/app/globals.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "iconLibrary": "lucide",
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  }
}
```

**Key settings:**
- `style: "new-york"` - Uses the New York design variant (cleaner, more modern)
- `rsc: true` - Components are React Server Component compatible
- `cssVariables: true` - Theming via CSS custom properties
- `iconLibrary: "lucide"` - All icons from lucide-react package
- `baseColor: "neutral"` - Neutral color palette foundation

### Theme System
The theme is defined entirely through CSS variables in `src/app/globals.css`:

**Color variables:**
- `--background` / `--foreground` - Page background and primary text
- `--card` / `--card-foreground` - Card backgrounds and text
- `--primary` / `--primary-foreground` - Primary action colors (buttons, links)
- `--secondary` / `--secondary-foreground` - Secondary UI elements
- `--muted` / `--muted-foreground` - Subdued backgrounds and text
- `--accent` / `--accent-foreground` - Accent highlights
- `--destructive` - Destructive actions (delete, error states)
- `--border` / `--input` / `--ring` - Border, input, and focus ring colors
- `--chart-1` through `--chart-5` - Chart visualization colors
- `--sidebar-*` - Sidebar-specific theme variables

**Custom design tokens:**
```css
:root {
  /* Border radius scale */
  --radius: 1rem;
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);

  /* Custom shadows with blue tints */
  --shadow-sm: 0 1px 2px 0 oklch(0.6 0.08 240 / 0.05);
  --shadow: 0 2px 8px -2px oklch(0.5 0.1 240 / 0.1), 0 4px 12px -2px oklch(0.6 0.08 240 / 0.06);
  --shadow-md: 0 4px 16px -4px oklch(0.5 0.12 240 / 0.12), 0 8px 24px -4px oklch(0.6 0.08 240 / 0.08);
  --shadow-lg: 0 10px 32px -8px oklch(0.5 0.12 240 / 0.14), 0 20px 48px -8px oklch(0.6 0.08 240 / 0.1);
  --shadow-coral: 0 4px 20px -4px oklch(0.7 0.15 25 / 0.2);

  /* Blue and Coral color palette */
  --primary: oklch(0.55 0.18 240);
  --accent: oklch(0.75 0.15 25);
}
```

**Color space:**
All colors use OKLCH format for perceptual uniformity:
- `oklch(lightness chroma hue / alpha)`
- Lightness: 0 (black) to 1 (white)
- Chroma: 0 (grayscale) to ~0.4 (vibrant)
- Hue: 0-360 degrees

### Dark Mode Support
Dark mode is implemented via the `.dark` class on the document root:

```css
.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.205 0 0);
  --primary: oklch(0.922 0 0);
  /* ... all color variables redefined for dark mode */
}
```

The `@custom-variant dark` directive enables Tailwind's `dark:` variant:
```css
@custom-variant dark (&:is(.dark *));
```

To enable dark mode, add the `dark` class to the `<html>` or `<body>` element. The project includes `next-themes` for automatic theme management.

### The `cn()` Utility
Core utility in `src/lib/utils.ts` for merging Tailwind classes:

```typescript
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

**Purpose:**
- `clsx` - Conditionally joins classNames together
- `twMerge` - Intelligently merges Tailwind classes, resolving conflicts

**Usage pattern:**
```typescript
<Button className={cn("bg-primary", isActive && "bg-accent", className)} />
```

This allows components to accept custom `className` props while maintaining default styles and conditional logic.

### Component Patterns

**1. Variant-based components (Button, Badge):**
Uses `class-variance-authority` for typed variant systems:

```typescript
import { cva, type VariantProps } from "class-variance-authority"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 ...", // base styles
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-white hover:bg-destructive/90",
        outline: "border bg-background shadow-xs hover:bg-accent",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md gap-1.5 px-3",
        lg: "h-10 rounded-md px-6",
        icon: "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & {
  asChild?: boolean
}) {
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}
```

**2. Composite components (Card):**
Multiple sub-components that work together:

```typescript
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm",
        className
      )}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("@container/card-header grid ...", className)}
      {...props}
    />
  )
}

// CardTitle, CardDescription, CardContent, CardFooter, CardAction...
```

**3. Form components with react-hook-form integration:**
Context-based form field management:

```typescript
import { FormProvider, useFormContext } from "react-hook-form"

const Form = FormProvider

const FormField = <TFieldValues, TName>({
  ...props
}: ControllerProps<TFieldValues, TName>) => {
  return (
    <FormFieldContext.Provider value={{ name: props.name }}>
      <Controller {...props} />
    </FormFieldContext.Provider>
  )
}

function FormItem({ className, ...props }: React.ComponentProps<"div">) {
  const id = React.useId()
  return (
    <FormItemContext.Provider value={{ id }}>
      <div className={cn("grid gap-2", className)} {...props} />
    </FormItemContext.Provider>
  )
}
```

**4. Radix UI wrapper pattern:**
All interactive components wrap Radix UI primitives:

```typescript
import * as React from "react"
import * as RadixPrimitive from "@radix-ui/react-[component]"
import { cn } from "@/lib/utils"

function Component({ className, ...props }: ComponentProps) {
  return (
    <RadixPrimitive.Root
      className={cn("tailwind classes", className)}
      {...props}
    />
  )
}
```

### Installed Components

**Form controls:**
- `button` - Primary UI actions with variants (default, destructive, outline, ghost, link)
- `input` - Text input fields
- `textarea` - Multi-line text input
- `label` - Form field labels
- `checkbox` - Boolean checkbox input
- `radio-group` - Single-choice radio buttons
- `switch` - Toggle switch control
- `select` - Dropdown selection
- `slider` - Numeric range slider
- `form` - react-hook-form integration wrapper

**Layout:**
- `card` - Container with header, content, footer sections
- `separator` - Visual divider line
- `aspect-ratio` - Maintain aspect ratio containers
- `resizable` - Resizable panel layouts
- `scroll-area` - Custom scrollable regions
- `sidebar` - Application sidebar navigation

**Overlays:**
- `dialog` - Modal dialog windows
- `alert-dialog` - Confirmation dialogs
- `sheet` - Slide-out side panels
- `popover` - Floating content containers
- `hover-card` - Hover-triggered cards
- `tooltip` - Hover tooltips
- `drawer` - Mobile-first bottom sheet

**Navigation:**
- `tabs` - Tabbed content sections
- `accordion` - Collapsible content panels
- `collapsible` - Single collapsible section
- `navigation-menu` - Complex navigation menus
- `menubar` - Desktop-style menu bar
- `dropdown-menu` - Dropdown action menus
- `context-menu` - Right-click context menus
- `breadcrumb` - Breadcrumb navigation
- `pagination` - Page navigation controls
- `command` - Command palette (⌘K style)

**Feedback:**
- `alert` - Inline alert messages
- `badge` - Status badges and labels
- `progress` - Progress bars
- `skeleton` - Loading state placeholders
- `sonner` - Toast notifications
- `avatar` - User avatar images

**Data display:**
- `table` - Structured data tables
- `calendar` - Date picker calendar
- `chart` - Recharts integration wrapper
- `carousel` - Image/content carousels
- `toggle` - Toggle button states

## Usage Example

```typescript
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function LoginCard() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Welcome back</CardTitle>
        <CardDescription>Enter your credentials to continue</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" placeholder="you@example.com" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" />
        </div>
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button variant="ghost">Cancel</Button>
        <Button>Sign In</Button>
      </CardFooter>
    </Card>
  )
}
```

**Form with validation:**
```typescript
"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

const formSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})

export function LoginForm() {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
  })

  async function onSubmit(values: z.infer<typeof formSchema>) {
    console.log(values)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input type="email" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <Input type="password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Submit</Button>
      </form>
    </Form>
  )
}
```

**Using `cn()` for conditional styling:**
```typescript
import { cn } from "@/lib/utils"

function StatusBadge({ status }: { status: "active" | "inactive" }) {
  return (
    <div
      className={cn(
        "px-2 py-1 rounded-md text-sm font-medium",
        status === "active" && "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100",
        status === "inactive" && "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100"
      )}
    >
      {status}
    </div>
  )
}
```

## Testing

**Manual test:**
1. Add a new component: `npx shadcn@latest add dialog`
2. Import and use in a test page
3. Verify component renders with correct styling
4. Toggle dark mode (add `.dark` class to `<html>`) and verify dark theme applies
5. Test accessibility with keyboard navigation and screen readers

**Expected behavior:**
- Components render with consistent spacing, colors, and typography
- Dark mode switches instantly when `.dark` class is toggled
- All interactive components are keyboard accessible
- Focus rings appear on keyboard navigation
- Variants apply correct styling
- Custom `className` props merge correctly with default styles

## Adding New Components

```bash
npx shadcn@latest add [component-name]
```

Components are copied directly to `src/components/ui/[component-name].tsx` where they can be customized. The CLI respects aliases defined in `components.json`.

**Examples:**
```bash
npx shadcn@latest add button
npx shadcn@latest add card dialog toast
```

## Related Documentation
- Official docs: https://ui.shadcn.com
- Radix UI primitives: https://www.radix-ui.com
- Tailwind CSS v4: https://tailwindcss.com
- Class Variance Authority: https://cva.style
- next-themes: https://github.com/pacocoursey/next-themes
