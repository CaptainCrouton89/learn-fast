"use client";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Home } from "lucide-react";

interface FolderBreadcrumbProps {
  path: string;
  onNavigate: (path: string) => void;
  className?: string;
}

export function FolderBreadcrumb({ path, onNavigate, className }: FolderBreadcrumbProps) {
  // Split path into segments for breadcrumb
  const segments = path === "/" ? [] : path.split("/").filter(Boolean);

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList>
        {/* Root/Home item */}
        <BreadcrumbItem>
          {path === "/" ? (
            <BreadcrumbPage className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              All Courses
            </BreadcrumbPage>
          ) : (
            <BreadcrumbLink
              className="flex items-center gap-2 cursor-pointer"
              onClick={() => onNavigate("/")}
            >
              <Home className="h-4 w-4" />
              All Courses
            </BreadcrumbLink>
          )}
        </BreadcrumbItem>

        {/* Folder segments */}
        {segments.map((segment, index) => {
          const segmentPath = "/" + segments.slice(0, index + 1).join("/");
          const isLast = index === segments.length - 1;

          return (
            <div key={segmentPath} className="flex items-center">
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {isLast ? (
                  <BreadcrumbPage className="capitalize">
                    {segment}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink
                    className="capitalize cursor-pointer"
                    onClick={() => onNavigate(segmentPath)}
                  >
                    {segment}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </div>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}