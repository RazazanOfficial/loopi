import { captions, normalize, type Line, type Lesson } from "./services";

type Song = { artist: string; track: string; full: string; live: boolean };
type RecordData = {
  title: string;
  artist: string;
  duration: number;
  word: boolean;
  album?: string;
};
export type Version = RecordData & {
  key: string;
  score: number;
  direct?: boolean;
  approximate: boolean;
  load: () => Promise<Line[]>;
};
const app = "Loopi/2.3 (https://github.com/RazazanOfficial/loopi)";
const wave = "https://clashgram.org/v1/";
const lrc = "https://lrclib.net/api/";
const cooldown = new Map<string, number>();
let queue = Promise.resolve();
function request(path: string) {
  if (!path.startsWith(lrc)) return send(path);
  const result = queue.then(() => send(path));
  const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 220));
  queue = result.then(wait, wait);
  return result;
}
async function send(path: string) {
  const host = new URL(path).origin;
  if ((cooldown.get(host) ?? 0) > Date.now()) throw Error("Cooling down");
  const r = await fetch(path, {
    credentials: "omit",
    signal: AbortSignal.timeout(4200),
    headers: { [path.startsWith(wave) ? "X-Client-ID" : "Lrclib-Client"]: app },
  });
  if (r.status === 429 || r.status === 503) {
    const retry = r.headers.get("Retry-After") || "60";
    cooldown.set(
      host,
      (Number.isFinite(+retry)
        ? Date.now() + Math.max(1, +retry) * 1000
        : Date.parse(retry) || Date.now() + 60000) +
        Math.random() * 1000,
    );
  }
  if (r.status === 404) return null;
  if (!r.ok) throw Error("Unavailable");
  return r.json();
}
export const styleOf = (s: string) =>
  s
    .match(
      /\b(live|acoustic|unplugged|concert|session|remix|instrumental|karaoke|cover|sped up|slowed)\b/i,
    )?.[0]
    .toLowerCase() || "";
