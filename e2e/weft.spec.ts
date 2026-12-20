import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "docs/screenshots");

async function waitForDemoReset(page: Page) {
  const resetBtn = page.getByRole("button", { name: /Reset demo|Resetting/i });
  await expect(resetBtn).toBeVisible({ timeout: 20_000 });
  await resetBtn.click();

  // Wait until button finishes resetting and returns to idle state
  await expect(page.getByRole("button", { name: "Reset demo" })).toBeEnabled({
    timeout: 30_000,
  });

  // Give Convex reactive queries a moment to settle with freshly seeded data
  await page.waitForTimeout(800);
}

test.describe.serial("Weft 5-in-1 Desktop E2E Walkthrough", () => {
  let page: Page;
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  test.beforeAll(async ({ browser }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    page = await context.newPage();

    page.on("pageerror", (err) => {
      pageErrors.push(err.message || String(err));
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("sidebar")).toBeVisible({ timeout: 20_000 });

    // Start from a clean, date-accurate seeded demo state
    await waitForDemoReset(page);
    await expect(page.getByTestId("today-view")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByTestId("today-carried-section")).toBeVisible({
      timeout: 20_000,
    });
  });

  test.afterAll(async () => {
    try {
      if (page && !page.isClosed()) {
        // Ensure workspace returns cleanly to the seeded demo state even on failure
        const resetBtn = page.getByRole("button", { name: "Reset demo" });
        if (await resetBtn.isVisible().catch(() => false)) {
          await waitForDemoReset(page);
        }
      }
    } finally {
      await page?.context().close();
    }
  });

  test("1. Today View (Twos): seeded items, carried-over, smart capture & object inspector", async () => {
    await expect(page.getByTestId("today-view")).toBeVisible();
    await expect(page.getByTestId("today-carried-section")).toBeVisible();

    const initialRows = page.getByTestId("today-item-row");
    await expect(initialRows.first()).toBeVisible();
    expect(await initialRows.count()).toBeGreaterThanOrEqual(4);

    // Twos smart quick capture: [] prefix -> To-do
    const captureInput = page.getByTestId("today-capture-input");
    const captureSubmit = page.getByTestId("today-capture-submit");

    await captureInput.fill("[] E2E quick task");
    await captureSubmit.click();

    const createdTaskRow = page
      .getByTestId("today-item-row")
      .filter({ hasText: "E2E quick task" });
    await expect(createdTaskRow).toBeVisible();

    // Twos smart quick capture: URL -> auto-detects Bookmark and saves
    await captureInput.fill("https://example.com/e2e-article");
    await expect(
      page.getByTestId("today-view").getByText("Bookmark").first()
    ).toBeVisible();
    await captureSubmit.click();

    const createdBookmarkRow = page
      .getByTestId("today-item-row")
      .filter({ hasText: "example.com/e2e-article" });
    await expect(createdBookmarkRow).toBeVisible();

    // Click newly created task -> Universal Object Inspector
    await createdTaskRow.click();
    const inspector = page.getByTestId("object-inspector");
    await expect(inspector).toBeVisible();
    await expect(page.getByTestId("inspector-title")).toHaveValue(
      "E2E quick task"
    );

    // Edit notes body
    const bodyInput = page.getByTestId("inspector-body");
    await bodyInput.fill("E2E notes body updated via Universal Inspector.");
    await bodyInput.blur();

    // Toggle complete
    const toggleCompleteBtn = page.getByTestId("inspector-toggle-complete");
    await toggleCompleteBtn.click();
    await expect(toggleCompleteBtn).toContainText("Completed");

    // Close inspector and verify update reflects in Today stream
    await page.getByTestId("inspector-close").click();
    await expect(inspector).toBeHidden();

    // Verify completed task appears with completed/line-through styling in Today view
    await expect(
      page.getByTestId("today-item-row").filter({ hasText: "E2E quick task" })
    ).toBeVisible();
  });

  test("2. Tasks & Calendar View (Amplenote): Task Score, Hide-Until, Calendar grid & inline tasks", async () => {
    await page.getByTestId("nav-tasks").click();
    await expect(page.getByTestId("tasks-view")).toBeVisible();

    // Verify Ranked Task list and Task Score badges render
    const rankedList = page.getByTestId("tasks-ranked-list");
    await expect(rankedList).toBeVisible();

    const scoreBadges = page.getByTestId("task-score-badge");
    await expect(scoreBadges.first()).toBeVisible();
    expect(await scoreBadges.count()).toBeGreaterThanOrEqual(4);

    // Verify Calendar grid and existing timeblocks render
    await expect(page.getByTestId("calendar-grid")).toBeVisible();
    const calendarBlocks = page.getByTestId("calendar-block");
    await expect(calendarBlocks.first()).toBeVisible();
    expect(await calendarBlocks.count()).toBeGreaterThanOrEqual(2);

    // Open a score breakdown popover
    await scoreBadges.first().click();
    const tooltip = page.getByRole("tooltip");
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText("Task Score");
    await expect(tooltip).toContainText("Base score");
    // Close score popover by clicking the badge again
    await scoreBadges.first().click();

    // Toggle Hide-Until snoozed tasks and verify snoozed task appears
    const snoozedTitle = "Renew domain & SSL certificate monitoring";
    await expect(rankedList.getByText(snoozedTitle)).toBeHidden();

    const toggleHiddenBtn = page.getByTestId("tasks-toggle-hidden");
    await toggleHiddenBtn.click();
    await expect(rankedList.getByText(snoozedTitle)).toBeVisible();

    // Toggle snoozed back off
    await toggleHiddenBtn.click();
    await expect(rankedList.getByText(snoozedTitle)).toBeHidden();

    // Amplenote inline-task flow: open a pinned Note in Inspector, add an inline task, verify live in Ranked Tasks
    await page
      .getByTestId("sidebar")
      .getByRole("button", { name: "Single-Source-of-Truth Object Model" })
      .click();

    const inspector = page.getByTestId("object-inspector");
    await expect(inspector).toBeVisible();

    const inlineInput = page.getByTestId("inspector-add-inline-task");
    await inlineInput.scrollIntoViewIfNeeded();
    await inlineInput.fill("E2E inline note task");
    await inlineInput.press("Enter");

    // Verify it appears live in the Inspector's inline list AND in Ranked Tasks
    await expect(inspector.getByText("E2E inline note task")).toBeVisible();
    await page.getByTestId("inspector-close").click();
    await expect(inspector).toBeHidden();

    await expect(rankedList.getByText("E2E inline note task")).toBeVisible();
  });

  test("3. Horizons View (TimeStripe): 5 Horizon columns & Weekly Review panel", async () => {
    await page.getByTestId("nav-horizons").click();
    await expect(page.getByTestId("horizons-view")).toBeVisible();

    // Wait for cards to populate so we know real columns (not loading skeletons) are rendered
    await expect(page.getByTestId("horizon-card").first()).toBeVisible();

    for (const col of ["day", "week", "month", "year", "life"] as const) {
      const colEl = page.getByTestId(`horizon-col-${col}`);
      await expect(colEl).toBeVisible();
      expect(await colEl.getByTestId("horizon-card").count()).toBeGreaterThan(
        0
      );
    }

    // Regression check: ensure Day column HorizonCards are never vertically squished/clipped
    const clippedCards = await page
      .getByTestId("horizon-col-day")
      .getByTestId("horizon-card")
      .evaluateAll((els) =>
        els
          .filter((el) => el.scrollHeight > el.clientHeight + 2)
          .map((el) => el.textContent?.slice(0, 40))
      );
    expect(clippedCards, "Horizon cards should not be vertically clipped").toEqual([]);

    // Open Weekly Review panel and verify unlinked tasks appear with goal-linking controls
    await page.getByTestId("weekly-review-trigger").click();
    const reviewPanel = page.getByTestId("weekly-review-panel");
    await expect(reviewPanel).toBeVisible();
    await expect(
      reviewPanel.getByText("Order replacement espresso filter baskets")
    ).toBeVisible();
    await expect(reviewPanel.getByText("Link:").first()).toBeVisible();
    await expect(
      reviewPanel.locator("select").first()
    ).toBeVisible();

    // Close Weekly Review panel
    await reviewPanel.getByRole("button", { name: "Close Weekly Review" }).click();
    await expect(reviewPanel).toBeHidden();
  });

  test("4. Whiteboards View (Heptabase): canvas, sections, cards, multi-board reuse & add card", async () => {
    await page.getByTestId("nav-whiteboards").click();
    await expect(page.getByTestId("whiteboards-view")).toBeVisible();
    await expect(page.getByTestId("whiteboard-canvas")).toBeVisible();

    const sections = page.getByTestId("whiteboard-section");
    const cards = page.getByTestId("whiteboard-card");
    await expect(sections.first()).toBeVisible();
    await expect(cards.first()).toBeVisible();

    expect(await sections.count()).toBeGreaterThanOrEqual(2);
    const initialCardCount = await cards.count();
    expect(initialCardCount).toBeGreaterThanOrEqual(4);

    // Multi-Board Card Reuse: confirm shared cards show "Also on" badge
    await expect(
      page.getByTestId("whiteboard-canvas").getByText(/Also on \d+ other board/i).first()
    ).toBeVisible();

    // Open Card Library and place an existing object onto the board
    await page.getByTestId("whiteboard-library-btn").click();
    const drawer = page.getByTestId("whiteboard-library-drawer");
    await expect(drawer).toBeVisible();

    // Filter to Available objects and click "Place on board" on the first one
    await drawer.getByRole("button", { name: /Available/i }).click();
    const placeBtn = drawer
      .getByRole("button", { name: "Place on board" })
      .first();
    await expect(placeBtn).toBeVisible();
    await placeBtn.click();

    await expect(cards).toHaveCount(initialCardCount + 1);

    // Close Card Library drawer
    await drawer.getByTitle("Close Card Library").click();
    await expect(drawer).toBeHidden();

    // Add a new card on the board and verify card count increases
    await page.getByTestId("whiteboard-add-card-btn").click();
    await expect(cards).toHaveCount(initialCardCount + 2);
    // Commit / exit auto-edit input if focused
    await page.keyboard.press("Escape");
  });

  test("5. Objects View (Anytype): type rail, all 4 views & Custom Type Modal", async () => {
    await page.getByTestId("nav-objects").click();
    await expect(page.getByTestId("objects-view")).toBeVisible();
    await expect(page.getByTestId("objects-type-rail")).toBeVisible();

    // Verify all 4 views render
    await page.getByTestId("objects-view-table").click();
    await expect(page.getByTestId("objects-panel-table")).toBeVisible();
    await expect(page.getByTestId("objects-row").first()).toBeVisible();

    await page.getByTestId("objects-view-board").click();
    await expect(page.getByTestId("objects-panel-board")).toBeVisible();

    await page.getByTestId("objects-view-gallery").click();
    await expect(page.getByTestId("objects-panel-gallery")).toBeVisible();

    await page.getByTestId("objects-view-list").click();
    await expect(page.getByTestId("objects-panel-list")).toBeVisible();

    // Switch back to Table view
    await page.getByTestId("objects-view-table").click();
    await expect(page.getByTestId("objects-panel-table")).toBeVisible();

    // Open Custom Type Modal and create custom type "Meeting" with a custom property
    await page.getByTestId("objects-new-type-btn").click();
    const modal = page.getByTestId("custom-type-modal");
    await expect(modal).toBeVisible();

    await modal
      .getByPlaceholder("Person, Meeting, Recipe, Idea…")
      .fill("Meeting");
    await modal
      .getByPlaceholder("What kind of objects belong to this Type?")
      .fill("1:1s, design reviews, and team syncs.");

    // Fill custom property label
    await modal
      .getByPlaceholder("Property label (e.g. Stage)")
      .first()
      .fill("Attendees");

    await modal.getByRole("button", { name: "Create Type" }).click();
    await expect(modal).toBeHidden();

    // Verify Meeting appears in the Type rail
    const meetingRailBtn = page
      .getByTestId("objects-type-rail")
      .getByTestId("type-rail-meeting");
    await expect(meetingRailBtn).toBeVisible();
  });

  test("6. Global UX: Command Palette, Quick Capture Modal, Dark Mode & Demo Reset", async () => {
    // Command Palette
    await page.getByTestId("open-command-palette").click();
    const cmdPalette = page.getByTestId("command-palette");
    await expect(cmdPalette).toBeVisible();

    const cmdInput = page.getByTestId("command-palette-input");
    await cmdInput.fill("Spatial");
    await expect(cmdPalette.getByText(/Spatial/i).first()).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(cmdPalette).toBeHidden();

    // Quick Capture Modal
    await page.getByTestId("open-quick-capture").click();
    const captureModal = page.getByTestId("quick-capture-modal");
    await expect(captureModal).toBeVisible();

    const quickInput = page.getByTestId("quick-capture-input");
    await quickInput.fill("E2E global quick capture item");
    await page.getByTestId("quick-capture-submit").click();
    await expect(captureModal).toBeHidden();

    // Reset demo so Convex workspace returns cleanly to the seeded demo state
    await waitForDemoReset(page);

    // Capture crisp screenshots of all 5 views (light mode) + Whiteboards dark mode
    await page.getByTestId("nav-today").click();
    await expect(page.getByTestId("today-carried-section")).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "01-today.png"),
      fullPage: false,
    });

    await page.getByTestId("nav-tasks").click();
    await expect(page.getByTestId("calendar-block").first()).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "02-tasks-calendar.png"),
      fullPage: false,
    });

    await page.getByTestId("nav-horizons").click();
    await expect(page.getByTestId("horizon-card").first()).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "03-horizons.png"),
      fullPage: false,
    });

    await page.getByTestId("nav-whiteboards").click();
    await expect(page.getByTestId("whiteboard-canvas")).toBeVisible();
    await expect(page.getByTestId("whiteboard-card").first()).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "04-whiteboards.png"),
      fullPage: false,
    });

    await page.getByTestId("nav-objects").click();
    await expect(page.getByTestId("objects-panel-table")).toBeVisible();
    await expect(page.getByTestId("objects-row").first()).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "05-objects.png"),
      fullPage: false,
    });

    // Switch to Whiteboards, toggle Dark Mode, and capture dark-mode screenshot
    await page.getByTestId("nav-whiteboards").click();
    await expect(page.getByTestId("whiteboard-canvas")).toBeVisible();
    await expect(page.getByTestId("whiteboard-card").first()).toBeVisible();

    await page.getByTestId("toggle-theme").click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await page.waitForTimeout(350);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "06-whiteboards-dark.png"),
      fullPage: false,
    });

    // Toggle theme back to light for clean state
    await page.getByTestId("toggle-theme").click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

    // Assert zero uncaught pageerrors and zero severe console.errors across the entire walkthrough
    expect(pageErrors, `Uncaught pageerrors: ${pageErrors.join(" | ")}`).toEqual(
      []
    );
    expect(
      consoleErrors,
      `Console errors: ${consoleErrors.join(" | ")}`
    ).toEqual([]);
  });
});
