import { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { SemanticColor } from "@/lib/utils";

export type HorizonsData = FunctionReturnType<typeof api.objects.getHorizonsData>;
export type HorizonItem = HorizonsData["columns"]["day"][number];
export type HorizonId = "day" | "week" | "month" | "year" | "life";

export const HORIZON_ORDER: HorizonId[] = [
  "day",
  "week",
  "month",
  "year",
  "life",
];

export interface HorizonColumnConfig {
  id: HorizonId;
  title: string;
  subtitle: string;
  defaultKind: "todo" | "goal";
  defaultColor: SemanticColor;
  accentGradient: string;
  accentText: string;
  dropRing: string;
  dropBg: string;
}

export const HORIZON_COLUMNS: HorizonColumnConfig[] = [
  {
    id: "day",
    title: "Day",
    subtitle: "Immediate focus",
    defaultKind: "todo",
    defaultColor: "indigo",
    accentGradient: "from-indigo-500 via-indigo-400 to-indigo-500/80",
    accentText: "text-indigo-600 dark:text-indigo-400",
    dropRing: "ring-indigo-500/45 border-indigo-400/70 dark:border-indigo-400/60",
    dropBg: "bg-indigo-50/50 dark:bg-indigo-950/25",
  },
  {
    id: "week",
    title: "Week",
    subtitle: "Tactical sprint",
    defaultKind: "todo",
    defaultColor: "sky",
    accentGradient: "from-sky-500 via-cyan-400 to-sky-500/80",
    accentText: "text-sky-600 dark:text-sky-400",
    dropRing: "ring-sky-500/45 border-sky-400/70 dark:border-sky-400/60",
    dropBg: "bg-sky-50/50 dark:bg-sky-950/25",
  },
  {
    id: "month",
    title: "Month",
    subtitle: "Key milestones",
    defaultKind: "goal",
    defaultColor: "violet",
    accentGradient: "from-violet-500 via-purple-400 to-violet-500/80",
    accentText: "text-violet-600 dark:text-violet-400",
    dropRing: "ring-violet-500/45 border-violet-400/70 dark:border-violet-400/60",
    dropBg: "bg-violet-50/50 dark:bg-violet-950/25",
  },
  {
    id: "year",
    title: "Year",
    subtitle: "Annual targets",
    defaultKind: "goal",
    defaultColor: "amber",
    accentGradient: "from-amber-500 via-orange-400 to-amber-500/80",
    accentText: "text-amber-600 dark:text-amber-400",
    dropRing: "ring-amber-500/45 border-amber-400/70 dark:border-amber-400/60",
    dropBg: "bg-amber-50/50 dark:bg-amber-950/25",
  },
  {
    id: "life",
    title: "Life",
    subtitle: "North Star vision",
    defaultKind: "goal",
    defaultColor: "emerald",
    accentGradient: "from-emerald-500 via-teal-400 to-emerald-500/80",
    accentText: "text-emerald-600 dark:text-emerald-400",
    dropRing: "ring-emerald-500/45 border-emerald-400/70 dark:border-emerald-400/60",
    dropBg: "bg-emerald-50/50 dark:bg-emerald-950/25",
  },
];

export const HORIZON_LABELS: Record<HorizonId, string> = {
  day: "Day",
  week: "Week",
  month: "Month",
  year: "Year",
  life: "Life",
};

export function isGoalItem(item: Pick<HorizonItem, "kind" | "typeSlug">): boolean {
  return item.kind === "goal" || item.typeSlug === "goal";
}

export function isTaskItem(item: Pick<HorizonItem, "kind" | "typeSlug">): boolean {
  return (
    item.kind === "todo" ||
    item.kind === "reminder" ||
    item.typeSlug === "task"
  );
}

export function getMonthDisplayName(dateStr: string): string {
  const [y, m] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString("en-US", { month: "long" });
}

/**
 * Computes the complete vertical lineage (all ancestors up to Life and all descendants down to Day)
 * for a focused or hovered Goal ID.
 */
export function computeGoalLineage(
  targetGoalId: string | null,
  allItems: HorizonItem[]
): Set<string> {
  const lineage = new Set<string>();
  if (!targetGoalId) return lineage;

  const parentMap = new Map<string, string>();
  const childrenMap = new Map<string, string[]>();

  for (const item of allItems) {
    if (item.goalId) {
      parentMap.set(item._id, item.goalId);
      const list = childrenMap.get(item.goalId) ?? [];
      list.push(item._id);
      childrenMap.set(item.goalId, list);
    }
  }

  lineage.add(targetGoalId);

  // Walk UP ancestors (Week -> Month -> Year -> Life)
  let curr: string | undefined = parentMap.get(targetGoalId);
  const upVisited = new Set<string>([targetGoalId]);
  while (curr && !upVisited.has(curr)) {
    upVisited.add(curr);
    lineage.add(curr);
    curr = parentMap.get(curr);
  }

  // Walk DOWN descendants (Life -> Year -> Month -> Week -> Day)
  const queue: string[] = [targetGoalId];
  const downVisited = new Set<string>([targetGoalId]);
  while (queue.length > 0) {
    const node = queue.shift()!;
    const children = childrenMap.get(node);
    if (!children) continue;
    for (const childId of children) {
      if (!downVisited.has(childId)) {
        downVisited.add(childId);
        lineage.add(childId);
        queue.push(childId);
      }
    }
  }

  return lineage;
}

export function formatNumericValue(value: number): string {
  if (Number.isInteger(value)) {
    return value.toLocaleString("en-US");
  }
  return Number(value.toFixed(2)).toString();
}
