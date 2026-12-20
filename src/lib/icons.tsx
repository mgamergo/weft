"use client";

import {
  Bell,
  BookOpen,
  Bookmark,
  Briefcase,
  Calendar,
  CheckSquare,
  Compass,
  Cpu,
  FileText,
  Flame,
  FolderKanban,
  Hash,
  Heart,
  Layers,
  LayoutGrid,
  Lightbulb,
  Link2,
  Rocket,
  Sparkles,
  Star,
  Target,
  User,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  CheckSquare,
  FileText,
  Target,
  Bookmark,
  FolderKanban,
  BookOpen,
  Lightbulb,
  User,
  Sparkles,
  Cpu,
  Rocket,
  LayoutGrid,
  Flame,
  Calendar,
  Compass,
  Star,
  Briefcase,
  Heart,
  Layers,
  Hash,
  Link2,
  Bell,
};

export const AVAILABLE_ICONS = Object.keys(ICON_MAP);

export function ObjectIcon({
  name,
  className = "h-4 w-4",
}: {
  name?: string;
  className?: string;
}) {
  const Icon = (name && ICON_MAP[name]) || FileText;
  return <Icon className={className} />;
}

export function kindDefaultIcon(kind: string): string {
  switch (kind) {
    case "todo":
      return "CheckSquare";
    case "reminder":
      return "Bell";
    case "bookmark":
      return "Bookmark";
    case "goal":
      return "Target";
    case "card":
      return "Layers";
    default:
      return "FileText";
  }
}
