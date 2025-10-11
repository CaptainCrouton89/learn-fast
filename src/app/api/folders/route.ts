import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { shouldBypassAuth, getDevUser } from "@/lib/auth/dev-auth";
import {
  CreateFolderRequestSchema,
  DeleteFolderRequestSchema,
  buildFolderTree,
  buildFolderPath,
  getFolderName,
  getParentPath,
  getFolderDepth,
  type Folder
} from "@/types/folder";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Check authentication
    let user;

    if (shouldBypassAuth()) {
      user = getDevUser();
    } else {
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

      if (authError || !authUser) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        );
      }
      user = authUser;
    }

    // Get all courses (including placeholders) to discover all folder paths
    const { data: allCourses, error: pathError } = await supabase
      .from("courses")
      .select("directory_path, name")
      .eq("user_id", user.id)
      .is("deleted_at", null);

    if (pathError) {
      console.error("Failed to fetch directory paths:", pathError);
      throw new Error("Failed to fetch folders");
    }

    // Count only non-placeholder courses per directory path
    const pathCountMap = new Map<string, number>();
    const allPaths = new Set<string>();

    allCourses.forEach(({ directory_path, name }) => {
      if (!directory_path) return; // Skip null paths

      // Track all paths (including empty folders with only placeholders)
      allPaths.add(directory_path);

      // Count only real courses (exclude placeholders)
      if (name !== "__FOLDER_PLACEHOLDER__") {
        const currentCount = pathCountMap.get(directory_path) || 0;
        pathCountMap.set(directory_path, currentCount + 1);
      }
    });

    // Build folder list from unique paths
    const folders: Folder[] = [];

    // Add all existing paths from courses
    allPaths.forEach(path => {

      // Also add all parent paths to ensure they exist in the tree
      let currentPath = path;
      while (currentPath !== "/" && currentPath !== "") {
        const parentPath = getParentPath(currentPath);
        if (parentPath && !allPaths.has(parentPath)) {
          allPaths.add(parentPath);
        }
        currentPath = parentPath;
      }
    });

    // Convert paths to Folder objects (exclude root path "/" and empty string since sidebar renders root separately)
    allPaths.forEach(path => {
      if (path !== "/" && path !== "") {
        folders.push({
          path,
          name: getFolderName(path),
          parentPath: getParentPath(path),
          courseCount: pathCountMap.get(path) || 0,
          depth: getFolderDepth(path),
        });
      }
    });

    // Build hierarchical tree structure
    const folderTree = buildFolderTree(folders);

    return NextResponse.json({
      data: folderTree,
    });

  } catch (error) {
    console.error("Get folders error:", error);

    if (error instanceof Error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Check authentication
    let user;

    if (shouldBypassAuth()) {
      user = getDevUser();
    } else {
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

      if (authError || !authUser) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        );
      }
      user = authUser;
    }

    // Parse and validate request body
    const body = await request.json();
    const validationResult = CreateFolderRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid request", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const { name, parentPath } = validationResult.data;
    const folderPath = buildFolderPath(parentPath, name);

    // Validate max depth
    const depth = getFolderDepth(folderPath);
    if (depth > 3) {
      return NextResponse.json(
        { error: "Maximum folder depth is 3 levels" },
        { status: 400 }
      );
    }

    // Check if parent path exists (if not root)
    if (parentPath !== "/") {
      const { data: parentCheck, error: parentError } = await supabase
        .from("courses")
        .select("directory_path")
        .eq("user_id", user.id)
        .eq("directory_path", parentPath)
        .is("deleted_at", null)
        .limit(1);

      if (parentError) {
        console.error("Failed to check parent path:", parentError);
        throw new Error("Failed to validate parent folder");
      }

      if (!parentCheck || parentCheck.length === 0) {
        return NextResponse.json(
          { error: "Parent folder does not exist" },
          { status: 400 }
        );
      }
    }

    // Check if folder already exists
    const { data: existingFolder, error: existingError } = await supabase
      .from("courses")
      .select("directory_path")
      .eq("user_id", user.id)
      .eq("directory_path", folderPath)
      .is("deleted_at", null)
      .limit(1);

    if (existingError) {
      console.error("Failed to check existing folder:", existingError);
      throw new Error("Failed to validate folder uniqueness");
    }

    if (existingFolder && existingFolder.length > 0) {
      return NextResponse.json(
        { error: "Folder already exists" },
        { status: 409 }
      );
    }

    // Check max folder limit (50 per user)
    const { data: allFolders, error: folderCountError } = await supabase
      .from("courses")
      .select("directory_path")
      .eq("user_id", user.id)
      .is("deleted_at", null);

    if (folderCountError) {
      console.error("Failed to count folders:", folderCountError);
      throw new Error("Failed to validate folder limit");
    }

    const uniquePaths = new Set(allFolders.map(f => f.directory_path));
    if (uniquePaths.size >= 50) {
      return NextResponse.json(
        { error: "Maximum of 50 folders per user allowed" },
        { status: 400 }
      );
    }

    // Create folder by inserting a placeholder course
    // This ensures the directory path exists in the database
    // Note: Placeholder is NOT deleted - it persists to keep empty folders visible
    const { data: placeholder, error: placeholderError } = await supabase
      .from("courses")
      .insert({
        user_id: user.id,
        name: `__FOLDER_PLACEHOLDER__`,
        description: "Placeholder for empty folder - do not delete manually",
        directory_path: folderPath,
        course_data: { concepts: [], "drawing-connections": [], metadata: { version: "1.0", generatedBy: "folder-creation", totalEstimatedHours: 0 } },
        metadata: {
          source_type: "description",
          sources: [],
          depth: "overview",
          estimated_hours: 0,
          generated_at: new Date().toISOString(),
        },
      })
      .select()
      .single();

    if (placeholderError) {
      console.error("Failed to create folder placeholder:", placeholderError);
      throw new Error("Failed to create folder");
    }

    // Return the created folder
    const folder: Folder = {
      path: folderPath,
      name,
      parentPath,
      courseCount: 0,
      depth,
    };

    return NextResponse.json({
      data: folder,
    });

  } catch (error) {
    console.error("Create folder error:", error);

    if (error instanceof Error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Check authentication
    let user;

    if (shouldBypassAuth()) {
      user = getDevUser();
    } else {
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

      if (authError || !authUser) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        );
      }
      user = authUser;
    }

    // Get path from query parameters
    const searchParams = request.nextUrl.searchParams;
    const path = searchParams.get("path");

    if (!path) {
      return NextResponse.json(
        { error: "Path parameter is required" },
        { status: 400 }
      );
    }

    const validationResult = DeleteFolderRequestSchema.safeParse({ path });

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid path", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    // Cannot delete root folder
    if (path === "/") {
      return NextResponse.json(
        { error: "Cannot delete root folder" },
        { status: 400 }
      );
    }

    // Count courses that will be deleted (folder and all subfolders)
    const { data: coursesToDelete, error: countError } = await supabase
      .from("courses")
      .select("id")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .or(`directory_path.eq.${path},directory_path.like.${path}/%`);

    if (countError) {
      console.error("Failed to count courses to delete:", countError);
      throw new Error("Failed to count courses for deletion");
    }

    const deleteCount = coursesToDelete.length;

    // Delete all courses in folder and subfolders (cascading delete)
    const { error: deleteError } = await supabase
      .from("courses")
      .update({ deleted_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .or(`directory_path.eq.${path},directory_path.like.${path}/%`);

    if (deleteError) {
      console.error("Failed to delete courses:", deleteError);
      throw new Error("Failed to delete folder");
    }

    return NextResponse.json({
      message: `Folder deleted successfully`,
      deletedCount: deleteCount,
    });

  } catch (error) {
    console.error("Delete folder error:", error);

    if (error instanceof Error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}