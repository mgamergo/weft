import { v } from "convex/values";
import { mutation } from "./_generated/server";

function offsetDate(todayStr: string, deltaDays: number): string {
  const d = new Date(todayStr + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function getIsoWeek(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00Z");
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/**
 * Idempotent rich demo workspace seed.
 * Demonstrates the EXACT magic of Weft: every Object is stored ONCE and shines across all 5 views!
 */
export const ensureSeeded = mutation({
  args: {
    todayStr: v.optional(v.string()),
    forceReset: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const existingTypes = await ctx.db.query("objectTypes").collect();
    if (existingTypes.length > 0 && !args.forceReset) {
      return { seeded: false, reason: "already_seeded" };
    }

    if (args.forceReset) {
      for (const table of [
        "boardEdges",
        "boardTexts",
        "boardPlacements",
        "boardSections",
        "whiteboards",
        "objectLinks",
        "objects",
        "objectTypes",
      ] as const) {
        const docs = await ctx.db.query(table).collect();
        for (const doc of docs) await ctx.db.delete(doc._id);
      }
    }

    const now = Date.now();
    const today = args.todayStr ?? new Date(now).toISOString().slice(0, 10);
    const yesterday = offsetDate(today, -1);
    const twoDaysAgo = offsetDate(today, -2);
    const tomorrow = offsetDate(today, 1);
    const weekPeriod = getIsoWeek(today);
    const monthPeriod = today.slice(0, 7);
    const yearPeriod = today.slice(0, 4);

    // Helper for today's local-ish timestamps (hours in UTC for clean calendar positioning)
    const todayAtHour = (hour: number, minute = 0) => {
      const d = new Date(today + "T00:00:00");
      d.setHours(hour, minute, 0, 0);
      return d.getTime();
    };

    // 1. Built-in Anytype-style Object Types
    const typeDefs = [
      {
        slug: "task",
        name: "Task",
        pluralName: "Tasks",
        icon: "CheckSquare",
        color: "indigo",
        description: "Actionable items with Task Score, carry-over, and calendar timeblocks.",
        isBuiltIn: true,
        defaultKind: "todo" as const,
        properties: [
          {
            key: "context",
            label: "Context",
            fieldType: "select" as const,
            options: ["Deep Work", "Quick Admin", "Design", "Engineering", "Personal"],
          },
          {
            key: "energy",
            label: "Energy",
            fieldType: "select" as const,
            options: ["High", "Medium", "Low"],
          },
        ],
      },
      {
        slug: "note",
        name: "Note",
        pluralName: "Notes",
        icon: "FileText",
        color: "amber",
        description: "Rich notes & atomic knowledge cards that can hold inline tasks and live on whiteboards.",
        isBuiltIn: true,
        defaultKind: "note" as const,
        properties: [
          {
            key: "maturity",
            label: "Maturity",
            fieldType: "select" as const,
            options: ["Seedling", "Budding", "Evergreen"],
          },
          {
            key: "area",
            label: "Area",
            fieldType: "select" as const,
            options: ["Product", "Research", "Health", "Writing", "Systems"],
          },
        ],
      },
      {
        slug: "goal",
        name: "Goal",
        pluralName: "Goals",
        icon: "Target",
        color: "emerald",
        description: "Long-term milestones and life horizons that give daily tasks meaning.",
        isBuiltIn: true,
        defaultKind: "goal" as const,
        properties: [
          {
            key: "pillar",
            label: "Life Pillar",
            fieldType: "select" as const,
            options: ["Craft & Career", "Health & Vitality", "Learning", "Relationships"],
          },
          {
            key: "confidence",
            label: "Confidence",
            fieldType: "rating" as const,
          },
        ],
      },
      {
        slug: "bookmark",
        name: "Bookmark",
        pluralName: "Bookmarks",
        icon: "Bookmark",
        color: "sky",
        description: "Saved articles, tools, and references captured on the fly.",
        isBuiltIn: true,
        defaultKind: "bookmark" as const,
        properties: [
          {
            key: "readStatus",
            label: "Status",
            fieldType: "select" as const,
            options: ["To Read", "Reading", "Distilled"],
          },
          {
            key: "source",
            label: "Source",
            fieldType: "text" as const,
          },
        ],
      },
      {
        slug: "project",
        name: "Project",
        pluralName: "Projects",
        icon: "FolderKanban",
        color: "violet",
        description: "Multi-step initiatives linking notes, tasks, and visual whiteboards.",
        isBuiltIn: true,
        defaultKind: "card" as const,
        properties: [
          {
            key: "stage",
            label: "Stage",
            fieldType: "select" as const,
            options: ["Exploring", "In Progress", "Polishing", "Shipped"],
          },
          {
            key: "lead",
            label: "Lead",
            fieldType: "text" as const,
          },
        ],
      },
      {
        slug: "book",
        name: "Book",
        pluralName: "Books",
        icon: "BookOpen",
        color: "rose",
        description: "Custom Anytype-style reading library with author, rating, and key takeaways.",
        isBuiltIn: false,
        defaultKind: "card" as const,
        properties: [
          { key: "author", label: "Author", fieldType: "text" as const },
          {
            key: "readingState",
            label: "Reading State",
            fieldType: "select" as const,
            options: ["Queued", "Reading", "Finished"],
          },
          { key: "rating", label: "Rating", fieldType: "rating" as const },
        ],
      },
    ];

    for (let i = 0; i < typeDefs.length; i++) {
      await ctx.db.insert("objectTypes", {
        ...typeDefs[i],
        createdAt: now - (100 - i) * 1000,
      });
    }

    // 2. TimeStripe Goals across Horizons (Life -> Year -> Month -> Week)
    const goalLifeCraft = await ctx.db.insert("objects", {
      title: "Build humane tools for deep thought",
      typeSlug: "goal",
      kind: "goal",
      body: "Craft calm, fast software that amplifies human clarity instead of demanding attention. Every product should feel tactile, local-first in spirit, and respectful of focus.",
      status: "in_progress",
      pinned: true,
      starred: true,
      tags: ["vision", "craft"],
      properties: { pillar: "Craft & Career", confidence: 5 },
      carryOver: false,
      sortOrder: 100,
      important: true,
      urgent: false,
      horizon: "life",
      horizonPeriod: "life",
      color: "indigo",
      createdAt: now - 86400000 * 30,
      updatedAt: now - 3600000 * 5,
    });

    const goalLifeHealth = await ctx.db.insert("objects", {
      title: "Sustain lifelong energy & endurance",
      typeSlug: "goal",
      kind: "goal",
      body: "Stay strong, mobile, and well-rested so creative work stays sustainable for decades.",
      status: "in_progress",
      pinned: false,
      starred: false,
      tags: ["health"],
      properties: { pillar: "Health & Vitality", confidence: 4 },
      carryOver: false,
      sortOrder: 200,
      important: true,
      urgent: false,
      horizon: "life",
      horizonPeriod: "life",
      color: "emerald",
      createdAt: now - 86400000 * 28,
      updatedAt: now - 3600000 * 12,
    });

    const goalYearShip = await ctx.db.insert("objects", {
      title: "Launch Weft v1 to 1,000 daily thinkers",
      typeSlug: "goal",
      kind: "goal",
      body: "Combine effortless daily capture, transparent task scoring, horizon planning, spatial whiteboards, and typed objects into one cohesive workspace.",
      status: "in_progress",
      pinned: true,
      starred: true,
      tags: ["weft", "launch"],
      properties: { pillar: "Craft & Career", confidence: 4 },
      carryOver: false,
      sortOrder: 100,
      important: true,
      urgent: false,
      horizon: "year",
      horizonPeriod: yearPeriod,
      goalId: goalLifeCraft,
      color: "indigo",
      targetValue: 1000,
      currentValue: 340,
      unit: "users",
      createdAt: now - 86400000 * 20,
      updatedAt: now - 3600000 * 2,
    });

    const goalYearHalfMarathon = await ctx.db.insert("objects", {
      title: "Run a sub-1:45 half marathon",
      typeSlug: "goal",
      kind: "goal",
      body: "Build consistent aerobic base of 35 km/week with one tempo session and one long Sunday run.",
      status: "in_progress",
      pinned: false,
      starred: false,
      tags: ["running", "health"],
      properties: { pillar: "Health & Vitality", confidence: 4 },
      carryOver: false,
      sortOrder: 200,
      important: true,
      urgent: false,
      horizon: "year",
      horizonPeriod: yearPeriod,
      goalId: goalLifeHealth,
      color: "emerald",
      targetValue: 21.1,
      currentValue: 14.5,
      unit: "km",
      createdAt: now - 86400000 * 18,
      updatedAt: now - 3600000 * 8,
    });

    const goalMonthBeta = await ctx.db.insert("objects", {
      title: "Polish interactive Canvas & Beta Onboarding",
      typeSlug: "goal",
      kind: "goal",
      body: "Ship multi-board card reuse, keyboard-first quick capture, and smooth onboarding for the first 50 beta testers.",
      status: "in_progress",
      pinned: false,
      starred: true,
      tags: ["weft", "beta"],
      properties: { pillar: "Craft & Career", confidence: 4 },
      carryOver: false,
      sortOrder: 100,
      important: true,
      urgent: false,
      horizon: "month",
      horizonPeriod: monthPeriod,
      goalId: goalYearShip,
      color: "violet",
      targetValue: 50,
      currentValue: 32,
      unit: "testers",
      createdAt: now - 86400000 * 12,
      updatedAt: now - 3600000 * 3,
    });

    const goalMonthReading = await ctx.db.insert("objects", {
      title: "Synthesize 4 books on spatial interfaces & cognition",
      typeSlug: "goal",
      kind: "goal",
      body: "Turn reading highlights into evergreen atomic cards connected on the Spatial Thinking whiteboard.",
      status: "in_progress",
      pinned: false,
      starred: false,
      tags: ["reading", "research"],
      properties: { pillar: "Learning", confidence: 5 },
      carryOver: false,
      sortOrder: 200,
      important: false,
      urgent: false,
      horizon: "month",
      horizonPeriod: monthPeriod,
      goalId: goalLifeCraft,
      color: "amber",
      targetValue: 4,
      currentValue: 2,
      unit: "books",
      createdAt: now - 86400000 * 10,
      updatedAt: now - 3600000 * 6,
    });

    const goalWeekLaunch = await ctx.db.insert("objects", {
      title: "Ship unified Object Inspector & Calendar drag-drop",
      typeSlug: "goal",
      kind: "goal",
      body: "Ensure every item clicked from Today, Ranked Tasks, Horizons, or Whiteboards opens the exact same inspector.",
      status: "in_progress",
      pinned: false,
      starred: false,
      tags: ["sprint", "ux"],
      properties: { pillar: "Craft & Career", confidence: 5 },
      carryOver: false,
      sortOrder: 100,
      important: true,
      urgent: false,
      horizon: "week",
      horizonPeriod: weekPeriod,
      goalId: goalMonthBeta,
      color: "indigo",
      createdAt: now - 86400000 * 4,
      updatedAt: now - 3600000 * 1,
    });

    const goalWeekTraining = await ctx.db.insert("objects", {
      title: "Complete 35 km training week",
      typeSlug: "goal",
      kind: "goal",
      body: "Tue 8km easy, Thu 10km tempo, Sun 17km steady.",
      status: "in_progress",
      pinned: false,
      starred: false,
      tags: ["running"],
      properties: { pillar: "Health & Vitality", confidence: 4 },
      carryOver: false,
      sortOrder: 200,
      important: false,
      urgent: false,
      horizon: "week",
      horizonPeriod: weekPeriod,
      goalId: goalYearHalfMarathon,
      color: "emerald",
      targetValue: 35,
      currentValue: 23,
      unit: "km",
      createdAt: now - 86400000 * 3,
      updatedAt: now - 3600000 * 4,
    });

    // 3. Rich Notes / Atomic Cards (Amplenote Notes + Heptabase Multi-Board Cards + Anytype Objects)
    const noteArchitecture = await ctx.db.insert("objects", {
      title: "Single-Source-of-Truth Object Model",
      typeSlug: "note",
      kind: "card",
      body: "Every item lives once in the unified Object store. Views are just lenses:\n\n- **Today** surfaces items by date + automatic carry-over\n- **Tasks & Calendar** ranks actionable items by Task Score and maps timeblocks\n- **Horizons** zooms from Today out to Life Goals\n- **Whiteboards** places references (`boardPlacements`) so one card can live on many boards without duplication\n- **Objects** exposes structured Types, Properties, and Backlinks.",
      status: "open",
      pinned: true,
      starred: true,
      tags: ["architecture", "weft", "evergreen"],
      properties: { maturity: "Evergreen", area: "Systems" },
      carryOver: false,
      sortOrder: 10,
      important: false,
      urgent: false,
      goalId: goalYearShip,
      color: "indigo",
      createdAt: now - 86400000 * 7,
      updatedAt: now - 1800000,
    });

    const noteUxPrinciples = await ctx.db.insert("objects", {
      title: "Zero-Friction Capture vs Structure",
      typeSlug: "note",
      kind: "card",
      body: "Twos succeeds because capturing a thought requires zero taxonomy decisions. Anytype succeeds because structured types unlock table/kanban views later.\n\n**Resolution:** Capture raw first in Today, then progressively enrich with Types, Goals, or Whiteboard placements during Weekly Review.",
      status: "open",
      pinned: true,
      starred: false,
      tags: ["ux", "design", "principles"],
      properties: { maturity: "Budding", area: "Product" },
      carryOver: false,
      sortOrder: 20,
      important: false,
      urgent: false,
      goalId: goalMonthBeta,
      color: "amber",
      createdAt: now - 86400000 * 5,
      updatedAt: now - 3600000,
    });

    const noteSpatialMemory = await ctx.db.insert("objects", {
      title: "Why Spatial Memory Beats Folder Trees",
      typeSlug: "note",
      kind: "card",
      body: "Humans remember *where* an idea sits on a 2D surface far better than which nested folder contains it. Heptabase lets one evergreen card anchor multiple whiteboards simultaneously—combining spatial memory with networked thought.",
      status: "open",
      pinned: false,
      starred: true,
      tags: ["cognition", "spatial", "heptabase"],
      properties: { maturity: "Evergreen", area: "Research" },
      carryOver: false,
      sortOrder: 30,
      important: false,
      urgent: false,
      goalId: goalMonthReading,
      color: "violet",
      createdAt: now - 86400000 * 6,
      updatedAt: now - 7200000,
    });

    const noteTaskScore = await ctx.db.insert("objects", {
      title: "Transparent Task Scoring Mechanics",
      typeSlug: "note",
      kind: "card",
      body: "Amplenote's Task Score removes daily decision fatigue by blending urgency, importance, deadline proximity, and quick-win duration. Showing the exact point breakdown builds trust.",
      status: "open",
      pinned: false,
      starred: false,
      tags: ["amplenote", "productivity"],
      properties: { maturity: "Budding", area: "Product" },
      carryOver: false,
      sortOrder: 40,
      important: false,
      urgent: false,
      goalId: goalWeekLaunch,
      color: "sky",
      createdAt: now - 86400000 * 4,
      updatedAt: now - 5400000,
    });

    const noteBetaFeedback = await ctx.db.insert("objects", {
      title: "Beta Cohort #1 Interview Synthesis",
      typeSlug: "note",
      kind: "note",
      body: "Key takeaways from 8 user interviews:\n1. Everyone loved typing right into Today without picking a folder.\n2. Seeing a colored Goal pill next to a task immediately clarified *why* it was on today's list.\n3. Users asked for a one-click 'Carry over' + Weekly Review drawer to connect stray tasks to goals.",
      status: "open",
      pinned: false,
      starred: true,
      tags: ["research", "beta", "interviews"],
      properties: { maturity: "Budding", area: "Research" },
      scheduledDate: today,
      originalDate: today,
      carryOver: false,
      sortOrder: 150,
      important: false,
      urgent: false,
      goalId: goalMonthBeta,
      color: "emerald",
      createdAt: now - 3600000 * 6,
      updatedAt: now - 1200000,
    });

    // 4. Custom Anytype Objects (Projects, Books, Bookmarks)
    const projectWeft = await ctx.db.insert("objects", {
      title: "Weft Web App v1",
      typeSlug: "project",
      kind: "card",
      body: "Next.js + Convex real-time workspace uniting Twos, Amplenote, TimeStripe, Heptabase, and Anytype.",
      status: "in_progress",
      pinned: true,
      starred: true,
      tags: ["weft", "nextjs", "convex"],
      properties: { stage: "Polishing", lead: "Chaitanya" },
      carryOver: false,
      sortOrder: 1,
      important: true,
      urgent: false,
      goalId: goalYearShip,
      color: "indigo",
      createdAt: now - 86400000 * 14,
      updatedAt: now - 900000,
    });

    const bookSpatial = await ctx.db.insert("objects", {
      title: "The Humane Interface",
      typeSlug: "book",
      kind: "card",
      body: "Jef Raskin's classic on cognitive load, habit-forming UI, and zooming interfaces (ZUI). Direct inspiration for modeless quick capture and spatial canvases.",
      status: "in_progress",
      pinned: false,
      starred: true,
      tags: ["ux", "classic", "zui"],
      properties: { author: "Jef Raskin", readingState: "Reading", rating: 5 },
      carryOver: false,
      sortOrder: 10,
      important: false,
      urgent: false,
      goalId: goalMonthReading,
      color: "rose",
      createdAt: now - 86400000 * 9,
      updatedAt: now - 86400000 * 1,
    });

    const bookTools = await ctx.db.insert("objects", {
      title: "How to Take Smart Notes",
      typeSlug: "book",
      kind: "card",
      body: "Atomic permanent notes connected across contexts instead of isolated folders. Pairs naturally with Heptabase multi-board cards.",
      status: "done",
      completedAt: now - 86400000 * 5,
      pinned: false,
      starred: false,
      tags: ["zettelkasten", "pkm"],
      properties: { author: "Sönke Ahrens", readingState: "Finished", rating: 5 },
      carryOver: false,
      sortOrder: 20,
      important: false,
      urgent: false,
      goalId: goalMonthReading,
      color: "rose",
      createdAt: now - 86400000 * 16,
      updatedAt: now - 86400000 * 5,
    });

    const bookmarkLocalFirst = await ctx.db.insert("objects", {
      title: "Local-First Software: You Own Your Data, in spite of the Cloud",
      typeSlug: "bookmark",
      kind: "bookmark",
      url: "https://www.inkandswitch.com/local-first/",
      body: "Ink & Switch's foundational essay on responsive, resilient, user-owned software.",
      status: "open",
      pinned: false,
      starred: true,
      tags: ["local-first", "architecture"],
      properties: { readStatus: "Distilled", source: "Ink & Switch" },
      scheduledDate: today,
      originalDate: today,
      carryOver: false,
      sortOrder: 240,
      important: false,
      urgent: false,
      goalId: goalMonthReading,
      createdAt: now - 3600000 * 4,
      updatedAt: now - 3600000 * 4,
    });

    const bookmarkHepta = await ctx.db.insert("objects", {
      title: "Heptabase: Visual Knowledge Management Whitepaper",
      typeSlug: "bookmark",
      kind: "bookmark",
      url: "https://heptabase.com",
      body: "Reference on nested whiteboards, reusable note cards, and research synthesis flows.",
      status: "open",
      pinned: false,
      starred: false,
      tags: ["heptabase", "research"],
      properties: { readStatus: "Reading", source: "Heptabase" },
      scheduledDate: yesterday,
      originalDate: yesterday,
      carryOver: false,
      sortOrder: 260,
      important: false,
      urgent: false,
      goalId: goalMonthBeta,
      createdAt: now - 86400000,
      updatedAt: now - 86400000,
    });

    // 5. Tasks (Spanning Today, Carried Over from past days, Inline inside Notes, Timeblocked on Calendar, and Linked to Goals!)
    const task1 = await ctx.db.insert("objects", {
      title: "Finalize whiteboard multi-board card reuse UX",
      typeSlug: "task",
      kind: "todo",
      body: "Ensure dragging a card from the Card Library onto a second board creates a placement reference and displays the 'Also on N boards' pill.",
      status: "open",
      pinned: false,
      starred: true,
      tags: ["whiteboards", "ux"],
      properties: { context: "Deep Work", energy: "High" },
      scheduledDate: today,
      originalDate: today,
      carryOver: true,
      sortOrder: 10,
      parentNoteId: noteArchitecture,
      important: true,
      urgent: true,
      durationMinutes: 60,
      startAt: todayAtHour(9, 30),
      dueAt: now + 3600000 * 8,
      recurrence: "none",
      effort: "high",
      horizon: "day",
      horizonPeriod: today,
      goalId: goalWeekLaunch,
      createdAt: now - 3600000 * 14,
      updatedAt: now - 1800000,
    });

    const task2 = await ctx.db.insert("objects", {
      title: "Send Beta Cohort #2 onboarding invites (15 people)",
      typeSlug: "task",
      kind: "todo",
      body: "Include quick-start guide showing Today capture + Horizons weekly review.",
      status: "open",
      pinned: false,
      starred: false,
      tags: ["beta", "launch"],
      properties: { context: "Quick Admin", energy: "Low" },
      scheduledDate: twoDaysAgo, // Automatically surfaces as CARRIED OVER in Today!
      originalDate: twoDaysAgo,
      carryOver: true,
      sortOrder: 20,
      parentNoteId: noteBetaFeedback,
      important: true,
      urgent: true,
      durationMinutes: 15,
      dueAt: now + 3600000 * 5,
      recurrence: "none",
      effort: "low",
      horizon: "day",
      horizonPeriod: today,
      goalId: goalMonthBeta,
      createdAt: now - 86400000 * 2,
      updatedAt: now - 86400000 * 1,
    });

    const task3 = await ctx.db.insert("objects", {
      title: "Design keyboard shortcuts overlay & Command Palette polish",
      typeSlug: "task",
      kind: "todo",
      body: "Support 1-5 view switching, Cmd+K global search/jump, and Cmd+J instant capture.",
      status: "open",
      pinned: false,
      starred: false,
      tags: ["ux", "shortcuts"],
      properties: { context: "Design", energy: "High" },
      scheduledDate: today,
      originalDate: today,
      carryOver: true,
      sortOrder: 30,
      parentNoteId: noteUxPrinciples,
      important: true,
      urgent: false,
      durationMinutes: 45,
      startAt: todayAtHour(11, 0),
      dueAt: now + 86400000 * 2,
      recurrence: "none",
      effort: "medium",
      horizon: "day",
      horizonPeriod: today,
      goalId: goalWeekLaunch,
      createdAt: now - 3600000 * 10,
      updatedAt: now - 3600000 * 2,
    });

    const task4 = await ctx.db.insert("objects", {
      title: "12 km steady afternoon run along river loop",
      typeSlug: "task",
      kind: "reminder",
      body: "Keep heart rate in Zone 2, negative split final 2 km.",
      status: "open",
      pinned: false,
      starred: false,
      tags: ["running", "health"],
      properties: { context: "Personal", energy: "Medium" },
      scheduledDate: today,
      originalDate: today,
      carryOver: true,
      reminderTime: "17:00",
      sortOrder: 40,
      important: true,
      urgent: false,
      durationMinutes: 60,
      startAt: todayAtHour(17, 0),
      recurrence: "none",
      effort: "medium",
      horizon: "day",
      horizonPeriod: today,
      goalId: goalWeekTraining,
      createdAt: now - 3600000 * 8,
      updatedAt: now - 3600000 * 3,
    });

    const task5 = await ctx.db.insert("objects", {
      title: "Review Amplenote Task Score edge cases for Hide-Until",
      typeSlug: "task",
      kind: "todo",
      body: "Verify snoozed tasks leave the active ranked list immediately and reappear once hideUntil passes.",
      status: "open",
      pinned: false,
      starred: false,
      tags: ["amplenote", "testing"],
      properties: { context: "Engineering", energy: "Medium" },
      scheduledDate: yesterday, // Carried over from yesterday!
      originalDate: yesterday,
      carryOver: true,
      sortOrder: 50,
      parentNoteId: noteTaskScore,
      important: false,
      urgent: true,
      durationMinutes: 30,
      startAt: todayAtHour(14, 0),
      recurrence: "none",
      effort: "medium",
      horizon: "week",
      horizonPeriod: weekPeriod,
      goalId: goalWeekLaunch,
      createdAt: now - 86400000,
      updatedAt: now - 3600000 * 12,
    });

    const task6 = await ctx.db.insert("objects", {
      title: "Order replacement espresso filter baskets",
      typeSlug: "task",
      kind: "todo",
      body: "58mm precision VST 18g basket.",
      status: "open",
      pinned: false,
      starred: false,
      tags: ["errands"],
      properties: { context: "Personal", energy: "Low" },
      scheduledDate: today,
      originalDate: today,
      carryOver: true,
      sortOrder: 60,
      important: false,
      urgent: false,
      durationMinutes: 10,
      recurrence: "none",
      effort: "low",
      // Intentionally unlinked to a Goal -> shows up in Horizons Weekly Review!
      createdAt: now - 3600000 * 5,
      updatedAt: now - 3600000 * 5,
    });

    const task7 = await ctx.db.insert("objects", {
      title: "Draft changelog post for v1 launch week",
      typeSlug: "task",
      kind: "todo",
      body: "Highlight unified object storage + 5-lens workflow with short GIFs.",
      status: "open",
      pinned: false,
      starred: false,
      tags: ["writing", "launch"],
      properties: { context: "Deep Work", energy: "High" },
      scheduledDate: tomorrow,
      originalDate: tomorrow,
      carryOver: true,
      sortOrder: 70,
      important: true,
      urgent: false,
      durationMinutes: 45,
      dueAt: now + 86400000 * 4,
      recurrence: "none",
      effort: "medium",
      horizon: "week",
      horizonPeriod: weekPeriod,
      // Intentionally unlinked -> easy 1-click link in Weekly Review!
      createdAt: now - 3600000 * 9,
      updatedAt: now - 3600000 * 9,
    });

    // Snoozed ("Hide Until") Amplenote task
    await ctx.db.insert("objects", {
      title: "Renew domain & SSL certificate monitoring",
      typeSlug: "task",
      kind: "todo",
      body: "Check annual auto-renewal on registrar dashboard.",
      status: "open",
      pinned: false,
      starred: false,
      tags: ["ops"],
      properties: { context: "Quick Admin", energy: "Low" },
      carryOver: true,
      sortOrder: 80,
      important: false,
      urgent: false,
      durationMinutes: 15,
      hideUntil: now + 86400000 * 3, // Hidden for 3 days!
      recurrence: "monthly",
      effort: "low",
      goalId: goalYearShip,
      createdAt: now - 86400000 * 3,
      updatedAt: now - 86400000 * 2,
    });

    // Completed tasks (to demonstrate progress bars & done state)
    await ctx.db.insert("objects", {
      title: "Define unified Convex schema for all 5 lenses",
      typeSlug: "task",
      kind: "todo",
      body: "Single objects table + boardPlacements + objectTypes.",
      status: "done",
      completedAt: now - 3600000 * 3,
      pinned: false,
      starred: false,
      tags: ["convex", "architecture"],
      properties: { context: "Engineering", energy: "High" },
      scheduledDate: today,
      originalDate: today,
      carryOver: true,
      sortOrder: 90,
      parentNoteId: noteArchitecture,
      important: true,
      urgent: false,
      durationMinutes: 45,
      horizon: "day",
      horizonPeriod: today,
      goalId: goalWeekLaunch,
      createdAt: now - 86400000,
      updatedAt: now - 3600000 * 3,
    });

    await ctx.db.insert("objects", {
      title: "Morning mobility & 20-minute sunlight walk",
      typeSlug: "task",
      kind: "todo",
      body: "",
      status: "done",
      completedAt: now - 3600000 * 4,
      pinned: false,
      starred: false,
      tags: ["health"],
      properties: { context: "Personal", energy: "Low" },
      scheduledDate: today,
      originalDate: today,
      carryOver: false,
      sortOrder: 95,
      important: false,
      urgent: false,
      durationMinutes: 20,
      recurrence: "daily",
      horizon: "day",
      horizonPeriod: today,
      goalId: goalWeekTraining,
      createdAt: now - 3600000 * 6,
      updatedAt: now - 3600000 * 4,
    });

    // Quick daily thought (Twos Thing!)
    await ctx.db.insert("objects", {
      title: "Idea: let users press Tab on any whiteboard card to spawn a connected Mind Map child branch",
      typeSlug: "note",
      kind: "note",
      body: "Captured during morning coffee. Makes visual brainstorming feel instantaneous like Heptabase.",
      status: "open",
      pinned: false,
      starred: false,
      tags: ["idea", "whiteboards"],
      properties: { maturity: "Seedling", area: "Product" },
      scheduledDate: today,
      originalDate: today,
      carryOver: false,
      sortOrder: 120,
      important: false,
      urgent: false,
      createdAt: now - 3600000 * 2,
      updatedAt: now - 3600000 * 2,
    });

    // 6. Bidirectional Object Links (Anytype / Knowledge Graph)
    await ctx.db.insert("objectLinks", {
      sourceId: noteArchitecture,
      targetId: noteUxPrinciples,
      label: "guided by",
      createdAt: now,
    });
    await ctx.db.insert("objectLinks", {
      sourceId: noteArchitecture,
      targetId: noteSpatialMemory,
      label: "enables",
      createdAt: now,
    });
    await ctx.db.insert("objectLinks", {
      sourceId: noteSpatialMemory,
      targetId: bookSpatial,
      label: "inspired by",
      createdAt: now,
    });
    await ctx.db.insert("objectLinks", {
      sourceId: noteArchitecture,
      targetId: bookmarkLocalFirst,
      label: "references",
      createdAt: now,
    });
    await ctx.db.insert("objectLinks", {
      sourceId: projectWeft,
      targetId: noteArchitecture,
      label: "spec",
      createdAt: now,
    });
    await ctx.db.insert("objectLinks", {
      sourceId: task1,
      targetId: noteSpatialMemory,
      label: "informed by",
      createdAt: now,
    });

    // 7. Heptabase-style Whiteboards — notice how `noteArchitecture` and `noteUxPrinciples` sit on BOTH whiteboards!
    const boardProduct = await ctx.db.insert("whiteboards", {
      title: "Weft Product Architecture",
      description: "Visual system map connecting the unified Object store to all five productivity lenses.",
      icon: "Cpu",
      color: "indigo",
      viewportX: 40,
      viewportY: 30,
      viewportZoom: 0.95,
      pinned: true,
      createdAt: now - 86400000 * 6,
      updatedAt: now - 1800000,
    });

    const boardResearch = await ctx.db.insert("whiteboards", {
      title: "Spatial Cognition & UX Research",
      description: "Synthesis board linking books, essays, and user interviews. Shares core cards with Product Architecture.",
      icon: "Sparkles",
      color: "violet",
      viewportX: 40,
      viewportY: 30,
      viewportZoom: 0.95,
      pinned: true,
      createdAt: now - 86400000 * 4,
      updatedAt: now - 3600000,
    });

    const boardSubLaunch = await ctx.db.insert("whiteboards", {
      title: "Beta Launch Checklist Map",
      description: "Sub-whiteboard focused on Beta Cohort #2 milestones.",
      icon: "Rocket",
      color: "emerald",
      parentBoardId: boardProduct,
      viewportX: 40,
      viewportY: 40,
      viewportZoom: 1,
      pinned: false,
      createdAt: now - 86400000 * 2,
      updatedAt: now - 3600000 * 2,
    });

    // Sections on Product Architecture board
    await ctx.db.insert("boardSections", {
      boardId: boardProduct,
      title: "Core Foundation",
      x: 50,
      y: 70,
      width: 350,
      height: 440,
      color: "indigo",
    });

    await ctx.db.insert("boardSections", {
      boardId: boardProduct,
      title: "Five Lenses & UX Pillars",
      x: 460,
      y: 70,
      width: 680,
      height: 440,
      color: "violet",
    });

    await ctx.db.insert("boardTexts", {
      boardId: boardProduct,
      text: "Weft — One Object Store, Five Lenses",
      x: 55,
      y: 18,
      fontSize: "xl",
    });

    // Placements on Product Architecture board
    const pArch = await ctx.db.insert("boardPlacements", {
      boardId: boardProduct,
      objectId: noteArchitecture,
      x: 85,
      y: 130,
      width: 280,
      height: 200,
      cardColor: "indigo",
      collapsed: false,
      zIndex: 1,
    });

    const pProject = await ctx.db.insert("boardPlacements", {
      boardId: boardProduct,
      objectId: projectWeft,
      x: 85,
      y: 355,
      width: 280,
      height: 125,
      cardColor: "default",
      collapsed: false,
      zIndex: 2,
    });

    const pUx = await ctx.db.insert("boardPlacements", {
      boardId: boardProduct,
      objectId: noteUxPrinciples,
      x: 495,
      y: 125,
      width: 290,
      height: 175,
      cardColor: "amber",
      collapsed: false,
      zIndex: 3,
    });

    const pSpatial = await ctx.db.insert("boardPlacements", {
      boardId: boardProduct,
      objectId: noteSpatialMemory,
      x: 820,
      y: 125,
      width: 290,
      height: 175,
      cardColor: "violet",
      collapsed: false,
      zIndex: 4,
    });

    const pScore = await ctx.db.insert("boardPlacements", {
      boardId: boardProduct,
      objectId: noteTaskScore,
      x: 495,
      y: 325,
      width: 290,
      height: 155,
      cardColor: "sky",
      collapsed: false,
      zIndex: 5,
    });

    const pTask1 = await ctx.db.insert("boardPlacements", {
      boardId: boardProduct,
      objectId: task1,
      x: 820,
      y: 325,
      width: 290,
      height: 155,
      cardColor: "emerald",
      collapsed: false,
      zIndex: 6,
    });

    // Edges on Product Architecture board
    await ctx.db.insert("boardEdges", {
      boardId: boardProduct,
      sourcePlacementId: pArch,
      targetPlacementId: pUx,
      label: "resolves",
      style: "solid",
    });
    await ctx.db.insert("boardEdges", {
      boardId: boardProduct,
      sourcePlacementId: pArch,
      targetPlacementId: pScore,
      label: "powers",
      style: "solid",
    });
    await ctx.db.insert("boardEdges", {
      boardId: boardProduct,
      sourcePlacementId: pUx,
      targetPlacementId: pSpatial,
      label: "extends to",
      style: "dashed",
    });
    await ctx.db.insert("boardEdges", {
      boardId: boardProduct,
      sourcePlacementId: pSpatial,
      targetPlacementId: pTask1,
      label: "next action",
      style: "mindmap",
    });
    await ctx.db.insert("boardEdges", {
      boardId: boardProduct,
      sourcePlacementId: pProject,
      targetPlacementId: pArch,
      label: "built on",
      style: "solid",
    });

    // Placements on Research board (REUSING noteSpatialMemory, noteUxPrinciples, and noteArchitecture!)
    await ctx.db.insert("boardSections", {
      boardId: boardResearch,
      title: "Literature & Sources",
      x: 50,
      y: 80,
      width: 340,
      height: 410,
      color: "rose",
    });
    await ctx.db.insert("boardSections", {
      boardId: boardResearch,
      title: "Synthesized Insights (Shared Cards)",
      x: 440,
      y: 80,
      width: 660,
      height: 410,
      color: "amber",
    });
    await ctx.db.insert("boardTexts", {
      boardId: boardResearch,
      text: "Research Synthesis — Shared Cards Update Everywhere",
      x: 55,
      y: 22,
      fontSize: "xl",
    });

    const rBook1 = await ctx.db.insert("boardPlacements", {
      boardId: boardResearch,
      objectId: bookSpatial,
      x: 80,
      y: 135,
      width: 280,
      height: 150,
      cardColor: "rose",
      collapsed: false,
      zIndex: 1,
    });
    const rBook2 = await ctx.db.insert("boardPlacements", {
      boardId: boardResearch,
      objectId: bookTools,
      x: 80,
      y: 315,
      width: 280,
      height: 145,
      cardColor: "rose",
      collapsed: false,
      zIndex: 2,
    });
    const rSpatial = await ctx.db.insert("boardPlacements", {
      boardId: boardResearch,
      objectId: noteSpatialMemory,
      x: 475,
      y: 135,
      width: 285,
      height: 165,
      cardColor: "violet",
      collapsed: false,
      zIndex: 3,
    });
    const rUx = await ctx.db.insert("boardPlacements", {
      boardId: boardResearch,
      objectId: noteUxPrinciples,
      x: 790,
      y: 135,
      width: 285,
      height: 165,
      cardColor: "amber",
      collapsed: false,
      zIndex: 4,
    });
    const rBeta = await ctx.db.insert("boardPlacements", {
      boardId: boardResearch,
      objectId: noteBetaFeedback,
      x: 475,
      y: 325,
      width: 285,
      height: 145,
      cardColor: "emerald",
      collapsed: false,
      zIndex: 5,
    });
    const rLocal = await ctx.db.insert("boardPlacements", {
      boardId: boardResearch,
      objectId: bookmarkLocalFirst,
      x: 790,
      y: 325,
      width: 285,
      height: 145,
      cardColor: "sky",
      collapsed: false,
      zIndex: 6,
    });

    await ctx.db.insert("boardEdges", {
      boardId: boardResearch,
      sourcePlacementId: rBook1,
      targetPlacementId: rSpatial,
      label: "ZUI theory",
      style: "solid",
    });
    await ctx.db.insert("boardEdges", {
      boardId: boardResearch,
      sourcePlacementId: rBook2,
      targetPlacementId: rSpatial,
      label: "atomic cards",
      style: "solid",
    });
    await ctx.db.insert("boardEdges", {
      boardId: boardResearch,
      sourcePlacementId: rSpatial,
      targetPlacementId: rUx,
      label: "informs",
      style: "dashed",
    });
    await ctx.db.insert("boardEdges", {
      boardId: boardResearch,
      sourcePlacementId: rBeta,
      targetPlacementId: rUx,
      label: "validates",
      style: "solid",
    });

    // Sub-whiteboard placements
    const sGoal = await ctx.db.insert("boardPlacements", {
      boardId: boardSubLaunch,
      objectId: goalMonthBeta,
      x: 100,
      y: 100,
      width: 290,
      height: 155,
      cardColor: "violet",
      collapsed: false,
      zIndex: 1,
    });
    const sTask2 = await ctx.db.insert("boardPlacements", {
      boardId: boardSubLaunch,
      objectId: task2,
      x: 450,
      y: 80,
      width: 270,
      height: 130,
      cardColor: "amber",
      collapsed: false,
      zIndex: 2,
    });
    const sTask3 = await ctx.db.insert("boardPlacements", {
      boardId: boardSubLaunch,
      objectId: task3,
      x: 450,
      y: 240,
      width: 270,
      height: 130,
      cardColor: "indigo",
      collapsed: false,
      zIndex: 3,
    });
    await ctx.db.insert("boardEdges", {
      boardId: boardSubLaunch,
      sourcePlacementId: sGoal,
      targetPlacementId: sTask2,
      style: "mindmap",
    });
    await ctx.db.insert("boardEdges", {
      boardId: boardSubLaunch,
      sourcePlacementId: sGoal,
      targetPlacementId: sTask3,
      style: "mindmap",
    });

    return { seeded: true };
  },
});
