"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Folder,
  FolderOpen,
  Plus,
  ChevronRight,
  ChevronDown,
  Home
} from "lucide-react";
import { useFolders } from "@/lib/swr/hooks";
import { FolderTree } from "@/types/folder";
import { cn } from "@/lib/utils";

interface FolderSidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onCreateFolder: () => void;
  className?: string;
}

interface FolderNodeProps {
  folder: FolderTree;
  currentPath: string;
  onNavigate: (path: string) => void;
  level: number;
}

function FolderNode({ folder, currentPath, onNavigate, level }: FolderNodeProps) {
  const [isOpen, setIsOpen] = useState(
    currentPath.startsWith(folder.path) && folder.path !== currentPath
  );
  const hasChildren = folder.children.length > 0;
  const isActive = currentPath === folder.path;
  const isParentOfActive = currentPath.startsWith(folder.path + "/");

  return (
    <div>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <div
          className={cn(
            "flex items-center gap-2 rounded-md p-2 hover:bg-accent hover:text-accent-foreground cursor-pointer group",
            isActive && "bg-accent text-accent-foreground font-medium",
            level > 0 && "ml-4"
          )}
          style={{ paddingLeft: `${0.5 + level * 0.75}rem` }}
          onClick={() => onNavigate(folder.path)}
        >
          {hasChildren ? (
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-4 w-4 p-0"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(!isOpen);
                }}
              >
                {isOpen ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronRight className="h-3 w-3" />
                )}
              </Button>
            </CollapsibleTrigger>
          ) : (
            <div className="w-4" />
          )}

          {isActive || isParentOfActive ? (
            <FolderOpen className="h-4 w-4 text-primary" />
          ) : (
            <Folder className="h-4 w-4" />
          )}

          <span className="flex-1 truncate text-sm">{folder.name}</span>

          {folder.courseCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              {folder.courseCount}
            </Badge>
          )}
        </div>

        {hasChildren && (
          <CollapsibleContent className="space-y-1">
            {folder.children.map((child) => (
              <FolderNode
                key={child.path}
                folder={child}
                currentPath={currentPath}
                onNavigate={onNavigate}
                level={level + 1}
              />
            ))}
          </CollapsibleContent>
        )}
      </Collapsible>
    </div>
  );
}

function FolderSkeleton({ level = 0 }: { level?: number }) {
  return (
    <div
      className="flex items-center gap-2 p-2"
      style={{ paddingLeft: `${0.5 + level * 0.75}rem` }}
    >
      <Skeleton className="h-4 w-4" />
      <Skeleton className="h-4 w-4" />
      <Skeleton className="h-4 flex-1" />
      <Skeleton className="h-5 w-8 rounded-full" />
    </div>
  );
}

export function FolderSidebar({
  currentPath,
  onNavigate,
  onCreateFolder,
  className
}: FolderSidebarProps) {
  const { folders, isLoading, isError } = useFolders();

  return (
    <div className={cn("flex flex-col h-full bg-background border-r", className)}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <h2 className="font-semibold text-sm">Folders</h2>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={onCreateFolder}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {/* Root/All Courses - Must have unique key to prevent duplicate with folders */}
          <div
            key="__root__"
            className={cn(
              "flex items-center gap-2 rounded-md p-2 hover:bg-accent hover:text-accent-foreground cursor-pointer",
              currentPath === "/" && "bg-accent text-accent-foreground font-medium"
            )}
            onClick={() => onNavigate("/")}
          >
            <Home className="h-4 w-4" />
            <span className="flex-1 text-sm">All Courses</span>
          </div>

          {/* Loading state */}
          {isLoading && (
            <div className="space-y-1">
              {Array.from({ length: 3 }).map((_, i) => (
                <FolderSkeleton key={i} />
              ))}
            </div>
          )}

          {/* Error state */}
          {isError && (
            <div className="text-center py-4">
              <p className="text-sm text-muted-foreground">
                Failed to load folders
              </p>
            </div>
          )}

          {/* Folder tree */}
          {folders && folders.length > 0 && (
            <div className="space-y-1">
              {folders.map((folder) => (
                <FolderNode
                  key={folder.path}
                  folder={folder}
                  currentPath={currentPath}
                  onNavigate={onNavigate}
                  level={0}
                />
              ))}
            </div>
          )}

          {/* Empty state */}
          {folders && folders.length === 0 && !isLoading && (
            <div className="text-center py-4">
              <p className="text-sm text-muted-foreground">
                No folders yet
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={onCreateFolder}
              >
                <Plus className="h-4 w-4 mr-2" />
                Create folder
              </Button>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}