export function scoreVersion(s: Song, r: RecordData) {
  const a = normalize(s.artist),
    b = normalize(r.artist),
    t = normalize(s.track),
    u = normalize(r.title);
  if (!a || !t || !(a === b || b.startsWith(a + " ") || a.startsWith(b + " ")))
    return -1;
  const exact = u === normalize(s.full);
  if (
    !exact &&
    u !== t &&
    normalize(r.title.split(/[(\[]|\s[-–—]\s/)[0]) !== t &&
    u !== a + " " + t
  )
    return -1;
  const kind = styleOf(r.title + " " + (r.album || "")),
    wanted = styleOf(s.full);
  if (kind && kind !== wanted && !exact && !s.live) return -1;
  if (s.live && !exact && kind && kind !== wanted) return -1;
  if (
    kind &&
    /karaoke|instrumental|cover|remix|sped up|slowed/.test(kind) &&
    !normalize(s.full).includes(kind)
  )
    return -1;
  return (
    (exact ? 40 : 20) +
    (a === b ? 12 : 7) +
    (kind === wanted ? 10 : 0) +
    (r.word ? 3 : 0) +
    (s.live && exact ? 50 : 0)
  );
}
export function rank(choices: Version[], duration = 0) {
  const points = (v: Version) =>
    v.score +
    (v.direct ? 140 : 0) -
    (duration && v.duration
      ? Math.min(50, Math.max(0, Math.abs(duration - v.duration) - 1) * 2)
      : 0);
  return [...choices].sort((a, b) => points(b) - points(a));
}
type WaveData = {
  title: string;
  artist: string;
  album?: string;
  durationMs: number;
  syncType: string;
  lines?: {
    start: number;
    end: number;
    text: string;
    words?: { text: string; start: number; end: number }[];
  }[];
};
function waveMeta(x: WaveData): RecordData {
  return {
    title: x.title,
    artist: x.artist,
    album: x.album,
    duration: x.durationMs / 1000,
    word: x.syncType === "word",
  };
}
export function waveLines(x: WaveData): Line[] {
  const rows: Line[] = [];
  for (const row of x.lines ?? []) {
    const { start, end, text } = row;
    if (
      !Number.isFinite(start) ||
      start < 0 ||
      typeof text !== "string" ||
      !normalize(text) ||
      /^\[.*\]$/.test(text.trim())
    )
      continue;
    const line: Line = [
      start / 1000,
      Number.isFinite(end) && end > start ? end / 1000 : start / 1000 + 5,
      text.trim().replace(/\s+/g, " "),
    ];
    const words = row.words;
    if (
      Array.isArray(words) &&
      words.length &&
      words.every(
        (w) =>
          typeof w.text === "string" &&
          Number.isFinite(w.start) &&
          Number.isFinite(w.end) &&
          w.start >= start &&
          w.end > w.start,
      )
    ) {
      const spaced =
        words
          .map((w) => w.text)
          .join("")
          .trim() !== line[2];
      const timed = words.map((w, i) => ({
        text: spaced && i ? " " + w.text : w.text,
        start: w.start / 1000,
        end: w.end / 1000,
      }));
      if (
        timed
          .map((w) => w.text)
          .join("")
          .trim() === line[2]
      )
        line[3] = timed;
    }
    rows.push(line);
  }
  rows.sort((a, b) => a[0] - b[0]);
  const unique = rows.filter(([s], i) => s !== rows[i + 1]?.[0]);
  unique.forEach(
    (row, i) => (row[1] = Math.min(row[1], unique[i + 1]?.[0] ?? Infinity)),
  );
  return unique;
}
function version(
  song: Song,
  meta: RecordData,
  key: string,
  fetchLines: () => Promise<Line[]>,
  direct = false,
): Version | undefined {
  if (
    !meta?.artist ||
    !meta.title ||
    !(meta.duration > 0 && Number.isFinite(meta.duration))
  )
    return;
  const score = scoreVersion(song, meta);
  if (score < 0 && !direct) return;
  let cache: Promise<Line[]> | undefined;
  return {
    ...meta,
    key,
    score: Math.max(score, 0),
    direct,
    approximate:
      !direct && song.live && normalize(meta.title) !== normalize(song.full),
    load: () =>
      (cache ??= fetchLines()
        .then((lines) => {
          if (!lines.length) throw Error("Empty timing");
          return lines;
        })
        .catch((error) => {
          cache = undefined;
          throw error;
        })),
  };
}
async function library(song: Song) {
  async function find(name: string) {
    const params = new URLSearchParams({
      artist_name: song.artist,
      track_name: name,
    });
    let rows;
    try {
      rows = await request(lrc + "v2/search?" + params);
    } catch {
      rows = null;
    }
    if (!Array.isArray(rows)) rows = await request(lrc + "search?" + params);
    return (rows ?? []).flatMap(
      (x: {
        id: number;
        artistName: string;
        trackName: string;
        albumName: string;
        duration: number;
        hasWordSync: boolean;
        hasSyncedLyrics: boolean;
        syncedLyrics?: string;
      }) => {
        if (!Number.isInteger(x.id) || !(x.hasSyncedLyrics || x.syncedLyrics))
          return [];
        const v = version(
          song,
          {
            title: x.trackName,
            artist: x.artistName,
            album: x.albumName,
            duration: x.duration,
            word: x.hasWordSync,
          },
          "l" + x.id,
          async () => {
            const data = x.syncedLyrics
              ? x
              : await request(lrc + "get/" + x.id);
            return captions(data?.syncedLyrics || "");
          },
        );
        return v ? [v] : [];
      },
    ) as Version[];
  }
  const exact = await find(song.full);
  return exact.length || song.full === song.track ? exact : find(song.track);
}
async function lastwave(song: Song, id: string) {
  const direct = await request(
    wave + "lyrics?yt_id=" + encodeURIComponent(id),
  ).catch(() => null);
  if (direct?.lines?.length) {
    const v = version(
      song,
      waveMeta(direct),
      "w" + direct.id,
      async () => waveLines(direct),
      true,
    );
    if (v && waveLines(direct).length) return [v];
  }
  async function find(name: string) {
    const data = await request(
      wave + "search?" + new URLSearchParams({ q: song.artist + " " + name }),
    );
    return (data?.results ?? []).flatMap((x: WaveData & { id: number }) => {
      if (!Number.isInteger(x.id) || !["word", "line"].includes(x.syncType))
        return [];
      const m = waveMeta(x);
      const v = version(song, m, "w" + x.id, async () => {
        const query = new URLSearchParams({
          title: x.title,
          artist: x.artist,
          duration_ms: String(x.durationMs),
          tolerance: "2",
        });
        if (x.album) query.set("album", x.album);
        const hit = await request(wave + "lyrics?" + query);
        if (
          !hit ||
          normalize(hit.title) !== normalize(x.title) ||
          scoreVersion(song, waveMeta(hit)) < 0 ||
          Math.abs(hit.durationMs - x.durationMs) > 2000
        )
          return [];
        return waveLines(hit);
      });
      return v ? [v] : [];
    }) as Version[];
  }
  const exact = await find(song.full);
  return exact.length || song.full === song.track ? exact : find(song.track);
}
export async function searchLyrics(
  id: string,
  title: string,
  song: Song,
): Promise<Lesson> {
  const results = await Promise.allSettled([library(song), lastwave(song, id)]);
  const candidates = rank(
    results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
  );
  // Keep distinct timings from each catalog, including less popular recordings.
  const seen = new Set<string>(),
    choices: Version[] = [];
  for (const v of candidates) {
    const tag = v.key[0] + normalize(v.title) + ":" + Math.round(v.duration);
    if (
      seen.has(tag) ||
      choices.filter((x) => x.key[0] === v.key[0]).length >= 5
    )
      continue;
    seen.add(tag);
    choices.push(v);
  }
  const first = choices[0];
  const attempts = first
    ? [
        first,
        choices.find((x) => x.key[0] !== first.key[0]),
        choices.find((x, i) => i > 0 && x.key[0] === first.key[0]),
      ]
    : [];
  for (const v of new Set(attempts)) {
    if (!v) continue;
    try {
      const lines = await v.load();
      return {
        id,
        title,
        lines,
        source: "Music",
        versions: choices,
        selected: v,
        approximate: v.approximate,
      };
    } catch {
      choices.splice(choices.indexOf(v), 1);
    }
  }
  return {
    id,
    title,
    lines: [],
    source:
      first || results.every((r) => r.status === "rejected")
        ? "Unavailable"
        : "Missing",
  };
}
