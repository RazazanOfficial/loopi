import { test, click, expect, button } from "./fixtures";
test("import local audio without a network upload", async ({ page: p }) => {
  await p.goto("/");
  await click(p, "Import files");
  const wav = Buffer.alloc(160044);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  await p
    .locator("input[type=file]")
    .first()
    .setInputFiles({ name: "silence.wav", mimeType: "audio/wav", buffer: wav });
  await p.fill("textarea", "0:02\nhello\n0:07\ngood day");
  await p.locator("dialog .primary").click();
  await expect(p.locator(".interlude")).toBeVisible();
  await click(p, "Decrease Sync");
  await expect(p.getByLabel("Sync", { exact: true })).toHaveValue("-0.5");
  await click(p, "Line end Pause");
  await p.getByRole("menuitemradio", { name: "Repeat" }).click();
  await click(p, "Repeat delay 1s");
  await p.getByRole("menuitemradio", { name: "3s" }).click();
  await expect(p.locator(".delay")).toContainText("3s");
});
test("missing text, manual transcript, pre-roll and narrow screens", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.fill(".url input", "https://youtu.be/TESTVIDEO01");
  await click(p, "Start practice");
  await expect(p.locator("[data-kind=bad]")).toBeVisible();
  await expect(p.locator("dialog")).toHaveCount(0);
  await click(p, "Import files");
  await p.fill("textarea", "0:10\nhello there\n0:24\ngood day");
  await p.locator("dialog .primary").click();
  await click(p, "Skip to line");
  const clock = () => p.evaluate(() => window.player.time);
  expect(await clock()).toBe(10);
  await click(p, "Increase Sync");
  expect(await clock()).toBe(10);
  await click(p, "Next line");
  expect(await clock()).toBe(23.5);
  await p.locator(".track input").fill("25");
  expect(await clock()).toBe(23.5);
  await p.locator(".track input").fill("20");
  expect(await clock()).toBe(20);
  await click(p, "Skip to line");
  for (const width of [320, 390, 768, 900, 1024, 1366]) {
    await p.setViewportSize({ width, height: 768 });
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
});
test("song retry and touch controls", async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 844 });
  await p.goto("/");
  await p.fill(".url input", "https://youtu.be/TESTVIDEO02");
  await click(p, "Start practice");
  await p.locator(".songFix summary").click();
  await p.fill("[aria-label=Artist]", "Eminem");
  await p.fill('[aria-label="Song title"]', "Lose Yourself");
  await click(p, "Find lyrics");
  await expect(button(p, "Play")).toBeEnabled();
  await click(p, "Decrease Sync");
  await expect(p.getByLabel("Sync", { exact: true })).toHaveValue("-0.5");
});
