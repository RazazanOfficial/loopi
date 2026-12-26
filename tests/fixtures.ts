import { test as base, expect, type Page } from "@playwright/test";
declare global {
  interface Window {
    player: { time: number; state: (s: number) => void };
  }
}

const lines: Record<string, string> = {
  Eminem: "[00:00] The train leaves at noon.\n[00:04] Meet me at the station.",
  "Taylor Swift": "[00:00] One step at a time.\n[00:03] Keep going.",
  "Imagine Dragons":
    "[00:00] Let me try this first.\n[00:04] Listen carefully.",
  "Billie Eilish": "[00:00] Practice today.\n[00:02] Practice tomorrow.",
};
export const test = base.extend<{ guide: boolean }>({
  guide: [false, { option: true }],
  page: async ({ page, guide }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    if (!guide)
      await page.addInitScript(() => {
        for (const key of ["home", "practice"])
          localStorage.setItem("loopi-guide-" + key, "done");
      });
    await page.route("https://noembed.com/**", (route) =>
      route.fulfill({ json: { title: "Example video" } }),
    );
    await page.route("https://clashgram.org/**", (route) =>
      route.fulfill({ status: 404 }),
    );
    await page.route("https://lrclib.net/**", (route) => {
      const params = new URL(route.request().url()).searchParams;
      const artistName = params.get("artist_name") || "";
      return route.fulfill({
        json: [
          {
            id: 1,
            duration: 60,
            hasSyncedLyrics: true,
            artistName,
            trackName: params.get("track_name"),
            syncedLyrics: lines[artistName],
          },
        ],
      });
    });
    // A controlled media clock lets tests cross a line boundary without streaming video.
    await page.route("https://www.youtube.com/iframe_api", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.YT={Player:class {
   constructor(node,options){window.player=this;this.options=options;this.time=0;setTimeout(()=>options.events.onReady({target:this}),10)}
   destroy(){} seekTo(t){this.time=t} getCurrentTime(){return this.time} getDuration(){return 60}
   setPlaybackRate(){} playVideo(){this.state(1)} pauseVideo(){this.state(2)}
   state(data){this.options.events.onStateChange({data})}
 }};window.onYouTubeIframeAPIReady()`,
      }),
    );
    await use(page);
    expect(errors).toEqual([]);
  },
});
export { expect };
export const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first();
export const click = (p: Page, name: string) => button(p, name).click();
export async function sample(p: Page, mode: string, index = 0) {
  await p.goto("/");
  await click(p, mode);
  await p.locator(".sample").nth(index).click();
  await expect(p.locator(".mainplay")).toBeEnabled();
}
export async function advance(p: Page, t: number) {
  // Small ticks emulate playback. Large jumps are treated as manual seeks.
  const start = await p.evaluate(() => window.player.time);
  for (let next = start; next < t;) {
    next = Math.min(t, next + 1);
    await p.evaluate((time) => {
      window.player.time = time;
    }, next);
    await p.waitForTimeout(120);
  }
}
