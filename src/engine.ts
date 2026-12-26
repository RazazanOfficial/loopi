import type { Line } from "./services";
export const modes = ["Type", "Write", "Arrange", "Fill", "Watch"] as const;
export type Mode = (typeof modes)[number];
export const defaults = {
  mode: "Type" as Mode,
  end: "Pause",
  delay: 1,
  lead: 1,
  speed: 1,
  smart: true,
  strict: true,
  auto: true,
  live: true,
  corrected: true,
  caseSensitive: false,
  punctuation: false,
  apostrophe: false,
  accents: true,
  spaces: false,
  level: "Normal",
  missing: 40,
  font: "DM Sans Variable",
  size: 26,
  weight: 600,
  spacing: 0,
  height: 1.55,
  muted: false,
  keys: 25,
  error: 25,
  success: 35,
  animate: true,
  dark: false,
  save: true,
  extra: false,
};
export type Options = typeof defaults;
export function clean(s: string, p: Options) {
  let t = s.normalize("NFC").replace(/[’‘]/g, "'");
  if (!p.accents) t = t.normalize("NFD").replace(/\p{M}/gu, "");
  if (!p.caseSensitive) t = t.toLowerCase();
  if (!p.apostrophe) t = t.replace(/'/g, "");
  if (!p.punctuation) t = t.replace(/[^\p{L}\p{N}\p{M}\s']/gu, "");
  return p.spaces ? t : t.replace(/\s+/g, " ").trimStart();
}
export function locate(lines: Line[], t: number) {
  let l = 0,
    r = lines.length;
  while (l < r) {
    const mid = (l + r) >> 1;
    if (lines[mid][0] <= t) l = mid + 1;
    else r = mid;
  }
  return { next: l, current: l && lines[l - 1][1] > t ? l - 1 : -1 };
}
export function seek(lines: Line[], t: number, offset: number, lead: number) {
  const { current } = locate(lines, t - offset);
  return current < 0 ? t : Math.max(0, lines[current][0] + offset - lead);
}
export const fmt = (time: number) =>
  Math.floor(time / 60) + ":" + String(Math.floor(time % 60)).padStart(2, "0");
export function shuffle<T>(input: T[]) {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (a.length > 1 && a.every((x, i) => x === input[i])) a.reverse();
  return a;
}
export function gaps(count: number, pct: number) {
  const n = Math.max(1, Math.round((count * pct) / 100));
  return Array.from({ length: n }, (_, i) =>
    Math.floor(((i + 0.5) * count) / n),
  );
}
