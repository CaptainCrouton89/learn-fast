import { z } from "zod";

// Folder interface for flat representation
export interface Folder {
  path: string;          // "/programming/web-dev"
  name: string;          // "Web Dev"
  parentPath: string;    // "/programming"
  courseCount: number;   // Calculated from courses table
  depth: number;         // Number of levels (0 = root, max 3)
}

// Hierarchical folder tree structure
export interface FolderTree {
  path: string;
  name: string;
  courseCount: number;
  depth: number;
  children: FolderTree[];
}

// Validation schemas
export const FolderNameSchema = z.string()
  .min(1, "Folder name is required")
  .max(50, "Folder name must be 50 characters or less")
  .regex(/^[a-zA-Z0-9\s\-_]+$/, "Folder name can only contain letters, numbers, spaces, hyphens, and underscores");

export const FolderPathSchema = z.string()
  .refine((path) => path.startsWith("/"), "Path must start with /")
  .refine((path) => path === "/" || !path.endsWith("/"), "Path cannot end with / (except root)")
  .refine((path) => !path.includes("//"), "Path cannot contain //")
  .refine((path) => !path.includes("/.") && !path.includes("../"), "Path cannot contain . or .. segments")
  .refine((path) => {
    const depth = path === "/" ? 0 : path.split("/").length - 1;
    return depth <= 3;
  }, "Maximum folder depth is 3 levels");

// Request schemas
export const CreateFolderRequestSchema = z.object({
  name: FolderNameSchema,
  parentPath: FolderPathSchema,
});

export const DeleteFolderRequestSchema = z.object({
  path: FolderPathSchema,
});

export const MoveCourseRequestSchema = z.object({
  directoryPath: FolderPathSchema,
});

// Response schemas
export const FolderResponseSchema = z.object({
  data: z.object({
    path: z.string(),
    name: z.string(),
    parentPath: z.string(),
    courseCount: z.number(),
    depth: z.number(),
  }),
});

export const FolderTreeResponseSchema = z.object({
  data: z.array(z.object({
    path: z.string(),
    name: z.string(),
    courseCount: z.number(),
    depth: z.number(),
    children: z.array(z.any()).optional(), // Recursive type, use z.any() for simplicity
  })),
});

export const DeleteFolderResponseSchema = z.object({
  message: z.string(),
  deletedCount: z.number(),
});

// Type exports
export type CreateFolderRequest = z.infer<typeof CreateFolderRequestSchema>;
export type DeleteFolderRequest = z.infer<typeof DeleteFolderRequestSchema>;
export type MoveCourseRequest = z.infer<typeof MoveCourseRequestSchema>;
export type FolderResponse = z.infer<typeof FolderResponseSchema>;
export type FolderTreeResponse = z.infer<typeof FolderTreeResponseSchema>;
export type DeleteFolderResponse = z.infer<typeof DeleteFolderResponseSchema>;

// Utility functions
export function buildFolderPath(parentPath: string, folderName: string): string {
  if (parentPath === "/") {
    return `/${folderName}`;
  }
  return `${parentPath}/${folderName}`;
}

export function getFolderName(path: string): string {
  if (path === "/") return "Root";
  return path.split("/").pop() || "";
}

export function getParentPath(path: string): string {
  if (path === "/") return "";
  const parts = path.split("/");
  parts.pop();
  return parts.join("/") || "/";
}

export function getFolderDepth(path: string): number {
  if (path === "/") return 0;
  return path.split("/").length - 1;
}

export function buildFolderTree(folders: Folder[]): FolderTree[] {
  const folderMap = new Map<string, FolderTree>();

  // Initialize all folders
  folders.forEach(folder => {
    folderMap.set(folder.path, {
      path: folder.path,
      name: folder.name,
      courseCount: folder.courseCount,
      depth: folder.depth,
      children: [],
    });
  });

  const roots: FolderTree[] = [];

  // Build tree structure
  folders.forEach(folder => {
    const folderNode = folderMap.get(folder.path)!;

    if (folder.parentPath === "" || folder.parentPath === "/") {
      // Root level folder
      roots.push(folderNode);
    } else {
      // Child folder
      const parent = folderMap.get(folder.parentPath);
      if (parent) {
        parent.children.push(folderNode);
      }
    }
  });

  // Sort children by name
  const sortChildren = (node: FolderTree) => {
    node.children.sort((a, b) => a.name.localeCompare(b.name));
    node.children.forEach(sortChildren);
  };

  roots.forEach(sortChildren);
  roots.sort((a, b) => a.name.localeCompare(b.name));

  return roots;
}