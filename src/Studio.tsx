import {
  useLayoutEffect,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  CircleHelp,
  Captions,
  Check,
  ChevronDown,
  Volume2,
  VolumeX,
  ArrowLeft,
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  RotateCcw,
  Settings2,
  Maximize2,
  X,
  Link2,
  Clock3,
  ListMusic,
  FastForward,
  Repeat2,
  Timer,
  SlidersHorizontal,
} from "lucide-react";
import { useSettings, tone } from "./store";
import { Stats, Combo, Result } from "./Progress";
import { Playback } from "./playback";
import { connect } from "./media";
import { fmt } from "./engine";
import { Exercise } from "./Exercise";
import { Note, Step, Pick, Settings, Modes, Modal } from "./ui";
import { save, clearHistory, type RecordEntry } from "./history";
import { Mascot } from "./Mascot";
import { rank, styleOf, type Version } from "./versions";
import type { Lesson } from "./services";
export function Studio({
  lesson: initial,
  resume,
  back,
  help,
  tour,
  openHelp,
}: {
  help: boolean;
  tour: boolean;
  openHelp: () => void;
  lesson: Lesson;
  resume?: RecordEntry;
  back: () => void;
}) {
  const { p, change } = useSettings(),
    [, refresh] = useReducer((x) => x + 1, 0);
  const [l, setLesson] = useState(initial);
  const [picker, openPicker] = useState(false),
    [busy, loading] = useState(false),
    [failure, failed] = useState(false);
  const [manual, setManual] = useState(!!resume?.manual);
  const manualRef = useRef(manual);
  manualRef.current = manual;
  const switching = useRef(0);
  const current = useRef(l);
  const host = useRef<HTMLDivElement>(null);
  // Reserve room for the current exercise, including long sentences and feedback.
  useLayoutEffect(() => {
    const screen = host.current!.parentElement!;
    const stage = screen.closest<HTMLElement>(".centerStage")!;
    const fit = () => {
      if (innerWidth < 960) {
        screen.style.removeProperty("width");
        return;
      }
      const content = stage.getBoundingClientRect();
      const spare =
        innerHeight - content.top - (content.height - screen.offsetHeight) - 8;
      screen.style.width =
        Math.max(356, Math.min(content.width, Math.floor((spare * 16) / 9))) +
        "px";
    };
    const observer = new ResizeObserver(fit);
    for (const node of stage.querySelectorAll(".paper,.transport"))
      observer.observe(node);
    fit();
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  function shiftOffset(offset: number) {
    if (offset === c.offset) return;
    c.offset = offset;
    c.retime();
    record();
  }
  const [settings, show] = useState(false),
    [focus, zoom] = useState(false),
    [error, fail] = useState(false),
    [end, finish] = useState(false),
    [share, link] = useState(""),
    [list, showList] = useState(false);
  const [stats] = useState(() => new Stats());
  const [fullError, showFullError] = useState(false);
  useEffect(() => {
    function changed() {
      zoom(!!document.fullscreenElement);
    }
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      if (document.fullscreenElement)
        void document.exitFullscreen().catch(() => {});
    };
  }, []);
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      showFullError(true);
    }
  }

  const [missed] = useState(() => new Set(resume?.missed)),
    [solved] = useState(() => new Set(resume?.solved));
  const [c] = useState(
    () =>
      new Playback(
        l.lines,
        p,
        refresh,
        (i) => missed.add(i),
        () => {
          finish(true);
          tone("end");
        },
      ),
  );
  c.p = p;
  useEffect(() => {
    if (help || tour || picker) c.pause();
    else c.refreshHold();
  }, [p.end, p.delay, p.mode, help, tour, picker, c]);
  useEffect(() => {
    if (
      !tour &&
      matchMedia("(pointer:fine)").matches &&
      !document.querySelector("dialog")
    ) {
      document
        .querySelector<HTMLInputElement>(
          ".task .entry,.fill input:not([readonly])",
        )
        ?.focus({ preventScroll: true });
    }
  }, [tour]);
  const versions = rank(l.versions || [], c.duration);
  const best = versions[0];
  const [hidden, hide] = useState(document.hidden);
  useEffect(() => {
    function visibility() {
      hide(document.hidden);
    }
    document.addEventListener("visibilitychange", visibility);
    return () => {
      switching.current++;
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  const blocked = !!(
    settings ||
    tour ||
    list ||
    help ||
    end ||
    share ||
    picker ||
    busy ||
    hidden ||
    fullError
  );
  useEffect(() => {
    stats.freeze(
      blocked ||
        c.complete ||
        c.waiting ||
        !c.lines[c.active] ||
        p.mode === "Watch",
    );
    stats.lastKey = 0;
  }, [blocked, c.complete, c.waiting, c.active, p.mode, stats]);
  const syncByVersion = useRef(new Map<string, number>());
  async function select(v: Version, explicit: boolean, automatic = false) {
    failed(false);
    if (v === l.selected) {
      setManual(explicit);
      openPicker(false);
      return;
    }
    const token = ++switching.current;
    loading(true);
    const rev = c.revision,
      touched = stats.keys;
    try {
      const lines = await v.load();
      if (
        token !== switching.current ||
        (automatic &&
          (rev !== c.revision ||
            stats.keys !== touched ||
            stats.keys > 0 ||
            c.playing ||
            c.time > 0.1 ||
            c.complete ||
            stats.credited.size))
      )
        return;
      if (l.selected) syncByVersion.current.set(l.selected.key, c.offset);
      const next = { ...l, lines, selected: v, approximate: v.approximate };
      current.current = next;
      setLesson(next);
      setManual(explicit);
      c.changeLines(lines);
      c.offset = syncByVersion.current.get(v.key) ?? 0;
      c.retime();
      missed.clear();
      solved.clear();
      setReview(false);
      Object.assign(stats, new Stats());
      openPicker(false);
    } catch {
      if (token === switching.current) failed(true);
    } finally {
      if (token === switching.current) loading(false);
    }
  }
  const ranked = useRef(false);
  useEffect(() => {
    if (
      !best ||
      !c.duration ||
      ranked.current ||
      resume ||
      manual ||
      picker ||
      busy
    )
      return;
    ranked.current = true;
    if (
      c.time === 0 &&
      !c.playing &&
      stats.keys === 0 &&
      !stats.credited.size &&
      best !== l.selected
    )
      void select(best, false, true);
  }, [best, c.duration, manual, picker, busy]);
  function describe(v: Version) {
    const type = styleOf(v.title + " " + (v.album || ""));
    return (
      (v.direct
        ? "Video match"
        : type
          ? type.charAt(0).toUpperCase() + type.slice(1)
          : "Standard") +
      " · " +
      fmt(Math.round(v.duration))
    );
  }
  const lastLine = useRef(c.active);
  const direction = useRef(1);
  if (lastLine.current !== c.active) {
    direction.current = c.active > lastLine.current ? 1 : -1;
    lastLine.current = c.active;
  }
  const total = l.lines.length,
    i = c.active,
    line = l.lines[i];
  const ready = !!c.player && !error;
  const { accuracy, wpm } = stats;
  const [review, setReview] = useState(false);
  const [scrub, preview] = useState<number>();
  const dragging = useRef(false);
  function commitScrub(n: number) {
    dragging.current = false;
    preview(undefined);
    c.scrub(n);
  }
  const [backup, setBackup] = useState("");
  useEffect(
    () => () => {
      if (backup) URL.revokeObjectURL(backup);
    },
    [backup],
  );
  const keep = useRef(true);
  function record() {
    if (l.id === "local" || !c.p.save || !keep.current) return;
    void save({
      id: l.id,
      title: l.title,
      index: Math.min(c.active, c.lines.length - 1),
      total: c.lines.length,
      variant: current.current.selected?.key,
      manual: manualRef.current,
      offset: c.offset,
      missed: [...missed],
      solved: [...solved],
      accuracy: stats.accuracy,
      wpm: stats.wpm,
    });
  }
  useEffect(() => {
    c.offset = resume?.offset || 0;
    c.waiting = l.lines[0][0] + c.offset > 0;
    const disconnect = connect(
      host.current!,
      backup ? "local" : l.id,
      backup || l.url,
      (a) => {
        fail(false);
        c.player = a;
        a.rate(c.p.speed);
        if (resume) {
          const n = Math.min(resume.index, total - 1);
          c.jump(
            Math.max(0, l.lines[n][0] + c.offset - c.p.lead),
            !document.querySelector("dialog"),
            n,
          );
        }
        refresh();
      },
      (s) => {
        if (s === "error") fail(true);
        else c.state(s);
      },
    );
    const tick = setInterval(() => c.tick(), 50);
    window.addEventListener("pagehide", record);
    return () => {
      record();
      window.removeEventListener("pagehide", record);
      clearInterval(tick);
      c.cancel();
      disconnect();
      c.player = undefined;
      c.playing = false;
    };
  }, [backup]);
  useEffect(() => {
    if (ready) record();
  }, [i, end, ready, l, manual]);
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (document.querySelector("dialog,[role=menu]")) return;

      if (!e.altKey || !ready) return;
      const fn: Record<string, () => void> = {
        " ": () => c.toggle(),
        arrowleft: () => c.go(i - 1),
        arrowright: () => c.go(i + 1),
        r: () => c.go(i),
      };
      const action = fn[e.key.toLowerCase()];
      if (action) {
        e.preventDefault();
        action();
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
  function mark(ok: boolean) {
    if (ok) {
      if (!solved.has(i)) stats.finish(i);
      solved.add(i);
      if (review) missed.delete(i);
    } else missed.add(i);
    record();
  }
  function shared() {
    const url = new URL(location.href);
    url.search = new URLSearchParams({
      v: l.id,
      mode: p.mode,
      speed: String(p.speed),
    }).toString();
    link(url.href);
    navigator.clipboard?.writeText(url.href).catch(() => {});
  }
  function icon(
    name: string,
    graphic: React.ReactNode,
    fn: () => void,
    disabled = false,
    cls = "",
  ) {
    return (
      <button
        aria-label={name}
        title={name}
        className={"tool " + cls}
        onClick={fn}
        disabled={disabled}
      >
        {graphic}
      </button>
    );
  }
  const progress = c.duration || l.lines.at(-1)![1];
  const gap = c.waiting || !line;
  return (
    <main className="studio">
      {fullError && (
        <Modal
          title="Fullscreen unavailable"
          close={() => showFullError(false)}
        >
          <p>This browser blocked fullscreen. Try F11 on desktop.</p>
        </Modal>
      )}
      <div className="titlebar">
        <button onClick={back}>
          <ArrowLeft size={19} />
          Back
        </button>
        <h2>{l.title}</h2>

        {icon("How it works", <CircleHelp />, openHelp, false, "guideButton")}
        {!l.url && icon("Share exercise", <Link2 />, shared)}
        {icon(
          focus ? "Exit fullscreen" : "Fullscreen",
          focus ? <X /> : <Maximize2 />,
          fullscreen,
        )}
        <button
          aria-label="Settings"
          className="outline settings"
          onClick={() => show(true)}
        >
          <Settings2 />
          <span>Settings</span>
        </button>
      </div>
      {picker && (
        <Modal
          title="Choose captions"
          close={() => {
            switching.current++;
            loading(false);
            openPicker(false);
          }}
        >
          <p>
            Switching keeps your place in the video and starts a fresh score.
          </p>
          <div className="choices">
            {[undefined, ...versions].map((v, n) => {
              const active = v ? manual && v === l.selected : !manual;
              const choice = v ?? best;
              return (
                <button
                  key={v?.key ?? "auto"}
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() => void select(choice, !!v)}
                >
                  <span>
                    {v ? "Version " + n : "Auto"}
                    <small>
                      {describe(choice)}
                      {choice.approximate ? " · Approximate" : ""}
                    </small>
                  </span>
                  {active && <Check />}
                </button>
              );
            })}
          </div>
          {busy && <p role="status">Loading captions…</p>}
          {failure && (
            <Note kind="bad">
              That version is unavailable. Try another one.
            </Note>
          )}
        </Modal>
      )}
      <div className="layout">
        <aside className="leftRail">
          <h3>Practice mode</h3>{" "}
          <Modes
            onChange={() => {
              c.complete = false;
            }}
          />
          <div className="subtools">
            <div className="row">
              <Repeat2 size={19} />
              <span className="endLabel">Line end</span>
              <Pick
                title="Line end"
                value={p.end}
                choices={
                  p.mode === "Watch"
                    ? ["Pause", "Repeat", "Continue"]
                    : ["Pause", "Repeat"]
                }
                set={(end) => change({ end })}
              />
            </div>
            {p.end === "Repeat" && (
              <div className="row delay">
                <Timer size={18} /> Delay{" "}
                <Pick
                  title="Repeat delay"
                  value={p.delay}
                  suffix="s"
                  choices={[0, 0.5, 1, 2, 3, 5]}
                  set={(delay) => change({ delay })}
                />
              </div>
            )}
            {
              <div className="row offset">
                <SlidersHorizontal size={17} />
                Sync{" "}
                <Step
                  title="Sync"
                  value={+c.offset.toFixed(2)}
                  set={(n) => {
                    if (n !== +c.offset.toFixed(2)) {
                      shiftOffset(n);
                    }
                  }}
                />{" "}
                s
              </div>
            }
          </div>
          <div className="extras">
            <button
              className="match"
              disabled={!ready || !line}
              title="Set this line’s start to the current video time"
              onClick={() =>
                shiftOffset(
                  +((c.player?.time() ?? c.time) - line[0]).toFixed(2),
                )
              }
            >
              <Clock3 size={16} />
              Sync line here
            </button>
            {c.offset !== 0 && (
              <button className="resetTime" onClick={() => shiftOffset(0)}>
                Reset sync
              </button>
            )}{" "}
            <button
              className="keySound"
              aria-label="Sound effects"
              aria-pressed={!p.muted}
              title={p.muted ? "Enable sound effects" : "Mute sound effects"}
              onClick={() => {
                const muted = !p.muted;
                change({
                  muted,
                  ...(!muted && !p.keys && !p.error && !p.success
                    ? { keys: 25, error: 25, success: 35 }
                    : {}),
                });
                if (!muted)
                  tone(
                    p.keys
                      ? "keys"
                      : p.success
                        ? "success"
                        : p.error
                          ? "pop"
                          : "keys",
                  );
              }}
            >
              {p.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}FX{" "}
              {p.muted ? "off" : "on"}
            </button>
          </div>
        </aside>
        <div className="centerStage">
          <section className="player">
            <div className="screen">
              <div ref={host} />
            </div>
            <div className="transport">
              <div className="track">
                <span>{fmt(scrub ?? c.time)}</span>
                <input
                  aria-label="Seek"
                  type="range"
                  min={0}
                  step=".05"
                  max={progress}
                  disabled={!ready}
                  value={Math.min(scrub ?? c.time, progress)}
                  style={{
                    background:
                      "linear-gradient(to right,#ff642e " +
                      (100 * (scrub ?? c.time)) / progress +
                      "%,var(--line) 0)",
                  }}
                  onPointerDown={(e) => {
                    dragging.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onChange={(e) =>
                    dragging.current
                      ? preview(+e.target.value)
                      : commitScrub(+e.target.value)
                  }
                  onPointerUp={(e) => commitScrub(+e.currentTarget.value)}
                  onPointerCancel={() => {
                    dragging.current = false;
                    preview(undefined);
                  }}
                />
                <span>{fmt(progress)}</span>
              </div>
              <div className="buttons">
                {icon(
                  "Previous line",
                  <SkipBack />,
                  () => c.go(i - 1),
                  !ready || i === 0,
                )}
                {icon(
                  c.playing ? "Pause" : "Play",
                  c.playing ? (
                    <Pause fill="currentColor" />
                  ) : (
                    <Play fill="currentColor" />
                  ),
                  () => c.toggle(),
                  !ready,
                  "mainplay",
                )}
                {icon(
                  "Next line",
                  <SkipForward />,
                  () => c.go(i + 1),
                  !ready || i >= total - 1,
                )}
                {icon(
                  "Replay line",
                  <RotateCcw />,
                  () => c.go(Math.min(i, total - 1)),
                  !ready,
                )}
                {icon("Stop", <Square />, () => c.jump(0, false), !ready)}
                <Pick
                  title="Speed"
                  value={c.slow ? Math.min(0.75, p.speed) : p.speed}
                  choices={[0.5, 0.75, 1, 1.25, 1.5, 2]}
                  suffix="×"
                  set={(speed) => {
                    change({ speed });
                    c.slow = false;
                    c.player?.rate(speed);
                  }}
                />
              </div>
            </div>
            {error ? (
              <Note kind="bad">
                Playback unavailable. Check your connection or use your own copy
                with the same timed text.
                <label className="upload">
                  <ListMusic />
                  Open local media
                  <input
                    type="file"
                    accept="audio/*,video/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        c.jump(0, false);
                        setBackup(URL.createObjectURL(f));
                      }
                    }}
                  />
                </label>
              </Note>
            ) : !ready ? (
              <Note kind="warn">Loading player…</Note>
            ) : null}
          </section>
          <section className="paper">
            <div className="meter">
              <div style={{ width: (100 * solved.size) / total + "%" }} />
            </div>

            {gap ? (
              <div className="interlude">
                <img src="./assets/tape.svg" width="100" alt="" />
                <h2>{!line ? "Outro" : i ? "Listening break" : "Intro"}</h2>
                {line && (
                  <p>
                    <Clock3 size={18} /> Next line in{" "}
                    {Math.max(0, Math.ceil(line[0] + c.offset - c.time))}s
                  </p>
                )}
                {line ? (
                  <button
                    className="outline"
                    disabled={!ready}
                    onClick={() =>
                      c.jump(Math.max(0, line[0] + c.offset), true, i)
                    }
                  >
                    Skip to line <FastForward size={17} />
                  </button>
                ) : (
                  <button
                    className="outline"
                    onClick={() => {
                      c.pause();
                      finish(true);
                    }}
                  >
                    Finish
                  </button>
                )}
              </div>
            ) : (
              <Exercise
                key={[c.revision, i, p.mode, p.missing, p.extra, review].join(
                  "/",
                )}
                direction={direction.current}
                clock={c}
                stats={stats}
                mark={mark}
                review={review}
              />
            )}
            {review && (
              <button
                className="outline"
                onClick={() => {
                  const n = [...missed].find((x) => x > i) ?? [...missed][0];
                  if (n === undefined) {
                    c.pause();
                    finish(true);
                  } else c.go(n);
                }}
              >
                {missed.size
                  ? "Next mistake (" + missed.size + ")"
                  : "Finish review"}
              </button>
            )}
          </section>
        </div>
        <aside className="rightRail">
          <div className="coachArt">
            <Mascot
              badge
              mood={
                gap
                  ? "waiting"
                  : c.complete || stats.streak >= 3
                    ? "cheer"
                    : stats.imperfect.has(i)
                      ? "oops"
                      : stats.combo() >= 5
                        ? "idea"
                        : "happy"
              }
            />
          </div>
          <div className="metrics">
            <div className="lineJump">
              <button
                aria-label="Go back one line"
                disabled={!ready || i === 0}
                onClick={() => c.go(i - 1)}
              >
                <SkipBack size={16} />
              </button>
              <button className="lineMenu" onClick={() => showList(true)}>
                <ListMusic size={18} />
                Line {Math.min(total, i + 1)} / {total}
              </button>
              <button
                aria-label="Go forward one line"
                disabled={!ready || i >= total - 1}
                onClick={() => c.go(i + 1)}
              >
                <SkipForward size={16} />
              </button>
            </div>
            {["Write", "Type"].includes(p.mode) && (
              <span>
                <b>{wpm || "—"} WPM</b>
                <b>{accuracy == null ? "—" : accuracy + "%"} accuracy</b>
              </span>
            )}
          </div>

          {p.mode !== "Watch" && <Combo stats={stats} />}
          {l.selected && (
            <div className="captionControls">
              <button
                className="versions"
                aria-label="Choose captions"
                onClick={() => {
                  c.pause();
                  failed(false);
                  openPicker(true);
                }}
              >
                <Captions />
                <span>
                  Captions
                  <small>
                    {busy
                      ? "Finding match…"
                      : manual
                        ? "Version " + (versions.indexOf(l.selected) + 1)
                        : "Auto"}{" "}
                    · {fmt(Math.round(l.selected.duration))}
                  </small>
                </span>
                <ChevronDown size={16} />
              </button>
              {l.approximate && <small>Timing may differ</small>}
              {failure && !picker && <small>Kept the current version.</small>}
              {l.selected.key.startsWith("w") && (
                <a
                  href="https://clashgram.org"
                  target="_blank"
                  rel="noreferrer"
                >
                  Lyrics by Lastwave Lyrics
                </a>
              )}
            </div>
          )}
        </aside>
      </div>
      {settings && (
        <Settings
          close={() => show(false)}
          clear={() => {
            keep.current = false;
            clearHistory();
          }}
        />
      )}
      {list && (
        <Modal title="Jump to a line" close={() => showList(false)}>
          {l.lines.map(([start, , text], n) => (
            <button
              key={n}
              className="lineLink"
              aria-pressed={i === n}
              onClick={() => {
                showList(false);
                c.go(n);
              }}
            >
              {n + 1} · {fmt(Math.max(0, start + c.offset))} ·{" "}
              {p.mode === "Watch" || p.mode === "Type"
                ? text
                : "Line " + (n + 1)}
            </button>
          ))}
        </Modal>
      )}
      {share && (
        <Modal title="Share exercise" close={() => link("")}>
          <input
            className="entry"
            readOnly
            value={share}
            onFocus={(e) => e.target.select()}
          />
          <p>
            Includes the video link, mode and speed. Imported text stays
            private.
          </p>
        </Modal>
      )}
      {end && (
        <Modal title="Session complete" close={() => finish(false)}>
          <Result
            stats={stats}
            total={total}
            solved={solved.size}
            watch={p.mode === "Watch"}
          />
          {missed.size > 0 && p.mode !== "Watch" && (
            <button
              className="outline"
              onClick={() => {
                c.revision++;
                setReview(true);
                finish(false);
                change({ end: "Pause" });
                c.go([...missed][0]);
              }}
            >
              Review mistakes ({missed.size})
            </button>
          )}
          <button
            className="primary"
            onClick={() => {
              setReview(false);
              finish(false);
              missed.clear();
              solved.clear();
              Object.assign(stats, new Stats());
              c.jump(0);
            }}
          >
            Practice again
          </button>
          <button onClick={back}>Choose another video</button>
        </Modal>
      )}
    </main>
  );
}
