"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Folder, Home, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useFolders } from "@/lib/swr/hooks";
import { FolderTree } from "@/types/folder";
import { cn } from "@/lib/utils";

interface FolderSelectorProps {
  value: string;
  onValueChange: (path: string) => void;
  placeholder?: string;
  disabled?: boolean;
  onCreateFolder?: () => void;
}

interface FolderOption {
  path: string;
  name: string;
  displayName: string;
  level: number;
}

function flattenFolders(folders: FolderTree[], level = 0): FolderOption[] {
  const result: FolderOption[] = [];

  folders.forEach((folder) => {
    const prefix = "  ".repeat(level);
    result.push({
      path: folder.path,
      name: folder.name,
      displayName: level > 0 ? `${prefix}${folder.name}` : folder.name,
      level,
    });

    if (folder.children.length > 0) {
      result.push(...flattenFolders(folder.children, level + 1));
    }
  });

  return result;
}

export function FolderSelector({
  value,
  onValueChange,
  placeholder = "Select folder...",
  disabled = false,
  onCreateFolder,
}: FolderSelectorProps) {
  const [open, setOpen] = useState(false);
  const { folders, isLoading } = useFolders();

  const folderOptions = folders ? flattenFolders(folders) : [];

  // Add root option
  const allOptions = [
    {
      path: "/",
      name: "All Courses",
      displayName: "All Courses",
      level: 0,
    },
    ...folderOptions,
  ];

  const selectedFolder = allOptions.find((option) => option.path === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
          disabled={disabled}
        >
          <div className="flex items-center gap-2">
            {value === "/" ? (
              <Home className="h-4 w-4" />
            ) : (
              <Folder className="h-4 w-4" />
            )}
            <span className="truncate">
              {selectedFolder ? selectedFolder.name : placeholder}
            </span>
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command>
          <CommandInput placeholder="Search folders..." />
          <CommandList>
            <CommandEmpty>
              <div className="text-center py-4">
                <p className="text-sm text-muted-foreground mb-2">
                  No folders found
                </p>
                {onCreateFolder && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      onCreateFolder();
                      setOpen(false);
                    }}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create folder
                  </Button>
                )}
              </div>
            </CommandEmpty>
            <CommandGroup>
              {allOptions.map((option) => (
                <CommandItem
                  key={option.path}
                  value={option.path}
                  onSelect={() => {
                    onValueChange(option.path);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex items-center gap-2",
                    option.level > 0 && "ml-4"
                  )}
                >
                  <Check
                    className={cn(
                      "h-4 w-4",
                      value === option.path ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {option.path === "/" ? (
                    <Home className="h-4 w-4" />
                  ) : (
                    <Folder className="h-4 w-4" />
                  )}
                  <span
                    className="truncate"
                    style={{
                      paddingLeft: option.level > 0 ? `${option.level * 0.75}rem` : undefined
                    }}
                  >
                    {option.name}
                  </span>
                </CommandItem>
              ))}

              {/* Create folder option */}
              {onCreateFolder && (
                <>
                  <div className="h-px bg-border my-1" />
                  <CommandItem
                    onSelect={() => {
                      onCreateFolder();
                      setOpen(false);
                    }}
                    className="flex items-center gap-2 text-primary"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Create new folder</span>
                  </CommandItem>
                </>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}