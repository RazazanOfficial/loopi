import { test, expect, click, sample, button, advance } from "./fixtures";
test("type, correct a typo, replay and change speed", async ({ page: p }) => {
  await sample(p, "Type");
  const entry = p.locator(".entry");
  await entry.pressSequentially("thx");
  await expect(p.locator(".sentence .wrong")).toHaveCount(1);
  await entry.press("Backspace");
  await entry.press("e");
  await expect(p.locator(".fixed")).toHaveCount(1);
  await entry.pressSequentially(" train le");
  await expect(entry).toHaveValue("le");
  await expect(p.locator(".metrics")).toContainText("accuracy");
  await entry.pressSequentially("aves at noon");
  await expect(p.locator(".solved")).toBeVisible();
  await expect(button(p, "Pause")).toBeVisible();
  await advance(p, 4);
  await expect(p.locator(".lineMenu")).toContainText("2 / 2");
  await click(p, "Stop");
  await click(p, "Next line");
  await click(p, "Previous line");
  await click(p, "Speed 1×");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await expect(p.locator(".buttons")).toContainText("1.25");
  await click(p, "Settings");
  await click(p, "Typing");
  await p.getByRole("switch", { name: "Match case" }).click();
  await click(p, "Text");
  await click(p, "Practice font DM Sans Variable");
  await p.getByRole("menuitemradio", { name: "Inter", exact: true }).click();
  await click(p, "Data");
  await click(p, "Reset preferences");
  await click(p, "Close");
});
test("write hints, confirmation, fullscreen, replay, score and history", async ({
  page: p,
}) => {
  await sample(p, "Write");
  await click(p, "Fullscreen");
  await expect
    .poll(() => p.evaluate(() => !!document.fullscreenElement))
    .toBe(true);
  await click(p, "Exit fullscreen");
  await click(p, "Line end Pause");
  await expect(p.getByRole("menuitemradio", { name: "Continue" })).toHaveCount(
    0,
  );
  await p.getByRole("menuitemradio", { name: "Repeat" }).click();
  await click(p, "Repeat delay 1s");
  await p.getByRole("menuitemradio", { name: "0s", exact: true }).click();
  await click(p, "Play");
  await advance(p, 4);
  await expect(p.locator("[data-kind=warn]")).toBeVisible();
  await expect(button(p, "Pause")).toBeVisible();
  await click(p, "Pause");
  const entry = p.locator(".entry");
  await entry.pressSequentially("the train le");
  await click(p, "Hint");
  await expect(p.locator(".sentence .clue")).toHaveText("a");
  await entry.press("x");
  await entry.press("Alt+h");
  await expect(p.locator(".sentence .clue")).toHaveText("a");
  await click(p, "Show answer");
  await expect(p.locator(".answerKey")).toHaveCount(0);
  await click(p, "Are you sure?");
  await expect(entry).toHaveValue("lex");
  await expect(p.locator(".answerKey")).toContainText("The train");
  await entry.fill("leaves at noon");
  await expect(p.locator(".solved")).toBeVisible();
  await expect(button(p, "Pause")).toBeVisible();
  await advance(p, 4);
  await expect(entry).toBeVisible();
  await entry.pressSequentially("meet me at the station");
  await expect(p.locator(".solved")).toBeVisible();
  await p.evaluate(() => window.player.state(0));
  await expect(p.locator(".totals")).toContainText("2/2");
  await click(p, "Choose another video");
  await expect(p.locator(".recentTable")).toBeVisible();
});
test("arrange by dragging and using suggested tiles", async ({ page: p }) => {
  await sample(p, "Arrange", 1);
  const word = p.locator(".pool button").first();
  const box = (await word.boundingBox())!,
    tray = (await p.locator(".selected").boundingBox())!;
  await p.mouse.move(box.x + 10, box.y + 10);
  await p.mouse.down();
  await p.mouse.move(tray.x + 40, tray.y + 16, { steps: 10 });
  await p.mouse.up();
  await expect(p.locator(".selected button")).toHaveCount(1);
  await p.waitForTimeout(100);
  await click(p, "Check");
  await expect(p.locator("[data-kind=bad]")).toBeVisible();
  await p.locator(".selected button").click();
  for (const word of ["One", "step", "at", "a", "time."]) {
    await click(p, "Hint");
    await expect(p.locator(".pool .clue")).toContainText(word);
    await p.locator(".pool .clue").click();
  }
  await expect(p.locator(".solved")).toBeVisible();
});
test("fill hints stay local and correct words lock", async ({ page: p }) => {
  await sample(p, "Fill", 2);
  const first = p.getByLabel("Word 2", { exact: true }),
    last = p.getByLabel("Word 4", { exact: true });
  await last.fill("t");
  await click(p, "Hint");
  await expect(p.locator(".gapHint")).toHaveText("th");
  await first.fill("wrong");
  await expect(first).toBeEditable();
  await first.fill("me");
  await expect(first).not.toBeEditable();
  await expect(last).toBeFocused();
  await last.fill("this");
  await expect(p.locator(".solved")).toBeVisible();
});
test("Watch allows Continue and keeps its menu open across line changes", async ({
  page: p,
}) => {
  await sample(p, "Watch", 3);
  await click(p, "Line end Pause");
  await p.getByRole("menuitemradio", { name: "Continue" }).click();
  await click(p, "Play");
  await click(p, "Line end Continue");
  await advance(p, 2);
  await expect(p.locator(".lineMenu")).toContainText("2 / 2");
  await expect(p.getByRole("menu")).toBeVisible();
  await expect(p.locator(".metrics")).not.toContainText("accuracy");
  await p.keyboard.press("Escape");
  await click(p, "Type");
  await expect(button(p, "Line end Pause")).toBeVisible();
});
test("a mistake locks the caret even across spaces and pasted text", async ({
  page: p,
}) => {
  await sample(p, "Type");
  const entry = p.locator(".entry");
  await entry.pressSequentially("thx train");
  await expect(entry).toHaveValue("thx");
  await expect(p.locator(".sentence .wrong.cursor")).toHaveCount(1);
  await entry.press("Backspace");
  await entry.pressSequentially("e tr ");
  await expect(entry).toHaveValue("tr ");
  await entry.press("Backspace");
  await entry.fill("trxin leaves");
  await expect(entry).toHaveValue("trx");
});
test("change caption timing and return to Auto without restarting playback", async ({
  page: p,
}) => {
  await p.route("https://clashgram.org/**", (route) =>
    route.fulfill({
      json: {
        id: 123,
        title: "Lose Yourself",
        artist: "Eminem",
        syncType: "word",
        durationMs: 60000,
        lines: [
          {
            start: 0,
            end: 4000,
            text: "Slow down",
            words: [
              { text: "Slow", start: 0, end: 1100 },
              { text: "down", start: 1100, end: 4000 },
            ],
          },
        ],
      },
    }),
  );
  await sample(p, "Watch");
  await click(p, "Play");
  await advance(p, 1.3);
  await expect(p.locator(".singing")).toContainText("down");
  await click(p, "Choose captions");
  await p.locator(".choices button").nth(2).click();
  await expect(p.locator(".watch")).toContainText("The train");
  expect(await p.evaluate(() => window.player.time)).toBe(1.3);
  await click(p, "Choose captions");
  await p.locator(".choices button").first().click();
  await expect(p.locator(".watch")).toContainText("Slow down");
  await expect(p.locator(".captionControls a")).toHaveAttribute(
    "href",
    "https://clashgram.org",
  );
});
test("auto uses video duration and a failed switch leaves the current exercise intact", async ({
  page: p,
}) => {
  await p.route("https://lrclib.net/**", (route) => {
    const url = route.request().url();
    if (url.includes("/get/3")) return route.fulfill({ status: 404 });
    if (url.includes("/get/"))
      return route.fulfill({
        json: {
          syncedLyrics: url.endsWith("2")
            ? "[00:00] Exact length"
            : "[00:00] Long version",
        },
      });
    return route.fulfill({
      json: [90, 60, 120].map((duration, i) => ({
        id: i + 1,
        trackName: "Lose Yourself",
        artistName: "Eminem",
        duration,
        hasSyncedLyrics: true,
      })),
    });
  });
  await sample(p, "Type");
  await expect(p.locator(".sentence")).toHaveText("Exact length");
  await p.locator(".entry").pressSequentially("ex");
  await click(p, "Choose captions");
  await p.locator(".choices button").last().click();
  await expect(p.locator("dialog")).toContainText("unavailable");
  await click(p, "Close");
  await expect(p.locator(".entry")).toHaveValue("ex");
});
test("studio fits typical displays and sync can be adjusted and reset", async ({
  page: p,
}) => {
  await sample(p, "Type");
  for (const [width, height] of [
    [1366, 768],
    [1440, 900],
    [1280, 640],
    [390, 844],
    [320, 640],
  ]) {
    await p.setViewportSize({ width, height });
    await expect
      .poll(() =>
        p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    if (width >= 960)
      await expect
        .poll(() =>
          p.evaluate(
            () => document.documentElement.scrollHeight <= innerHeight + 1,
          ),
        )
        .toBe(true);
  }
  await click(p, "Increase Sync");
  await expect(p.getByLabel("Sync", { exact: true })).toHaveValue("0.5");
  await click(p, "Reset sync");
  await expect(p.getByLabel("Sync", { exact: true })).toHaveValue("0");
});
