import { Stats } from "../src/Progress";
import { describe, it, expect, vi } from "vitest";
import { defaults, clean, locate, seek, gaps } from "../src/engine";
import {
  sharedExercise,
  captions,
  videoID,
  identify,
  searchLyrics,
  type Line,
} from "../src/services";
import { Playback } from "../src/playback";
const lines: Line[] = [
  [5, 8, "First"],
  [8, 10, "Second"],
  [13, 17, "Third"],
];
describe("Timing", () => {
  it("distinguishes gaps and consecutive lines", () => {
    expect(locate(lines, 3)).toEqual({ current: -1, next: 0 });
    expect(locate(lines, 8).current).toBe(1);
    expect(locate(lines, 11)).toEqual({ current: -1, next: 2 });
    expect(seek(lines, 15, 0, 1)).toBe(12);
    expect(seek(lines, 16, 2, 1)).toBe(14);
    expect(seek(lines, 11, 0, 1)).toBe(11);
  });
  it("keeps playing a solved line and pauses an unfinished one", () => {
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("document", { visibilityState: "hidden" });
    vi.useFakeTimers();
    let t = 0;
    const c = new Playback(lines, defaults, vi.fn(), vi.fn(), vi.fn());
    const a = (c.player = {
      time: () => t,
      seek: vi.fn(),
      play: vi.fn(),
      pause: vi.fn(),
      duration: () => 20,
      dispose: vi.fn(),
      rate: vi.fn(),
    });
    c.playing = true;
    c.tick();
    expect(c.waiting).toBe(true);
    t = 5;
    c.tick();
    expect(c.waiting).toBe(false);
    c.solve();
    expect(a.seek).not.toHaveBeenCalled();
    t = 8;
    c.tick();
    expect(c.active).toBe(1);
    t = 10;
    c.tick();
    expect(c.held).toBe(true);
    expect(a.pause).toHaveBeenCalledOnce();
    c.solve();
    vi.advanceTimersByTime(450);
    expect(a.play).toHaveBeenCalledOnce();
    c.playing = true;
    t = 11;
    c.tick();
    expect(c.waiting).toBe(true);
    t = 13;
    c.tick();
    expect(c.active).toBe(2);
    expect(c.waiting).toBe(false);
    c.go(1);
    expect(a.seek).toHaveBeenCalledWith(7);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});
it("extracts IDs safely", () => {
  for (const channel of [
    "youtu.be/",
    "www.youtube.com/watch?v=",
    "music.youtube.com/watch?v=",
    "youtube.com/shorts/",
  ])
    expect(videoID("https://" + channel + "dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  expect(
    videoID("https://fake.youtube.com/watch?v=dQw4w9WgXcQ"),
  ).toBeUndefined();
});
it("separates live event names from the song", async () => {
  const title =
    "Billie Eilish – WILDFLOWER (Live From The iHeartRadio Music Awards, 2025)";
  const song = identify(title, "BillieEilishVEVO")!;
  expect(song).toMatchObject({
    artist: "Billie Eilish",
    track: "WILDFLOWER",
    live: true,
  });
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes("clashgram")) return new Response(null, { status: 404 });
    if (url.includes("/get/12"))
      return Response.json({ syncedLyrics: "[00:07] Correct" });
    if (url.includes("Awards")) return Response.json([]);
    return Response.json(
      ["Wrong Artist", "Billie Eilish"].map((artistName, i) => ({
        artistName,
        trackName: "Wildflower",
        duration: 260,
        id: 11 + i,
        hasSyncedLyrics: true,
      })),
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  try {
    const result = await searchLyrics("video", title, song);
    expect(result.approximate).toBe(true);
    expect(result.lines[0]).toEqual([7, 11, "Correct"]);
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(3);
  } finally {
    vi.unstubAllGlobals();
  }
});
it("handles Topic channels and official videos", () => {
  expect(identify("Song", "Artist - Topic")).toMatchObject({
    artist: "Artist",
    track: "Song",
  });
  expect(identify("Artist - Song (Official Music Video)", "")).toMatchObject({
    artist: "Artist",
    track: "Song",
  });
  expect(identify("Lecture 3", "University")).toBeUndefined();
});
it("adjusts line timing without a media seek", () => {
  vi.stubGlobal("window", globalThis);
  const c = new Playback(lines, defaults, vi.fn(), vi.fn(), vi.fn());
  const seek = vi.fn();
  c.player = {
    time: () => 8,
    seek,
    play: vi.fn(),
    pause: vi.fn(),
    duration: () => 60,
    dispose: vi.fn(),
    rate: vi.fn(),
  };
  c.offset = 0.5;
  c.retime();
  expect(c.active).toBe(0);
  c.offset = -0.5;
  c.retime();
  expect(c.active).toBe(1);
  expect(seek).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});
it("covers timed text formats", () => {
  expect(
    captions(
      "WEBVTT\n\n00:01.120 --> 00:04.500 align:start\n<b>Hello</b>\nworld",
    ),
  ).toEqual([[1.12, 4.5, "Hello world"]]);
  expect(captions("1\r\n00:00:02,100 --> 00:00:03,500\r\nHello")).toEqual([
    [2.1, 3.5, "Hello"],
  ]);
  expect(captions("0:02\nhello\n0:07 there")).toHaveLength(2);
  expect(captions("[00:02.03] hey")[0][0]).toBe(2.03);
});
it("respects grading settings", () => {
  expect(clean("It’s   me!", defaults)).toBe("its me");
  expect(
    clean("It’s   me!", {
      ...defaults,
      apostrophe: true,
      punctuation: true,
      caseSensitive: true,
    }),
  ).toBe("It's me!");
  expect(clean("café", { ...defaults, accents: false })).toBe("cafe");
  expect(gaps(10, 40)).toHaveLength(4);
});
it("repeats after a delay and cancels pending repeats on navigation", () => {
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", { visibilityState: "hidden" });
  vi.useFakeTimers();
  const c = new Playback(
    lines,
    { ...defaults, end: "Repeat" },
    vi.fn(),
    vi.fn(),
    vi.fn(),
  );
  const a = (c.player = {
    time: () => 8,
    seek: vi.fn(),
    play: vi.fn(),
    pause: vi.fn(),
    duration: () => 20,
    dispose: vi.fn(),
    rate: vi.fn(),
  });
  c.playing = true;
  c.tick();
  vi.advanceTimersByTime(990);
  expect(a.seek).not.toHaveBeenCalled();
  vi.advanceTimersByTime(10);
  expect(a.seek).toHaveBeenCalledWith(4);
  c.state("playing");
  vi.advanceTimersByTime(1500);
  c.tick();
  c.go(2);
  vi.advanceTimersByTime(1100);
  expect(a.seek).toHaveBeenLastCalledWith(12);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("accepts Loopi share links and rejects lookalikes", () => {
  const base = "http://localhost:5173/";
  expect(
    sharedExercise(base + "?v=wlft-t-MQuE&mode=Arrange&speed=1.5", base),
  ).toEqual({ id: "wlft-t-MQuE", mode: "Arrange", speed: 1.5 });
  expect(
    sharedExercise("https://localhost.evil.org/?v=wlft-t-MQuE", base),
  ).toBeUndefined();
});

it.each(["Pause", "Repeat", "Continue"])(
  "Watch respects %s without scoring missed answers",
  (end) => {
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("document", { visibilityState: "hidden" });
    vi.useFakeTimers();
    try {
      const missed = vi.fn();
      const c = new Playback(
        lines,
        { ...defaults, mode: "Watch", end },
        vi.fn(),
        missed,
        vi.fn(),
      );
      const a = (c.player = {
        time: () => 8,
        seek: vi.fn(),
        play: vi.fn(),
        pause: vi.fn(),
        duration: () => 20,
        dispose: vi.fn(),
        rate: vi.fn(),
      });
      c.playing = true;
      c.tick();
      expect(c.held).toBe(end !== "Continue");
      if (end === "Pause") {
        expect(a.pause).toHaveBeenCalledOnce();
        c.play();
        expect(a.seek).not.toHaveBeenCalled();
        expect(a.play).toHaveBeenCalledOnce();
      }
      if (end === "Repeat") {
        vi.advanceTimersByTime(999);
        expect(a.seek).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(a.seek).toHaveBeenCalledWith(4);
      } else expect(c.active).toBe(1);
      expect(missed).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  },
);
it("decays after 1.5s, freezes during gaps and resets on errors", () => {
  const s = new Stats();
  for (let i = 0; i < 5; i++) s.word(0, i, 1000);
  expect(s.combo(2499)).toBe(5);
  s.freeze(true, 2400);
  expect(s.combo(50000)).toBe(5);
  s.freeze(false, 3900);
  expect(s.combo(4000)).toBe(4);
  expect(s.combo(4350)).toBe(3);
  expect(s.combo(9000)).toBe(0);
  s.finish(0);
  s.finish(1);
  expect(s.best).toBe(2);
  s.mistake(2);
  s.finish(2);
  expect(s.streak).toBe(0);
});
it("prefers an exact recording over studio timing and falls back on a failed lookup", async () => {
  const song = {
    artist: "Sample",
    track: "Walk",
    live: true,
    full: "Walk (Live in June)",
  };
  const lookup = async (fail: boolean) => {
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("yt_id")) return new Response(null, { status: 404 });
      if (url.includes("clashgram")) {
        const candidate = {
          id: 24,
          title: song.full,
          artist: song.artist,
          durationMs: 120000,
          syncType: "line",
        };
        if (url.includes("/search"))
          return Response.json({ results: [candidate] });
        return fail
          ? new Response(null, { status: 500 })
          : Response.json({
              ...candidate,
              lines: [{ start: 400, end: 2500, text: "Hi" }],
            });
      }
      if (url.includes("/get/"))
        return Response.json({ syncedLyrics: "[00:04] Hello" });
      return Response.json([
        {
          id: 1,
          trackName: song.track,
          artistName: song.artist,
          duration: 116,
          hasSyncedLyrics: true,
        },
      ]);
    });
    return searchLyrics("test", "Walk", song);
  };
  try {
    const hit = await lookup(false);
    expect(hit.lines[0]).toEqual([0.4, 2.5, "Hi"]);
    expect(hit.selected?.key).toBe("w24");
    expect((await lookup(true)).lines[0][2]).toBe("Hello");
  } finally {
    vi.unstubAllGlobals();
  }
});
it("excludes the time between completed lines from typing speed", () => {
  const stats = new Stats();
  stats.typing(100);
  stats.typing(900);
  stats.finish(0);
  stats.freeze(true, 900);
  stats.freeze(false, 19000);
  stats.typing(19400);
  expect(stats.elapsed).toBe(800);
  stats.word(1, 1, 19400);
  stats.mistake(1);
  expect(stats.combo(19401)).toBe(0);
});
