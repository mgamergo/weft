import { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { getTodayStr } from "@/lib/utils";

export type RankedTasksResult = FunctionReturnType<
  typeof api.objects.getRankedTasks
>;
export type EnrichedTask = RankedTasksResult["tasks"][number];

export type AllObjectsResult = FunctionReturnType<typeof api.objects.listAll>;
export type EnrichedObject = AllObjectsResult[number];

export type CalendarMode = "day" | "3day" | "week";
export type PaneMode = "split" | "tasks" | "calendar";

export const START_HOUR = 7; // 07:00
export const END_HOUR = 21; // 21:00
export const TOTAL_HOURS = END_HOUR - START_HOUR; // 14 hours
export const SLOT_MINUTES = 30;
export const SLOTS_PER_HOUR = 60 / SLOT_MINUTES; // 2
export const TOTAL_SLOTS = TOTAL_HOURS * SLOTS_PER_HOUR; // 28
export const HOUR_HEIGHT = 64; // px per hour -> 32px per 30-min slot
export const SLOT_HEIGHT = HOUR_HEIGHT / SLOTS_PER_HOUR; // 32px

export const DRAG_MIME_TASK = "application/x-weft-task-id";

export const QUICK_DURATIONS = [15, 30, 45, 60] as const;

export function dateSlotToEpoch(
  dateStr: string,
  hour: number,
  minute: number
): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, hour, minute, 0, 0).getTime();
}

export function epochToDateStr(epochMs: number): string {
  return getTodayStr(new Date(epochMs));
}

export function formatHourLabel(hour24: number): string {
  if (hour24 === 0) return "12 AM";
  if (hour24 < 12) return `${hour24} AM`;
  if (hour24 === 12) return "12 PM";
  return `${hour24 - 12} PM`;
}

export function formatSlotTime(hour: number, minute: number): string {
  const period = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const minStr = String(minute).padStart(2, "0");
  return `${h12}:${minStr} ${period}`;
}

export function formatTimeRange(
  startAt: number,
  durationMinutes: number
): string {
  const start = new Date(startAt);
  const end = new Date(startAt + durationMinutes * 60_000);
  const fmt = (d: Date) =>
    d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  return `${fmt(start)} – ${fmt(end)}`;
}

export function formatSnoozeUntil(epochMs: number): string {
  const d = new Date(epochMs);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatHoursSummary(totalMinutes: number): string {
  if (totalMinutes <= 0) return "0m";
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Find the next non-overlapping 30-min slot on `dateStr` within [START_HOUR, END_HOUR].
 */
export function findNextOpenSlot(
  dateStr: string,
  todayStr: string,
  durationMinutes: number,
  existingBlocks: EnrichedTask[]
): number {
  const durMs = Math.max(15, durationMinutes) * 60_000;
  const dayBlocks = existingBlocks
    .filter(
      (b) =>
        b.startAt !== undefined &&
        b.status !== "done" &&
        epochToDateStr(b.startAt) === dateStr
    )
    .map((b) => ({
      start: b.startAt!,
      end: b.startAt! + (b.durationMinutes ?? 30) * 60_000,
    }));

  // Determine earliest candidate slot
  let startSlotIdx = (9 - START_HOUR) * SLOTS_PER_HOUR; // default 09:00
  if (dateStr === todayStr) {
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const nextHalfHour = Math.ceil(nowMins / 30) * 30;
    const minFromStart = nextHalfHour - START_HOUR * 60;
    const nowSlotIdx = Math.max(0, Math.floor(minFromStart / 30));
    startSlotIdx = Math.min(TOTAL_SLOTS - 1, Math.max(0, nowSlotIdx));
  }

  const checkRange = (fromIdx: number, toIdx: number): number | null => {
    for (let idx = fromIdx; idx < toIdx; idx++) {
      const hour = START_HOUR + Math.floor(idx / SLOTS_PER_HOUR);
      const minute = (idx % SLOTS_PER_HOUR) * SLOT_MINUTES;
      const candStart = dateSlotToEpoch(dateStr, hour, minute);
      const candEnd = candStart + durMs;
      const gridEnd = dateSlotToEpoch(dateStr, END_HOUR, 0);
      if (candEnd > gridEnd) continue;

      const overlaps = dayBlocks.some(
        (blk) => candStart < blk.end && candEnd > blk.start
      );
      if (!overlaps) return candStart;
    }
    return null;
  };

  // Try from startSlotIdx to end of day, then earlier slots on the same day
  const foundLater = checkRange(startSlotIdx, TOTAL_SLOTS);
  if (foundLater !== null) return foundLater;

  const foundEarlier = checkRange(0, startSlotIdx);
  if (foundEarlier !== null) return foundEarlier;

  // Fallback to 9:00 AM on that day
  return dateSlotToEpoch(dateStr, 9, 0);
}
