import { get, set, del } from "idb-keyval";
import { previousHistory } from "./migrate";
import type { Lesson } from "./services";
export interface RecordEntry {
  title: string;
  id: string;
  index: number;
  total: number;
  missed: number[];
  solved: number[];
  wpm: number;
  accuracy: number | null;
  offset: number;
  variant?: string;
  manual?: boolean;
}
const key = "loopi.history";
export async function history(): Promise<RecordEntry[]> {
  try {
    const items = await get<RecordEntry[]>(key);
    if (items) return items;
    const previous = await get<RecordEntry[]>(previousHistory);
    if (previous) await set(key, previous);
    return previous ?? [];
  } catch {
    return [];
  }
}
export async function save(item: RecordEntry) {
  const prev = await history();
  return set(
    key,
    [item, ...prev.filter((x) => x.id !== item.id)].slice(0, 20),
  ).catch(() => {});
}
export function clearHistory() {
  return Promise.all([del(key), del(previousHistory)]).catch(() => {});
}
export type Start = (l: Lesson, resume?: RecordEntry) => void;
