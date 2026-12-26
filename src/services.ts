import { searchLyrics, type Version } from "./versions";
export { searchLyrics };
export type Line = [
  number,
  number,
  string,
  { text: string; start: number; end: number }[]?,
];
export type Lesson = {
  title: string;
  id: string;
  lines: Line[];
  source: string;
  approximate?: boolean;
  url?: string;
  versions?: Version[];
  selected?: Version;
};
export const samples = [
  { id: "xFYQQPAOz7Y", title: "Lose Yourself", by: "Eminem" },
  { id: "wIft-t-MQuE", title: "...Ready For It?", by: "Taylor Swift" },
  { id: "D9G1VOjN_84", title: "Enemy", by: "Imagine Dragons ft. JID" },
  { id: "V1Pl8CzNzCw", title: "lovely", by: "Billie Eilish & Khalid" },
];
export function videoID(value: string) {
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return;
    const host = url.hostname.replace(/^(www|music|m)\./, "");
    const [, path, part] = url.pathname.split("/");
    const id =
      host === "youtu.be"
        ? path
        : host === "youtube.com"
          ? path === "watch"
            ? url.searchParams.get("v")
            : /^(shorts|embed|live)$/.test(path)
              ? part
              : null
          : null;
    if (id && /^[\w-]{11}$/.test(id)) return id;
  } catch {}
}
export const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/['’‘]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
const clock = (t: string) =>
  t
    .replace(",", ".")
    .split(":")
    .reduce((n, x) => n * 60 + Number(x), 0);
export function captions(input: string): Line[] {
  const rows: [number, number | null, string][] = [];
  let current: (typeof rows)[number] | null = null;
  const stamp = /^(\d+(?::\d{1,2}){1,2}(?:[.,]\d+)?)/;
  for (let line of input.replace(/\r/g, "").split("\n")) {
    line = line.trim();
    const lrc = [...line.matchAll(/\[(\d+:\d+(?:\.\d+)?)\]/g)];
    if (lrc.length) {
      for (const m of lrc)
        rows.push([
          clock(m[1]),
          null,
          line.slice(line.lastIndexOf("]") + 1).trim(),
        ]);
      current = null;
    } else if (stamp.test(line)) {
      const start = line.match(stamp)![1];
      let rest = line.slice(start.length).trim(),
        end = null;
      if (rest.startsWith("-->")) {
        const match = rest.slice(3).trim().match(stamp);
        if (!match) continue;
        end = clock(match[1]);
        rest = "";
      }
      current = [clock(start), end, rest];
      rows.push(current);
    } else if (!line) current = null;
    else if (current) current[2] += " " + line;
  }
  rows.sort((a, b) => a[0] - b[0]);
  return rows
    .map<Line>(([s, e, t], i) => {
      const next = rows[i + 1]?.[0];
      const clean = t
        .replace(/<[^>]*>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, " ")
        .trim();
      return [
        s,
        e ??
          Math.min(
            next ?? Infinity,
            s + Math.min(10, Math.max(4, clean.split(" ").length * 0.6 + 1)),
          ),
        clean,
      ];
    })
    .filter(([s, e, t]) => e > s && normalize(t) && !/^\[.*\]$/.test(t));
}
export function identify(title: string, author: string) {
  const live =
    /\b(live|acoustic|concert|unplugged|session|performance)\b/i.test(title);
  const basic = title
    .replace(/\s*\|.*/, "")
    .replace(
      /\([^)]*(video|audio|lyric|official|remaster|visualizer|\bhd\b|\b4k\b)[^)]*\)|\[[^\]]*\]/gi,
      "",
    )
    .trim();
  const parts = basic.split(/\s+[-–—]\s+/);
  const split = parts.length > 1;
  const artist = split
    ? parts.shift()!
    : author.replace(/( - Topic|VEVO)$/i, "");
  const full = parts.join(" - ").trim();
  const track = full
    .replace(
      /\s*\([^)]*\b(live|acoustic|concert|unplugged|session|performance)\b[^)]*\)/gi,
      "",
    )
    .replace(/\s+-\s+(live|acoustic|unplugged)\b.*/i, "")
    .trim();
  if (
    !artist ||
    !track ||
    (!/ - Topic$|VEVO$/i.test(author) && !split && !live)
  )
    return;
  return { artist: artist.trim(), track, full, live };
}
async function json(url: string, timeout = 5500) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    credentials: "omit",
  });
  if (!r.ok) throw Error();
  return r.json();
}

// Optional project-owned VTT files. An empty collection makes no requests.
const bundledCaptions = import.meta.glob<string>("./captions/*.vtt", {
  query: "?raw",
  import: "default",
});
async function fromCatalog(id: string): Promise<Lesson | undefined> {
  const load = bundledCaptions["./captions/" + id + ".vtt"];
  if (!load) return;
  try {
    const lines = captions(await load());
    if (lines.length)
      return {
        id,
        title:
          samples.find((sample) => sample.id === id)?.title ?? "YouTube video",
        lines,
        source: "Video captions",
      };
  } catch {
    /* Continue with the usual lookup when a chunk is unavailable. */
  }
}
export async function lookup(
  id: string,
  status: (msg: string) => void,
): Promise<Lesson> {
  status("Finding timed text…");
  const exact = await fromCatalog(id);
  if (exact) return exact;
  const sample = samples.find((s) => s.id === id);
  if (sample) {
    const artist = sample.by.split(/ ft\. | & /)[0];
    const search = await searchLyrics(id, sample.by + " – " + sample.title, {
      artist,
      track: sample.title,
      full: sample.title,
      live: false,
    });
    return search;
  }
  const videoUrl = "https://www.youtube.com/watch?v=" + id;
  let title = "YouTube video";
  for (const url of [
    "https://noembed.com/embed?url=" + videoUrl,
    "https://www.youtube.com/oembed?format=json&url=" +
      encodeURIComponent(videoUrl),
  ]) {
    try {
      const meta = await json(url);
      if (!meta?.title) continue;
      title = meta.title;
      const song = identify(title, meta.author_name || "");
      if (song) {
        status("Finding lyrics for " + song.track + "…");
        return searchLyrics(id, title, song);
      }
      break;
    } catch {}
  }
  return {
    id,
    title,
    lines: [],
    source: title === "YouTube video" ? "Unavailable" : "Missing",
  };
}
export function sharedExercise(link: string, base: string) {
  try {
    const u = new URL(link),
      here = new URL(base),
      id = u.searchParams.get("v");
    if (!/^https?:$/.test(u.protocol) || !id || !/^[a-zA-Z0-9_-]{11}$/.test(id))
      return;
    const same =
      u.origin === here.origin &&
      u.pathname.replace(/index\.html$/, "") ===
        here.pathname.replace(/index\.html$/, "");
    const local = ["localhost", "127.0.0.1"].includes(u.hostname);
    if (!same && !local) return;
    return {
      id,
      mode: u.searchParams.get("mode"),
      speed: Number(u.searchParams.get("speed")),
    };
  } catch {
    return;
  }
}
