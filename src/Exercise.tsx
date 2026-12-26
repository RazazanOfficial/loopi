import { useEffect, useRef, useState } from "react";
import { Lightbulb, Eye, Check } from "lucide-react";
import { Arrange } from "./Arrange";
import { Note } from "./ui";
import { clean, gaps } from "./engine";
import { tone, useSettings } from "./store";
import type { Playback } from "./playback";
function sparkle(at: Element | null | undefined, color: string) {
  if (
    !at ||
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !at.animate
  )
    return;
  const r = at.getBoundingClientRect();
  for (let i = 0; i < 6; i++) {
    const dot = document.createElement("i");
    dot.className = "keySpark";
    const angle = ((i + Math.random() * 0.55) * Math.PI) / 3;
    const distance = 16 + Math.random() * 18;
    Object.assign(dot.style, {
      left: r.left + r.width / 2 + "px",
      top: r.top + r.height / 2 + "px",
      background: i % 3 === 0 ? "var(--ink)" : color,
    });
    document.body.append(dot);
    const move = (d: number) =>
      "translate(" + Math.cos(angle) * d + "px," + Math.sin(angle) * d + "px)";
    const burst = dot.animate(
      [
        { transform: move(5) + " scale(.3)" },
        { transform: move(14) + " scale(1)", offset: 0.25 },
        { transform: move(distance) + " scale(.1) rotate(90deg)", opacity: 0 },
      ],
      { duration: 420 + Math.random() * 140, easing: "ease-out" },
    );
    burst.onfinish = burst.oncancel = () => dot.remove();
  }
}
import type { Stats } from "./Progress";
export function Exercise({
  clock: c,
  direction,
  mark,
  stats,
  review,
}: {
  review: boolean;
  direction: number;
  clock: Playback;
  mark: (ok: boolean) => void;
  stats: Stats;
}) {
  const { p } = useSettings(),
    mode = p.mode;
  const text = c.lines[c.active][2],
    words = text.split(/\s+/);
  const target = clean(text, p),
    masked = gaps(words.length, p.missing);
  const [value, setValue] = useState(""),
    [fills, setFills] = useState<Record<number, string>>({});
  const [hint, setHint] = useState<{
    field: number;
    start: number;
    end: number;
  } | null>(null);
  const gapFocus = useRef(-1);
  const [miss, misses] = useState(0),
    [wrong, error] = useState(false),
    [revealed, reveal] = useState(false);
  const history = useRef(new Set<number>()),
    input = useRef<HTMLInputElement>(null);
  const [confirm, ask] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => ask(false), 4500);
    return () => clearTimeout(t);
  }, [confirm]);
  const prefix = typingPrefix(value);
  function typingPrefix(s: string) {
    const boundary = s.lastIndexOf(" ") + 1;
    const before = s.slice(0, boundary);
    if (p.strict && !target.startsWith(clean(before, p))) {
      const previous = before.slice(0, -1);
      return previous.slice(0, previous.lastIndexOf(" ") + 1);
    }
    return before;
  }
  const typed = clean(value, p),
    typing = mode === "Write" || mode === "Type";
  const same = (a: string, b: string) =>
    p.spaces ? a === b : a.trim() === b.trim();
  const correct = (s: string) => same(clean(s, p), target);
  const filled = (i: number, map = fills) =>
    !!map[i] && same(clean(map[i], p), clean(words[i], p));
  const matches = (map: typeof fills) => masked.every((i) => filled(i, map));
  const solved = c.complete;
  function giveHint() {
    if (solved || mode === "Watch" || draft) return;
    const field =
      mode === "Fill"
        ? (masked.find((j) => j === gapFocus.current && !filled(j)) ??
          masked.find((j) => !filled(j)))
        : -1;
    if (field === undefined) return;
    const goal = field < 0 ? target : clean(words[field], p);
    const attempt = field < 0 ? typed : clean(fills[field] || "", p);
    let start = 0;
    while (start < goal.length && attempt[start] === goal[start]) start++;
    if (mode !== "Arrange" && start >= goal.length) {
      if (attempt.length > goal.length) {
        const el =
          field < 0
            ? input.current
            : document.querySelector<HTMLInputElement>(
                '[data-gap="' + field + '"]',
              );
        el?.focus();
        el?.setSelectionRange(goal.length, el.value.length);
        tone("pop");
      } else check(mode === "Fill" ? matches(fills) : correct(value));
      return;
    }
    const previous = hint?.field === field ? hint.end : 0;
    let end = Math.max(start, previous);
    if (typing && start === typed.length) {
      while (
        end < goal.length &&
        (goal[end] === " " ||
          (mode === "Write" &&
            p.level === "Easy" &&
            (end === 0 || goal[end - 1] === " ")))
      )
        end++;
      if (end === goal.length) end = Math.max(start, end - 1);
      if (!hint) start = end;
    }
    stats.mistake(c.active);
    c.render();
    setHint({ field, start, end: Math.min(goal.length, end + 1) });
    error(false);
    tone("pop");
    if (typing) {
      input.current?.focus({ preventScroll: true });
      if (
        start < typed.length &&
        typed[start] !== target[start] &&
        input.current
      ) {
        let at = 0;
        while (
          at < value.length &&
          clean(value.slice(0, at + 1), p).length <= start
        )
          at++;
        input.current.setSelectionRange(
          Math.max(0, at - prefix.length),
          Math.max(0, at - prefix.length + 1),
        );
      }
    } else if (mode === "Fill")
      document
        .querySelector<HTMLInputElement>('[data-gap="' + field + '"]')
        ?.focus({ preventScroll: true });
  }
  function check(ok: boolean) {
    if (solved) return;
    if (ok) {
      tone("success");
      error(false);
      mark(true);
      if (review) {
        c.pause();
        c.complete = true;
        c.held = false;
      } else c.solve();
    } else {
      stats.mistake(c.active);
      misses(miss + 1);
      error(true);
      tone("pop");
      mark(false);
      if (p.smart && miss >= 1) {
        c.go(c.active);
        c.slow = true;
        c.player?.rate(Math.min(0.75, p.speed));
      }
    }
  }
  const [draft, setDraft] = useState<{ i: number; value: string } | null>(null);
  function fillWord(i: number, field: HTMLInputElement) {
    if (filled(i) || field.value === fills[i]) return;
    const next = { ...fills, [i]: field.value };
    setHint(null);
    setFills(next);
    error(false);
    const done = filled(i, next);
    if (done) stats.word(c.active, i);
    else if (!clean(words[i], p).startsWith(clean(field.value, p)))
      stats.mistake(c.active);
    c.render();
    if (p.animate && next[i].length > (fills[i]?.length || 0))
      sparkle(field, done ? "var(--green)" : "var(--blue)");
    if (matches(next) && p.auto) check(true);
    else if (done) {
      tone("success");
      const remaining = masked.filter((j) => !filled(j, next));
      const index = remaining.find((j) => j > i) ?? remaining[0];
      const nextField = field
        .closest(".task")
        ?.querySelector<HTMLElement>(
          index == null ? ".actions .primary" : '[data-gap="' + index + '"]',
        );
      nextField?.focus();
    } else if (next[i].length >= (fills[i]?.length || 0)) tone("keys");
  }
  function update(raw: string) {
    let s = clean(raw, p),
      bad = false,
      fixed = false;
    if (typing && p.strict && !target.startsWith(s)) {
      const at = s.split("").findIndex((ch, i) => ch !== target[i]);
      if (at >= 0) {
        if (
          typed[at] !== undefined &&
          typed[at] !== target[at] &&
          s.startsWith(typed)
        )
          return;
        // Never commit a wrong space as the boundary of the next word.
        let end = at + 1;
        while (end < raw.length && clean(raw.slice(0, end), p).length <= at)
          end++;
        raw = raw.slice(0, end);
        s = clean(raw, p);
      }
    }
    if (typing && raw.length >= value.length) {
      const bulk = raw.length - value.length > 1;
      if (!bulk) stats.typing();
      for (let i = 0; i < s.length; i++) {
        if (s[i] === typed[i]) continue;
        if (!bulk) stats.keys++;
        if (s[i] !== target[i]) {
          if (!bulk) stats.errors++;
          stats.mistake(c.active);
          history.current.add(i);
          bad = true;
        } else {
          if (!bulk) stats.hits++;
          if (history.current.has(i)) fixed = true;
        }
      }
      if (!bad && !bulk && s.length > typed.length) stats.activity();
    }
    if (!typing || raw.length >= value.length) {
      tone(bad && p.live ? "error" : "keys");
      if (typing && p.animate) {
        const caret =
          prefix.length + (input.current?.selectionStart ?? raw.length);
        const index = clean(raw.slice(0, caret), p).length - 1;
        sparkle(
          input.current?.previousElementSibling?.querySelector(
            '[data-letter="' + index + '"]',
          ) || input.current,
          bad && p.live
            ? "var(--red)"
            : fixed && p.corrected && p.live
              ? "var(--gold)"
              : "var(--blue)",
        );
      }
    }
    setHint(null);
    setValue(raw);
    if (typing || mode === "Arrange") {
      const parts = s.trimEnd().split(" ");
      const expected = target.split(" ");
      const n = parts.length - 1;
      if (mode === "Arrange" && raw && parts.some((w, j) => w !== expected[j]))
        stats.mistake(c.active);
      if (
        raw &&
        raw.length >= value.length &&
        n >= 0 &&
        parts[n] &&
        parts[n] === expected[n] &&
        parts.every((w, j) => w === expected[j])
      )
        stats.word(c.active, n);
      c.render();
    }
    error(false);
    if (p.auto && correct(raw)) check(true);
    else if (
      mode === "Arrange" &&
      raw.split(" ").length === words.length &&
      p.auto
    )
      check(false);
  }
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (document.querySelector("dialog,[role=menu]")) return;
      if (e.altKey && e.key.toLowerCase() === "h") {
        e.preventDefault();
        giveHint();
      }
      if (
        e.key === "Enter" &&
        ((e.target as HTMLElement).classList.contains("entry") ||
          (e.target as HTMLElement).closest(".fill") ||
          (e.target as HTMLElement).tagName === "BODY") &&
        !e.isComposing
      ) {
        e.preventDefault();
        if (!solved) check(mode === "Fill" ? matches(fills) : correct(value));
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
  useEffect(() => {
    if (
      matchMedia("(pointer:fine)").matches &&
      !document.querySelector("dialog,[role=menu]") &&
      !document.activeElement?.closest(".pick")
    )
      input.current?.focus({ preventScroll: true });
  }, []);
  const show = p.live || wrong || p.strict;
  const status = [
    "Copy the line",
    "Write what you hear",
    "Put the words in order",
    "Fill the missing words",
    "Listen along",
  ][["Type", "Write", "Arrange", "Fill", "Watch"].indexOf(mode)];
  const style = {
    fontFamily: p.font + ", sans-serif",
    fontSize: "min(" + p.size + "px, 6vw)",
    fontWeight: p.weight,
    lineHeight: p.height,
    letterSpacing: p.spacing,
  };
  const firstError = typed.split("").findIndex((ch, j) => ch !== target[j]);
  const cursor = p.strict && firstError >= 0 ? firstError : typed.length;
  let pos = 0;
  function letters() {
    return text.split("").map((ch, i) => {
      const normalized = ch === " " ? " " : clean(ch, p);
      if (!normalized) return <span key={i}>{ch}</span>;
      const j = pos++,
        has = typed[j] != null,
        ok = typed[j] === target[j];
      const clue = hint && j >= hint.start && j < hint.end;
      const visible =
        mode === "Type" ||
        clue ||
        (p.level === "Easy" && (j === 0 || target[j - 1] === " ")) ||
        ch === " ";
      const char = visible
        ? ch
        : has && show
          ? typed[j]
          : p.level === "Expert"
            ? ""
            : p.level === "Hard"
              ? j === 0 || target[j - 1] === " "
                ? "___"
                : ""
              : "•";
      const color =
        has && show
          ? ok
            ? history.current.has(j) && p.corrected
              ? "fixed"
              : "right"
            : "wrong"
          : "";
      return (
        <span
          key={i}
          data-letter={j}
          className={(clue ? "clue" : color) + (j === cursor ? " cursor" : "")}
        >
          {char}
        </span>
      );
    });
  }
  if (mode === "Watch")
    return (
      <div
        className={direction > 0 ? "watch forward" : "watch backward"}
        style={style}
        dir="auto"
      >
        {[-1, 0, 1].map((n) => (
          <button
            key={n}
            disabled={!c.lines[c.active + n]}
            aria-current={n === 0 ? "step" : undefined}
            onClick={() => c.go(c.active + n)}
          >
            {n === 0 && c.lines[c.active][3]?.length
              ? c.lines[c.active][3]!.map(({ text, start, end }, k) => (
                  <span
                    className={
                      c.time - c.offset >= start && c.time - c.offset < end
                        ? "singing"
                        : ""
                    }
                    key={k}
                  >
                    {text}
                  </span>
                ))
              : c.lines[c.active + n]?.[2]}
          </button>
        ))}
      </div>
    );
  return (
    <div className="task">
      <h2>{status}</h2>
      {solved ? (
        <div
          className={solved ? "solved sentence" : "sentence"}
          style={style}
          dir="auto"
        >
          {words.map((w, i) => (
            <span key={i} style={{ animationDelay: i * 38 + "ms" }}>
              {w}{" "}
            </span>
          ))}
        </div>
      ) : (
        <>
          {typing && (
            <>
              <div
                className="sentence"
                dir="auto"
                style={style}
                onClick={() => input.current?.focus()}
              >
                {letters()}
              </div>
              <input
                className={
                  "entry " +
                  (show && typed.split("").some((ch, i) => ch !== target[i])
                    ? "mistyped"
                    : "")
                }
                ref={input}
                aria-label="Your answer"
                dir="auto"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Start typing…"
                value={value.slice(prefix.length)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Backspace" &&
                    prefix &&
                    e.currentTarget.selectionStart === 0 &&
                    e.currentTarget.selectionEnd === 0
                  ) {
                    e.preventDefault();
                    update(
                      value.slice(0, prefix.length - 1) +
                        value.slice(prefix.length),
                    );
                    requestAnimationFrame(() => {
                      const n = prefix.trimEnd().split(" ").at(-1)?.length || 0;
                      input.current?.setSelectionRange(n, n);
                    });
                  }
                }}
                onChange={(e) => update(prefix + e.target.value)}
              />
            </>
          )}
          {mode === "Fill" && (
            <div className="sentence fill" dir="auto" style={style}>
              {words.map((w, i) =>
                masked.includes(i) ? (
                  <span className="blank" key={i}>
                    <span aria-hidden className="measure">
                      {w}
                    </span>
                    <input
                      onFocus={() => {
                        gapFocus.current = i;
                        if (hint && hint.field !== i) setHint(null);
                      }}
                      ref={i === masked[0] ? input : undefined}

                      aria-label={"Word " + (i + 1)}
                      autoComplete="off"
                      spellCheck={false}
                      data-gap={i}
                      readOnly={filled(i)}
                      tabIndex={filled(i) ? -1 : 0}
                      className={
                        filled(i)
                          ? "locked"
                          : show &&
                              fills[i] &&
                              (wrong ||
                                !clean(w, p).startsWith(clean(fills[i], p)))
                            ? "wrong"
                            : ""
                      }
                      aria-describedby={
                        hint?.field === i ? "gapHint" : undefined
                      }
                      value={draft?.i === i ? draft.value : fills[i] || ""}
                      onCompositionStart={() =>
                        setDraft({ i, value: fills[i] || "" })
                      }
                      onCompositionEnd={(e) => {
                        setDraft(null);
                        fillWord(i, e.currentTarget);
                      }}
                      onChange={(e) => {
                        if (draft?.i === i)
                          setDraft({ i, value: e.target.value });
                        else fillWord(i, e.target);
                      }}
                    />
                    {hint?.field === i && (
                      <span className="gapHint" id="gapHint" role="status">
                        {clean(w, p).slice(0, hint.start)}
                        <b>{clean(w, p).slice(hint.start, hint.end)}</b>
                      </span>
                    )}
                  </span>
                ) : (
                  <span key={i}>{w} </span>
                ),
              )}
            </div>
          )}
          {mode === "Arrange" && (
            <Arrange
              words={words}
              hint={!!hint}
              extra={p.extra}
              update={update}
              wrong={wrong}
              other={(c.lines[c.active + 1] || c.lines[0])[2].split(" ")}
            />
          )}
        </>
      )}
      <div className="feedback">
        {solved ? (
          <Note kind="good">
            {review ? "Correct!" : "Correct! Listen for the next line."}
          </Note>
        ) : wrong ? (
          <Note key={miss} kind="bad">
            {c.slow
              ? "Try again at a slower speed."
              : "Not quite. Replay this line and try again."}
          </Note>
        ) : null}
        {!solved && c.reached === c.active && (
          <Note kind="warn">Your turn. Finish the line or press replay.</Note>
        )}
        {!solved && revealed && (
          <div className="answerKey" role="status">
            <b>Answer</b>
            <span dir="auto">{text}</span>
          </div>
        )}
      </div>
      {!solved && (
        <div className="actions">
          <button
            className="outline"
            aria-label="Hint"
            title="Hint · Alt + H"
            onClick={giveHint}
          >
            <Lightbulb size={19} />
          </button>
          <button
            className={"outline answerButton" + (confirm ? " confirm" : "")}
            onClick={() => {
              if (revealed) {
                reveal(false);
                return;
              }
              if (!confirm) {
                ask(true);
                tone("keys");
                return;
              }
              ask(false);
              stats.mistake(c.active);
              mark(false);
              reveal(true);
              tone("pop");
              input.current?.focus({ preventScroll: true });
            }}
          >
            <Eye size={18} />
            <span className="swap">
              {["Show answer", "Are you sure?", "Hide answer"].map(
                (label, i) => (
                  <span
                    key={label}
                    aria-hidden={i !== (revealed ? 2 : confirm ? 1 : 0)}
                  >
                    {label}
                  </span>
                ),
              )}
            </span>
          </button>
          <button
            className="primary"
            onClick={() =>
              check(mode === "Fill" ? matches(fills) : correct(value))
            }
          >
            Check <Check size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
