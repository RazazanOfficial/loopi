import { Mascot } from "./Mascot";
import notice from "./Notice.module.css";
import {
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Check,
  ChevronDown,
  Volume2,
  Info,
  TriangleAlert,
  CircleCheck,
  Hourglass,
  Plus,
  Minus,
  X,
  Keyboard,
  PenLine,
  Blocks,
  TextCursorInput,
  Eye,
} from "lucide-react";
import { useSettings, tone } from "./store";
import { defaults, modes, type Options, type Mode } from "./engine";

export function Note({
  kind = "info",
  mood,
  children,
}: {
  mood?: "idea" | "curious" | "waiting" | "cheer" | "oops";
  kind?: "info" | "warn" | "bad" | "good";
  children: ReactNode;
}) {
  const Symbol = {
    info: Info,
    warn: Hourglass,
    bad: TriangleAlert,
    good: CircleCheck,
  }[kind];
  return (
    <div
      key={kind}
      role="status"
      className={notice.note + " " + notice[kind]}
      data-kind={kind}
    >
      <Symbol size={20} />
      <span className={notice.copy}>{children}</span>
      <Mascot
        badge
        mood={
          mood ??
          (
            {
              info: "idea",
              warn: "waiting",
              good: "cheer",
              bad: "oops",
            } as const
          )[kind]
        }
      />
    </div>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (
          e.target === ref.current &&
          (e.clientX < ref.current.getBoundingClientRect().left ||
            e.clientX > ref.current.getBoundingClientRect().right)
        )
          close();
      }}
    >
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Modes({ onChange }: { onChange?: (m: Mode) => void }) {
  const { p, change } = useSettings();
  return (
    <div className="modes" role="group" aria-label="Practice mode">
      {modes.map((m, i) => {
        const Icon = [Keyboard, PenLine, Blocks, TextCursorInput, Eye][i];
        return (
          <button
            key={m}
            type="button"
            aria-pressed={p.mode === m}
            onClick={() => {
              if (m !== p.mode) {
                onChange?.(m);
                change({ mode: m });
              }
            }}
          >
            <Icon size={20} />
            {m}
          </button>
        );
      })}
    </div>
  );
}
export function Pick({
  title,
  value,
  choices,
  set,
  suffix = "",
}: {
  title: string;
  value: string | number;
  choices: (string | number)[];
  set: (v: any) => void;
  suffix?: string;
}) {
  const [open, toggle] = useState(false),
    ref = useRef<HTMLDivElement>(null);
  const [above, up] = useState(false);
  function close() {
    toggle(false);
    ref.current?.querySelector("button")?.focus();
  }
  useEffect(() => {
    if (open)
      ref.current
        ?.querySelector<HTMLButtonElement>("[aria-checked=true]")
        ?.focus();
  }, [open]);
  return (
    <div
      ref={ref}
      className="pick"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          if (!open) {
            ref.current?.querySelector("button")?.click();
            return;
          }
          const items = Array.from(
            ref.current!.querySelectorAll<HTMLButtonElement>(
              "[role=menuitemradio]",
            ),
          );
          items[
            (items.indexOf(e.target as HTMLButtonElement) +
              (e.key === "ArrowDown" ? 1 : -1) +
              items.length) %
              items.length
          ].focus();
        }
      }}
    >
      <button
        type="button"
        aria-label={title + " " + value + suffix}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          up(innerHeight - r.bottom < 240 && r.top > 220);
          toggle(!open);
        }}
      >
        {value}
        {suffix}
        <ChevronDown size={16} />
      </button>
      {open && (
        <div role="menu" className={above ? "above" : ""}>
          {choices.map((c) => (
            <button
              type="button"
              key={c}
              role="menuitemradio"
              aria-checked={value === c}
              onClick={() => {
                set(c);
                close();
              }}
            >
              {c}
              {suffix}
              {value === c && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function Step({
  title,
  value,
  set,
  min = -600,
  max = 600,
  step = 0.5,
}: {
  title: string;
  value: number;
  set: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const [draft, edit] = useState(String(value));
  useLayoutEffect(() => edit(String(value)), [value]);
  function commit(v: number) {
    const n = Number.isFinite(v)
      ? Math.max(min, Math.min(max, +v.toFixed(2)))
      : value;
    set(n);
    edit(String(n));
  }
  const repeat = useRef<number | undefined>(undefined);
  const held = useRef(false);
  function stop() {
    window.clearTimeout(repeat.current);
  }
  useEffect(() => stop, []);
  function adjust(direction: number) {
    return {
      onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
        if (e.button !== 0) return;
        stop();
        held.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
        let next = value;
        function tick() {
          held.current = true;
          next += direction * step;
          commit(next);
          if (next > min && next < max)
            repeat.current = window.setTimeout(tick, 120);
        }
        repeat.current = window.setTimeout(tick, 450);
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onLostPointerCapture: stop,
      onClick(e: React.MouseEvent) {
        if (!held.current || !e.detail) commit(value + step * direction);
        held.current = false;
      },
    };
  }
  return (
    <div className="step">
      <button aria-label={"Decrease " + title} {...adjust(-1)}>
        <Minus size={16} />
      </button>
      <input
        inputMode="decimal"
        aria-label={title}
        value={draft}
        onChange={(e) => edit(e.target.value)}
        onBlur={() => commit(Number(draft))}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "ArrowUp" || e.key === "ArrowDown")
            commit(value + (e.key === "ArrowUp" ? step : -step));
        }}
      />
      <button aria-label={"Increase " + title} {...adjust(1)}>
        <Plus size={16} />
      </button>
    </div>
  );
}
export function Settings({
  close,
  clear,
}: {
  close: () => void;
  clear: () => void;
}) {
  const { p, change } = useSettings();
  const [tab, setTab] = useState("Playback");
  function row(
    k: keyof Options,
    label: string,
    choices?: (number | string)[],
    unit = "",
  ) {
    const val = p[k],
      set = (v: unknown) => change({ [k]: v });
    return (
      <div className="pref" key={k}>
        <span>{label}</span>
        {typeof val === "boolean" ? (
          <button
            className="switch"
            aria-label={label}
            role="switch"
            aria-checked={val}
            onClick={() => set(!val)}
          />
        ) : choices ? (
          <Pick
            title={label}
            choices={choices}
            value={val}
            set={set}
            suffix={unit}
          />
        ) : (
          <label className="vol">
            <input
              aria-label={label}
              type="range"
              value={val}
              onChange={(e) => set(+e.target.value)}
            />
            {val}%
          </label>
        )}
      </div>
    );
  }
  return (
    <Modal title="Practice settings" close={close}>
      <div className="tabs">
        {["Playback", "Typing", "Text", "Sound", "Data"].map((x) => (
          <button key={x} aria-pressed={tab === x} onClick={() => setTab(x)}>
            {x}
          </button>
        ))}
      </div>
      {tab === "Playback" && (
        <>
          {row(
            "end",
            "At the end of a line",
            p.mode === "Watch"
              ? ["Pause", "Repeat", "Continue"]
              : ["Pause", "Repeat"],
          )}
          {row("delay", "Repeat delay", [0, 0.5, 1, 2, 3, 5], "s")}
          {row("lead", "Start replay early", [0, 0.5, 1, 2, 3], "s")}
          {row("smart", "Slow replay after two misses")}
          <Note>
            Correct answers let the video continue. Watch follows your line-end
            choice.
          </Note>
          <p>
            Alt + Space to play or pause · Alt + ← / → to change lines · Alt + R
            to replay · Alt + H for a hint · Esc to exit fullscreen.
          </p>
        </>
      )}
      {tab === "Typing" && (
        <>
          {row("level", "Write difficulty", [
            "Easy",
            "Normal",
            "Hard",
            "Expert",
          ])}
          {row(
            "missing",
            "Missing words",
            [10, 20, 30, 40, 50, 60, 70, 80, 90],
            "%",
          )}
          {row("extra", "Extra words in Arrange")}
          {row("strict", "Stop on typing mistakes")}
          {row("auto", "Check automatically")}
          {row("live", "Live feedback")}
          {row("corrected", "Highlight corrections")}
          {row("caseSensitive", "Match case")}
          {row("punctuation", "Match punctuation")}
          {row("apostrophe", "Match apostrophes")}
          {row("accents", "Match accents")}
          {row("spaces", "Match extra spaces")}
        </>
      )}
      {tab === "Text" && (
        <>
          {row("font", "Practice font", [
            "DM Sans Variable",
            "Inter",
            "JetBrains Mono",
            "Roboto Mono",
            "Atkinson Hyperlegible",
            "Lora",
            "Vazirmatn",
            "Noto Sans",
          ])}
          {row("size", "Size", [18, 20, 22, 24, 26, 28, 32, 36], "px")}
          {row("weight", "Weight", [400, 500, 600, 700])}
          {row("spacing", "Letter spacing", [0, 0.5, 1, 2, 3], "px")}
          {row("height", "Line height", [1.25, 1.4, 1.55, 1.75, 2])}
          {row("animate", "Animations")}
          {row("dark", "Dark mode")}
          <p
            style={{
              fontFamily: p.font,
              fontWeight: p.weight,
              fontSize: p.size,
              letterSpacing: p.spacing,
              lineHeight: p.height,
            }}
          >
            Listen. Type. Repeat.
          </p>
        </>
      )}
      {tab === "Sound" && (
        <>
          {row("keys", "Keyboard")}
          {row("error", "Mistakes & alerts")}
          {row("success", "Corrections & success")}
          <div className="audition">
            {(["keys", "pop", "success"] as const).map((id, i) => (
              <button key={id} className="outline" onClick={() => tone(id)}>
                <Volume2 size={16} />
                {["Typing", "Pop", "Correct"][i]}
              </button>
            ))}
          </div>
          <button
            className="outline"
            onClick={() => change({ muted: !p.muted })}
          >
            {p.muted ? "Enable all effects" : "Mute all effects"}
          </button>
        </>
      )}
      {tab === "Data" && (
        <>
          {row("save", "Remember progress on this device")}
          <p>
            Local history includes video IDs, titles, missed lines and scores.
            Your answers and imported files are never saved.
          </p>
          <button
            className="outline"
            onClick={() => {
              clear();
              close();
            }}
          >
            Clear practice history
          </button>
          <button onClick={() => change(defaults)}>Reset preferences</button>
        </>
      )}
    </Modal>
  );
}
