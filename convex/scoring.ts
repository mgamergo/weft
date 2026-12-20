export interface TaskScoreBreakdown {
  total: number;
  base: number;
  importantBonus: number;
  urgentBonus: number;
  deadlineBonus: number;
  carryOverBonus: number;
  quickWinBonus: number;
  goalAlignmentBonus: number;
  factors: Array<{ label: string; points: number }>;
}

export interface ScorableObject {
  important: boolean;
  urgent: boolean;
  dueAt?: number;
  startAt?: number;
  durationMinutes?: number;
  originalDate?: string;
  scheduledDate?: string;
  goalId?: string;
  starred?: boolean;
  createdAt: number;
}

/**
 * Amplenote-inspired transparent Task Score calculator.
 * Combines Importance, Urgency, Deadline proximity, Carry-over age, Quick-win duration, and Goal alignment.
 */
export function computeTaskScore(
  obj: ScorableObject,
  nowMs: number = Date.now(),
  todayStr?: string
): TaskScoreBreakdown {
  const factors: Array<{ label: string; points: number }> = [];
  const base = 1.0;
  let importantBonus = 0;
  let urgentBonus = 0;
  let deadlineBonus = 0;
  let carryOverBonus = 0;
  let quickWinBonus = 0;
  let goalAlignmentBonus = 0;

  if (obj.important) {
    importantBonus = 3.0;
    factors.push({ label: "Important", points: 3.0 });
  }
  if (obj.urgent) {
    urgentBonus = 2.5;
    factors.push({ label: "Urgent", points: 2.5 });
  }
  if (obj.important && obj.urgent) {
    factors.push({ label: "Critical combo", points: 1.0 });
    importantBonus += 1.0;
  }

  // Deadline proximity
  if (obj.dueAt) {
    const hoursLeft = (obj.dueAt - nowMs) / (1000 * 60 * 60);
    if (hoursLeft <= 0) {
      deadlineBonus = 3.5;
      factors.push({ label: "Overdue", points: 3.5 });
    } else if (hoursLeft <= 24) {
      deadlineBonus = 2.5;
      factors.push({ label: "Due within 24h", points: 2.5 });
    } else if (hoursLeft <= 72) {
      deadlineBonus = 1.5;
      factors.push({ label: "Due within 3d", points: 1.5 });
    } else if (hoursLeft <= 168) {
      deadlineBonus = 0.7;
      factors.push({ label: "Due this week", points: 0.7 });
    }
  }

  // Carry-over age (Twos + Amplenote synergy)
  const effectiveToday =
    todayStr ?? new Date(nowMs).toISOString().slice(0, 10);
  if (obj.originalDate && obj.originalDate < effectiveToday) {
    const origMs = Date.parse(obj.originalDate + "T00:00:00Z");
    const todayMs = Date.parse(effectiveToday + "T00:00:00Z");
    const daysCarried = Math.max(
      0,
      Math.round((todayMs - origMs) / (1000 * 60 * 60 * 24))
    );
    if (daysCarried > 0) {
      carryOverBonus = Math.min(2.0, Number((daysCarried * 0.4).toFixed(1)));
      factors.push({
        label: `Carried ${daysCarried}d`,
        points: carryOverBonus,
      });
    }
  }

  // Quick-win duration bonus (Amplenote favors crisp 15-min actions when scores tie)
  if (obj.durationMinutes !== undefined) {
    if (obj.durationMinutes <= 15) {
      quickWinBonus = 0.8;
      factors.push({ label: "Quick win (≤15m)", points: 0.8 });
    } else if (obj.durationMinutes <= 30) {
      quickWinBonus = 0.4;
      factors.push({ label: "Focused (≤30m)", points: 0.4 });
    }
  }

  // Goal alignment (TimeStripe synergy)
  if (obj.goalId) {
    goalAlignmentBonus = 1.0;
    factors.push({ label: "Goal-aligned", points: 1.0 });
  }

  if (obj.starred) {
    goalAlignmentBonus += 0.5;
    factors.push({ label: "Starred", points: 0.5 });
  }

  const total = Number(
    (
      base +
      importantBonus +
      urgentBonus +
      deadlineBonus +
      carryOverBonus +
      quickWinBonus +
      goalAlignmentBonus
    ).toFixed(1)
  );

  return {
    total,
    base,
    importantBonus,
    urgentBonus,
    deadlineBonus,
    carryOverBonus,
    quickWinBonus,
    goalAlignmentBonus,
    factors,
  };
}
