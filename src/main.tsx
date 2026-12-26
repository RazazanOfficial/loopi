import "./migrate";
import { Tour } from "./Tour";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  CircleHelp,
  Clipboard,
  Moon,
  Sun,
  Play,
  FileUp,
  ArrowDownRight,
} from "lucide-react";
import { Modal, Modes, Note } from "./ui";
import {
  sharedExercise,
  videoID,
  lookup,
  searchLyrics,
  identify,
  captions,
  samples,
  type Lesson,
} from "./services";
import { history, type RecordEntry, type Start } from "./history";
import { Mascot } from "./Mascot";

import { prime, tone, useSettings } from "./store";
import { modes, type Mode } from "./engine";
import { Studio } from "./Studio";
import "./style.css";
import "./studio.css";
document.addEventListener("pointerdown", prime, { once: true });
document.addEventListener("keydown", prime, { once: true });
const params = new URLSearchParams(location.search);
const shared = params.get("v") || "";
const mode = params.get("mode") as Mode;
if (modes.includes(mode)) useSettings.getState().change({ mode });
const speed = Number(params.get("speed"));
if ([0.5, 0.75, 1, 1.25, 1.5, 2].includes(speed))
  useSettings.getState().change({ speed });
function Home({ start }: { start: Start }) {
  const { p } = useSettings();
  const [url, set] = useState(
    /^[a-zA-Z0-9_-]{11}$/.test(shared) ? "https://youtu.be/" + shared : "",
  );
  const [unmatched, offer] = useState<Lesson>();
  const [artist, setArtist] = useState(""),
    [track, setTrack] = useState("");
  const [noticeID, bump] = useState(0);
  const [busy, status] = useState(""),
    [err, error] = useState(""),
    [lesson, edit] = useState<Lesson>(),
    [raw, write] = useState(""),
    [past, recent] = useState<RecordEntry[]>([]);
  const [local, file] = useState<File>(),
    seq = useRef(0),
    resume = useRef<RecordEntry | undefined>(undefined);
  useEffect(() => {
    if (p.save)
      history().then((rows) =>
        recent(rows.filter((r) => /^[a-zA-Z0-9_-]{11}$/.test(r.id))),
      );
    return () => {
      seq.current++;
    };
  }, []);
  async function retry() {
    if (!unmatched || busy || !artist.trim() || !track.trim()) return;
    const token = ++seq.current;
    status("Looking for the song…");
    const l = await searchLyrics(unmatched.id, unmatched.title, {
      artist: artist.trim(),
      track: track.trim(),
      full: track.trim(),
      live: true,
    });
    if (token !== seq.current) return;
    status("");
    if (l.lines.length) start(l);
    else {
      tone("pop");
      bump((n) => n + 1);
      error(
        l.source === "Unavailable"
          ? "Music search is unavailable. Try again shortly."
          : "No timed lyrics for this artist and song. Try a different title.",
      );
    }
  }
  async function run(link: string, entry?: RecordEntry) {
    offer(undefined);
    const sharedInfo = sharedExercise(link, location.href);
    const id = sharedInfo?.id || videoID(link);
    if (sharedInfo) {
      const { mode, speed } = sharedInfo;
      if (modes.includes(mode as Mode))
        useSettings.getState().change({ mode: mode as Mode });
      if ([0.5, 0.75, 1, 1.25, 1.5, 2].includes(speed))
        useSettings.getState().change({ speed });
    }
    if (!id) {
      tone("pop");
      bump((n) => n + 1);
      error("Paste a YouTube or Loopi practice link.");
      return;
    }
    const token = ++seq.current;
    resume.current = entry;
    error("");
    const l = await lookup(id, (m) => {
      if (token === seq.current) status(m);
    });
    if (token !== seq.current) return;
    status("");
    if (l.lines.length) {
      if (entry?.variant && l.selected?.key !== entry.variant) {
        const previous = l.versions?.find((v) => v.key === entry?.variant);
        if (previous) {
          try {
            l.lines = await previous.load();
            l.selected = previous;
            l.approximate = previous.approximate;
          } catch {
            entry = undefined;
          }
        } else entry = undefined;
      }
      if (token === seq.current) start(l, entry);
    } else {
      tone("pop");
      offer(l);
      const suggestion = identify(l.title, "");
      setArtist(suggestion?.artist || "");
      setTrack(suggestion?.track || "");
      error(
        l.source === "Unavailable"
          ? "Couldn’t reach the lookup service. Try again or search by song."
          : "No matching timed text yet. Try another link or one of the samples below.",
      );
    }
  }
  function manual() {
    resume.current = undefined;
    error("");
    write("");
    const id = videoID(url);
    if (url && !id) {
      error("Check the YouTube link or clear it for a local file.");
      return;
    }
    edit({
      title: id ? "YouTube video" : "Local media",
      id: id || "",
      source: "Imported",
      lines: [],
    });
  }
  return (
    <main>
      <div className="hero">
        <img
          style={{ aspectRatio: "270 / 290" }}
          className="left art"
          src="./assets/tape.svg"
          alt=""
        />
        <img className="right art" src="./assets/paper.svg" alt="" />
        <h1>
          Listen. Type.{" "}
          <em>
            Repeat.
            <svg viewBox="0 0 220 18">
              <path
                d="M3 15Q75 -4 216 8Q134 3 19 16"
                stroke="currentColor"
                fill="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </em>
        </h1>
        <p>Practice listening and typing with your favorite videos.</p>
        <form
          id="start"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) run(url);
          }}
        >
          <div className="url">
            <svg width="29" height="22" viewBox="0 0 29 22">
              <rect y="1" width="29" height="20" rx="6" fill="#ff0033" />
              <path d="M12 6l8 5-8 5Z" fill="white" />
            </svg>
            <input
              value={url}
              onChange={(e) => {
                seq.current++;
                offer(undefined);
                status("");
                error("");
                set(e.target.value);
              }}
              placeholder="Paste a YouTube or Loopi link…"
              aria-label="YouTube link"
            />
            <button
              type="button"
              aria-label="Paste"
              onClick={async () => {
                try {
                  set(await navigator.clipboard.readText());
                  seq.current++;
                  offer(undefined);
                  status("");
                  error("");
                } catch {
                  error("Paste with Ctrl+V, ⌘V or a long press.");
                }
              }}
            >
              <Clipboard size={20} />
            </button>
          </div>
          <div className="row label">
            Practice mode{" "}
            <button type="button" disabled={!!busy} onClick={manual}>
              <FileUp size={17} />
              Import files
            </button>
          </div>
          <Modes />
          <button id="submit" className="primary" disabled={!!busy}>
            Start practice <ArrowRight />
          </button>
          {busy ? (
            <Note kind="warn">{busy}</Note>
          ) : err && !lesson ? (
            <Note key={noticeID} kind="bad">
              {err}
            </Note>
          ) : null}
        </form>
        {unmatched && (
          <details className="songFix">
            <summary>Is this a song? Search by artist and title</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                retry();
              }}
            >
              <input
                aria-label="Artist"
                placeholder="Artist"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
              />
              <input
                aria-label="Song title"
                placeholder="Song title"
                value={track}
                onChange={(e) => setTrack(e.target.value)}
              />
              <button
                className="outline"
                disabled={!!busy || !artist.trim() || !track.trim()}
              >
                Find lyrics
              </button>
            </form>
          </details>
        )}
      </div>
      <section id="samples">
        <h2>
          Try a sample <ArrowDownRight />
        </h2>
        <div id="cards">
          {samples.map((l) => (
            <button
              key={l.id}
              className="sample"
              disabled={!!busy}
              onClick={() => {
                const u = "https://youtu.be/" + l.id;
                set(u);
                run(u);
                document
                  .querySelector("#submit")
                  ?.scrollIntoView({ block: "center" });
              }}
            >
              <span className="disc">
                <Play size={14} fill="currentColor" />
              </span>
              <span>
                <b>{l.title}</b>
                <small>{l.by}</small>
              </span>
            </button>
          ))}
        </div>
        {past.length > 0 && (
          <section className="past">
            <h2>
              Recent practice <span>{past.length}</span>
            </h2>
            <div className="recentTable">
              <table>
                <thead>
                  <tr>
                    <th>Lesson</th>
                    <th>Completed</th>
                    <th>WPM</th>
                    <th>Accuracy</th>
                    <th>Resume</th>
                  </tr>
                </thead>
                <tbody>
                  {past.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <b>{r.title}</b>
                        <small>
                          Line {r.index + 1} of {r.total}
                        </small>
                      </td>
                      <td>
                        {r.solved.length} / {r.total}
                        <div className="meter">
                          <div
                            style={{
                              width: (100 * r.solved.length) / r.total + "%",
                            }}
                          />
                        </div>
                      </td>
                      <td>{r.wpm || "—"}</td>
                      <td>{r.accuracy == null ? "—" : r.accuracy + "%"}</td>
                      <td>
                        <button
                          className="outline"
                          aria-label={"Resume " + r.title}
                          disabled={!!busy}
                          onClick={() => run("https://youtu.be/" + r.id, r)}
                        >
                          <Play size={16} fill="currentColor" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </section>
      {lesson && (
        <Modal
          title="Import timed text"
          close={() => {
            edit(undefined);
            error("");
            write("");
            file(undefined);
          }}
        >
          {lesson.id ? (
            <>
              <Note>
                {lesson.title === "YouTube video"
                  ? "Add timed text for your video."
                  : "No timed text found automatically. Paste the transcript with timestamps."}
              </Note>
              <p>
                <a
                  target="_blank"
                  rel="noopener"
                  href={"https://youtube.com/watch?v=" + lesson.id}
                >
                  YouTube → Show transcript ↗
                </a>
              </p>
            </>
          ) : (
            <label className="upload">
              <FileUp />
              {local?.name || "Choose your video or audio"}
              <input
                type="file"
                accept="audio/*,video/*"
                onChange={(e) => file(e.target.files?.[0])}
              />
            </label>
          )}
          <textarea
            rows={5}
            value={raw}
            onChange={(e) => write(e.target.value)}
            aria-label="Transcript"
            placeholder={"0:02 The first line\n0:07 The second line"}
          />
          <label className="upload">
            <FileUp />
            Open SRT, VTT, LRC or TXT
            <input
              type="file"
              accept=".srt,.vtt,.lrc,.txt"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f && f.size < 3000000) write(await f.text());
                else error("Choose a file under 3 MB.");
              }}
            />
          </label>
          {err && (
            <Note key={noticeID} kind="bad">
              {err}
            </Note>
          )}
          <button
            className="primary"
            onClick={() => {
              const lines = captions(raw);
              if (!lines.length || (!lesson.id && !local)) {
                error("Add media and at least one timestamped line.");
                return;
              }
              start(
                lesson.id
                  ? { ...lesson, lines }
                  : {
                      ...lesson,
                      lines,
                      id: "local",
                      title: local!.name,
                      url: URL.createObjectURL(local!),
                    },
                resume.current,
              );
            }}
          >
            Start practice <ArrowRight />
          </button>
        </Modal>
      )}
    </main>
  );
}
const seenGuides = new Set<string>();
function App() {
  const { p, change } = useSettings();
  const [session, open] = useState<{ lesson: Lesson; resume?: RecordEntry }>(),
    [help, show] = useState(false),
    [tour, guide] = useState(false);
  const guideKey = session ? "loopi-guide-practice" : "loopi-guide-home";
  React.useLayoutEffect(() => {
    if (seenGuides.has(guideKey)) return;
    try {
      if (localStorage.getItem(guideKey) === "done") return;
    } catch {}
    guide(true);
  }, [guideKey]);
  function finishTour() {
    seenGuides.add(guideKey);
    try {
      localStorage.setItem(guideKey, "done");
    } catch {}
    guide(false);
  }
  document.documentElement.classList.toggle("dark", p.dark);
  document.documentElement.classList.toggle("still", !p.animate);
  const start: Start = (lesson, resume) => {
    window.scrollTo(0, 0);
    open({ lesson, resume });
  };
  function back() {
    if (session?.lesson.id === "local")
      URL.revokeObjectURL(session.lesson.url!);
    open(undefined);
    window.scrollTo(0, 0);
  }
  return (
    <div className={session ? "inside" : ""}>
      <header>
        <button className="brand" onClick={back}>
          <Mascot />
          Loopi
        </button>
        <nav>
          <button onClick={() => show(true)}>
            <CircleHelp size={20} />
            How it works
          </button>
          <button
            id="theme"
            aria-label="Toggle dark mode"
            onClick={() => change({ dark: !p.dark })}
          >
            {p.dark ? <Sun /> : <Moon />}
          </button>
        </nav>
      </header>
      {session ? (
        <Studio
          {...session}
          back={back}
          help={help}
          tour={tour}
          openHelp={() => show(true)}
        />
      ) : (
        <Home start={start} />
      )}
      {tour && (
        <Tour
          complete={finishTour}
          practice={!!session}
          close={() => guide(false)}
        />
      )}
      {help && (
        <Modal title="How it works" close={() => show(false)}>
          <button
            className="primary"
            onClick={() => {
              show(false);
              guide(true);
            }}
          >
            Start guided tour <ArrowRight size={18} />
          </button>
          <div className="helpTips">
            <div>
              <b>Start</b>Paste a link or try a sample.
            </div>
            <div>
              <b>Replay</b>Hear the current line again.
            </div>
            <div>
              <b>Hint</b>Tap the bulb or press Alt + H.
            </div>
          </div>
          <details>
            <summary>Captions and privacy</summary>
            <p>
              We check the video catalog, then request the video title from
              Noembed or YouTube. For songs we send the video ID, artist and
              track to two music catalogs to match the recording. Live versions
              may differ. Use Sync to adjust timing. YouTube CC alone doesn’t
              provide a transcript to this site. Local files stay on your
              device.
            </p>
          </details>
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
