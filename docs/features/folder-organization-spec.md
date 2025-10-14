# Folder Organization Feature Specification

**Version:** 1.0
**Date:** 2025-10-11
**Status:** Approved for Implementation

## Overview

Add hierarchical folder organization to the dashboard, allowing users to group courses into folders. The database already supports this via the existing `directory_path` column in the `courses` table.

## User Flow

### Happy Path
1. User clicks "New Folder" button in dashboard
2. Dialog opens with folder name input
3. User types "Programming" and confirms
4. Folder appears in sidebar with (0) course count
5. User clicks folder to navigate into it
6. User creates new course inside folder (wizard pre-selects current folder)
7. User navigates back to root via breadcrumb
8. User sees "Programming (1)" folder in list
9. User moves existing course to folder via CourseCard → Move → Select Folder
10. Course disappears from previous location, appears in target folder

### Edge Cases
- **No folder**: Courses at root (`/`) shown in "All Courses" view
- **Delete folder with courses**: Deletes folder AND all courses within (with confirmation warning)
- **Empty folder**: Shows empty state "No courses yet. Create one or move existing courses here"
- **Duplicate folder names**: Prevented (check path uniqueness before creation)
- **Max depth reached**: Disable "New Folder" button with tooltip
- **Max folders**: Limit to 50 folders per user

## Technical Requirements

### Data Model

```typescript
// src/types/folder.ts (NEW)
export interface Folder {
  path: string;          // "/programming/web-dev"
  name: string;          // "Web Dev"
  parentPath: string;    // "/programming"
  courseCount: number;   // Calculated from courses table
  depth: number;         // Number of levels (0 = root, max 3)
}

export interface FolderTree {
  path: string;
  name: string;
  courseCount: number;
  depth: number;
  children: FolderTree[];
}

// Add to CourseCardProps
export interface CourseCardProps {
  // ... existing props
  directoryPath: string;
  onMove?: (courseId: string, newPath: string) => void;
}
```

### API Endpoints

**GET /api/folders**
- Returns: `{ data: FolderTree[] }`
- Lists all folders for current user (derived from `courses.directory_path`)
- Includes course counts
- Builds tree structure from flat paths

**POST /api/folders**
- Body: `{ name: string, parentPath: string }`
- Creates folder by creating a placeholder course (deleted immediately after folder creation)
- Validates: name format, max depth (3), max folders (50), parent exists
- Returns: `{ data: Folder }`

**DELETE /api/folders**
- Query: `?path=/programming`
- Deletes folder AND all courses within (cascading delete)
- Shows confirmation warning in UI
- Returns: `{ message: string, deletedCount: number }`

**PATCH /api/courses/[courseId]/move**
- Body: `{ directoryPath: string }`
- Updates `course.directory_path`
- Validates: target folder exists, path format
- Returns: `{ data: Course }`

### Database Operations

**Folder Storage:**
- No separate `folders` table - derived from `courses.directory_path`
- Root folder: `directory_path = '/'`
- Nested folders: `directory_path = '/programming/web-dev'`

**Queries:**
```sql
-- Get all unique folders for user
SELECT DISTINCT directory_path FROM courses WHERE user_id = $1;

-- Get course count per folder
SELECT directory_path, COUNT(*) FROM courses WHERE user_id = $1 GROUP BY directory_path;

-- Delete folder and all courses
DELETE FROM courses WHERE user_id = $1 AND (directory_path = $2 OR directory_path LIKE $2 || '/%');

-- Move course
UPDATE courses SET directory_path = $2 WHERE id = $1 AND user_id = $3;
```

### Validation Rules

- **Folder name**: 1-50 chars, alphanumeric + spaces + hyphens + underscores
- **Path depth**: Max 3 levels (count `/` separators, max 3)
- **Max folders**: 50 folders per user
- **Path format**: Must start with `/`, no trailing slash (except root), no `//`
- **Reserved names**: Cannot use `.`, `..`, or paths with `//`

### Performance

- **Folder list**: SWR cache with 5min stale time
- **Optimistic updates**: Move course updates UI immediately, reverts on error
- **Search**: Debounced 300ms, searches across ALL folders globally
- **Course count**: Calculated on-demand (not stored)

## UI Components

