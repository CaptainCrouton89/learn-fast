# Dashboard Components

Client-side dashboard UI components (folder organization + course management).

## Component Patterns

**Folder Organization** (see `.docs/features/folder-organization-spec.md`):
- `folder-sidebar.tsx` - Tree navigation (recursive FolderItem components)
- `folder-breadcrumb.tsx` - Current path display
- `folder-selector.tsx` - Move/organize dialog picker
- `create-folder-dialog.tsx` - New folder creation
- All use SWR hooks from `@/lib/swr/hooks.ts`

**Course Management**:
- `course-card.tsx` - Individual course display + actions
- `move-course-dialog.tsx` - Relocate course to folder
- `delete-course-dialog.tsx` - Confirm deletion with cascade warning

**Dialog Pattern**:
- All dialogs use shadcn/ui Dialog + Form components
- State: `open` prop + `onOpenChange` callback
- Data mutations via SWR hooks (`useFolders`, `useCreateFolder`, etc.)
- Optimistic updates handled by SWR revalidation

## Data Flow

1. `page.tsx` fetches data via SWR hooks
2. Pass data + callbacks to presentation components
3. Dialogs trigger mutations → SWR auto-revalidates
4. No manual state sync (SWR cache is source of truth)

## Imports

- UI: `@/components/ui/*` (shadcn/ui)
- Data: `@/lib/swr/hooks.ts` (never raw fetch in components)
- Types: `@/types/folder.ts`, `@/types/course.ts`
- Supabase: `@/utils/supabase/client.ts` (client components only)
