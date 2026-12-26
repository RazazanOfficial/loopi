import { create } from "zustand";
import { persist } from "zustand/middleware";
import { defaults, type Options } from "./engine";
function normalize(p: Options) {
  if (p.font === "DM") p = { ...p, font: "DM Sans Variable" };
  return p.mode !== "Watch" && p.end === "Continue"
    ? { ...p, end: "Pause" }
    : p;
}
export const useSettings = create<{
  p: Options;
  change: (v: Partial<Options>) => void;
}>()(
  persist(
    (set) => ({
      p: defaults,
      change: (v) => set((s) => ({ p: normalize({ ...s.p, ...v }) })),
    }),
    {
      name: "loopi-settings",
      version: 1,
      migrate: (state) => ({
        p: { ...defaults, ...(state as { p?: Options })?.p, strict: true },
      }),
      merge: (old, s) => ({
        ...s,
        p: normalize({ ...defaults, ...(old as typeof s)?.p }),
      }),
    },
  ),
);
type Effect = "keys" | "tap" | "error" | "pop" | "success" | "end";
declare const __LOOPI_EFFECTS__: Record<Effect, string>;
const effects = __LOOPI_EFFECTS__;
const buffers = new Map<Effect, Promise<AudioBuffer>>();
let ctx: AudioContext | undefined;
let alternate = false;

export function prime() {
  if (!window.AudioContext) return;
  ctx ??= new AudioContext();
  if (ctx.state !== "running") void ctx.resume().catch(console.warn);
  if (buffers.size) return;
  for (const name of Object.keys(effects) as Effect[]) {
    const bytes = Uint8Array.from(atob(effects[name]), (ch) =>
      ch.charCodeAt(0),
    );
    const buffer = ctx.decodeAudioData(bytes.buffer);
    buffer.catch((error) =>
      console.warn("Could not decode effect", name, error),
    );
    buffers.set(name, buffer);
  }
}
export function tone(kind: Effect) {
  const p = useSettings.getState().p;
  if (p.muted) return;
  const volume =
    kind === "keys"
      ? p.keys
      : kind === "error" || kind === "pop"
        ? p.error
        : p.success;
  if (!volume) return;
  prime();
  const context = ctx;
  if (!context) return;
  if (kind === "keys" && (alternate = !alternate)) kind = "tap";
  buffers
    .get(kind)!
    .then((buffer) => {
      const src = context.createBufferSource(),
        gain = context.createGain();
      gain.gain.value =
        kind === "keys" || kind === "tap"
          ? Math.sqrt(volume / 100)
          : volume / 100;
      src.buffer = buffer;
      src.connect(gain).connect(context.destination);
      src.start();
    })
    .catch(() => {});
}