### New Components

**FolderSidebar** (`src/components/dashboard/folder-sidebar.tsx`)
- Shows folder tree with expand/collapse
- Displays course counts
- Highlights current folder
- "New Folder" button at top
- Keyboard navigation support

**CreateFolderDialog** (`src/components/dashboard/create-folder-dialog.tsx`)
- Input field for folder name
- Shows parent folder path
- Validation error display
- Create/Cancel buttons

**DeleteFolderDialog** (`src/components/dashboard/delete-folder-dialog.tsx`)
- Warning about deleting courses
- Shows course count that will be deleted
- Confirmation input (type folder name)
- Delete/Cancel buttons

**FolderBreadcrumb** (`src/components/dashboard/folder-breadcrumb.tsx`)
- Shows current path (Home / Programming / Web Dev)
- Clickable segments for navigation
- Uses shadcn/ui Breadcrumb component

### Modified Components

**Dashboard Page** (`src/app/(dashboard)/dashboard/page.tsx`)
- Add folder sidebar (left panel)
- Add breadcrumb navigation (above search)
- Filter courses by current folder path
- Pass `currentFolderPath` to CreateCourseWizard

**CourseCard** (`src/components/dashboard/course-card.tsx`)
- Add "Move to Folder" option in dropdown menu
- Show move dialog with folder tree selection
- Optimistic update on move

**CreateCourseWizard** (`src/components/courses/create-course-wizard.tsx`)
- Add folder selection dropdown (pre-selected based on current folder)
- Include `directoryPath` in generation request

## Implementation Plan

### Phase 1: Backend Foundation (Agent)
- [ ] Create folder types (`src/types/folder.ts`)
- [ ] Implement GET /api/folders endpoint
- [ ] Implement POST /api/folders endpoint
- [ ] Implement DELETE /api/folders endpoint
- [ ] Implement PATCH /api/courses/[courseId]/move endpoint
- [ ] Add SWR hooks for folders (`useFolders`, `useCreateFolder`, `useDeleteFolder`)

### Phase 2: Core UI Components (Agent)
- [ ] Build FolderSidebar component
- [ ] Build CreateFolderDialog component
- [ ] Build DeleteFolderDialog component
- [ ] Build FolderBreadcrumb component
- [ ] Build FolderSelector component (for move/create operations)

### Phase 3: Dashboard Integration (Agent)
- [ ] Integrate FolderSidebar into dashboard layout
- [ ] Add breadcrumb navigation
- [ ] Implement folder-based course filtering
- [ ] Add "New Folder" button to header
- [ ] Update CreateCourseWizard with folder selection

### Phase 4: Course Movement (Agent)
- [ ] Add "Move to Folder" to CourseCard dropdown
- [ ] Implement move dialog with folder tree
- [ ] Add optimistic updates for move operations
- [ ] Handle error states and rollbacks

### Phase 5: Testing & Validation
- [ ] Test folder creation (empty, nested, max depth)
- [ ] Test folder deletion (empty, with courses, with nested folders)
- [ ] Test course movement (between folders, to root)
- [ ] Test search across folders
- [ ] Test max folder limit
- [ ] Test breadcrumb navigation
- [ ] Test keyboard accessibility

## Success Criteria

- [x] User can create folders up to 3 levels deep
- [x] User can delete folders (deletes courses within)
- [x] User can move courses between folders via dropdown
- [x] Breadcrumb navigation shows current path
- [x] Folder tree shows accurate course counts
- [x] Global search works across all folders
- [x] Empty folders visible in tree
- [x] Course creation wizard pre-selects current folder
- [x] Max 50 folders per user enforced
- [x] All operations use optimistic updates

## Out of Scope (Future)

- Drag-and-drop course movement
- Folder colors/icons
- Folder renaming
- Folder-level statistics
- Bulk operations (move multiple courses)
- Sharing folders
- Folder templates
- Import/export folder structure

## Approved Decisions

1. **Folder deletion**: Cascading delete (deletes all courses within) ✅
2. **Default folder**: Pre-select current folder in course wizard ✅
3. **Search scope**: Global search across all folders ✅
4. **Folder limit**: Max 50 folders per user ✅
5. **Empty folders**: Show in tree (don't hide) ✅
