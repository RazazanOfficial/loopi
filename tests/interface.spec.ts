import { test, expect, click, button, sample } from "./fixtures";
for (const width of [375, 1366]) {
  test.describe("Guide at " + width, () => {
    test.use({
      guide: true,
      viewport: { width, height: 800 },
      hasTouch: width < 500,
      isMobile: width < 500,
    });
    test("remember only finished guides and keep the spotlight clear", async ({
      page: p,
    }) => {
      async function finish() {
        const tour = p.locator(".tour");
        await expect(tour).toBeVisible();
        for (let n = 0; n < 25; n++) {
          const card = await tour.locator("article").boundingBox(),
            ring = await tour.locator(".ring").boundingBox();
          expect(card!.x).toBeGreaterThanOrEqual(0);
          expect(card!.x + card!.width).toBeLessThanOrEqual(width);
          expect(
            card!.y > ring!.y + ring!.height ||
              card!.y + card!.height < ring!.y,
          ).toBeTruthy();
          if (await button(p, "Done").isVisible()) {
            await click(p, "Done");
            break;
          }
          await click(p, "Next");
        }
        await expect(tour).toHaveCount(0);
      }
      await p.goto("/");
      await click(p, "Next");
      await click(p, "Close guide");
      await p.reload();
      await finish();
      await p.reload();
      await expect(p.locator(".sample")).toHaveCount(4);
      await expect(p.locator(".tour")).toHaveCount(0);
      await p.locator(".sample").first().click();
      await finish();
      await click(p, "Back");
      await p.locator(".sample").last().click();
      await expect(p.locator(".mainplay")).toBeEnabled();
      await expect(p.locator(".tour")).toHaveCount(0);
    });
  });
}
test("inline effects, mute, particles and motion preferences", async ({
  page: p,
}) => {
  const requests: string[] = [];
  p.on("request", (r) => {
    if (/\.wav|captions\/index/.test(r.url())) requests.push(r.url());
  });
  const starts: number[] = [],
    decoded: number[] = [];
  await p.exposeFunction("recordSound", (n: number) => starts.push(n));
  await p.exposeFunction("decodedSound", (n: number) => decoded.push(n));
  await p.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.context.state === "running")
        Reflect.get(window, "recordSound")(this.buffer.duration);
      start.apply(this, args);
    };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (...args) {
      const b = await decode.apply(this, args);
      Reflect.get(window, "decodedSound")(b.duration);
      return b;
    };
  });
  await p.goto("/");
  await click(p, "Start practice");
  await expect.poll(() => decoded.length).toBe(6);
  expect(decoded.every((n) => n > 0)).toBeTruthy();
  await expect.poll(() => starts.length).toBe(1);
  await p.locator(".sample").first().click();
  const entry = p.locator(".entry");
  await entry.pressSequentially("th", { delay: 35 });
  await expect.poll(() => starts.length).toBe(3);
  await expect(p.locator(".keySpark").first()).toBeAttached();
  await click(p, "Sound effects");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await expect(p.locator(".keySpark")).toHaveCount(0);
  await entry.press("End");
  await entry.press("e");
  await expect(p.locator(".keySpark")).toHaveCount(0);
  expect(starts).toHaveLength(3);
  await click(p, "Sound effects");
  await click(p, "Settings");
  await click(p, "Sound");
  await click(p, "Pop");
  await expect.poll(() => starts.length).toBe(5);
  expect(requests).toEqual([]);
});
test.describe("Existing installations", () => {
  test.use({ guide: true });
  test("preferences and guide completion survive the rename", async ({
    page: p,
  }) => {
    await p.addInitScript(() => {
      localStorage.setItem("looply-guide-home", "done");
      localStorage.setItem(
        "looply-v2",
        JSON.stringify({
          state: { p: { dark: true, font: "DM" } },
          version: 0,
        }),
      );
    });
    await p.goto("/");
    await expect(p.locator("html")).toHaveClass(/dark/);
    await expect(p.locator(".tour")).toHaveCount(0);
    await click(p, "Toggle dark mode");
    await p.reload();
    await expect(p.locator("html")).not.toHaveClass(/dark/);
  });
});
