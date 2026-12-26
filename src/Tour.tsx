import { useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, X, ArrowLeft, Check } from "lucide-react";
import { Mascot } from "./Mascot";

import { tone } from "./store";
const modes = [
  ".modes",
  "Choose a mode",
  "Copy, write from memory, order words, fill gaps or watch.",
];
const home = [
  [".url", "Paste a link", "Use a YouTube video or a shared Loopi lesson."],
  modes,
  ["#submit", "Start practice", "Find timed text and open your lesson."],
  [
    ".label button",
    "Have your own files?",
    "Pair a recording with captions on this device.",
  ],
  [".sample", "Try a sample", "Tap a lesson to start without a link."],
  [".past h2", "Continue practicing", "Resume a recent lesson here."],
  ["#theme", "Switch theme", "Tap the moon or sun for light or dark mode."],
];
const studio = [
  [".buttons", "Control playback", "Play, stop, replay or change speed."],
  [
    ".versions",
    "Try another version",
    "Auto picks a match. Switch if the words sound off.",
  ],
  [".track", "Seek", "Drag to jump to the start of a line."],
  [
    ".subtools > .row:first-child",
    "Line end",
    "Pause or repeat. Watch also offers Continue.",
  ],
  [
    ".offset",
    "Sync the lines",
    "Use − or + to move the text by half a second.",
  ],
  modes,
  [
    ".lineJump",
    "Jump to a line",
    "Tap the line number for a list. Arrows step through lines.",
  ],
  [
    ".keySound",
    "Sound effects",
    "Mute all effects here. The video keeps its sound.",
  ],
  [".interlude button", "Listening break", "Skip the gap or let it play."],
  [
    ".task .entry",
    "Type along",
    "Blue is correct. Gold is corrected. Red needs a fix.",
  ],
  [
    ".task .fill",
    "Fill the blanks",
    "Correct words lock. Focus moves to the next gap.",
  ],
  [".pool", "Build the line", "Tap, drag or press a tile’s letter."],
  [".watch", "Listen along", "Tap a faded line to play it."],
  [
    ".actions",
    "Need a clue?",
    "Tap the bulb for one hint. Press Enter to check.",
  ],
  [".settings", "Personalize practice", "Set grading, fonts and sound levels."],
];
export function Tour({
  practice,
  close,
  complete,
}: {
  practice: boolean;
  complete: () => void;
  close: () => void;
}) {
  const [steps] = useState(() =>
    (practice ? studio : home).filter(
      ([selector]) => document.querySelector(selector)?.getClientRects().length,
    ),
  );
  const [index, go] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  const [selector, title, copy] = steps[index];
  const last = index === steps.length - 1;
  useLayoutEffect(() => {
    if (index === 0 && !navigator.userActivation?.hasBeenActive) return;
    const id = window.setTimeout(() => tone("success"), index === 0 ? 0 : 145);
    return () => clearTimeout(id);
  }, [index]);
  function next() {
    tone("keys");
    if (last) complete();
    else go(index + 1);
  }
  useLayoutEffect(() => {
    const dialog = ref.current!,
      y = window.scrollY;
    dialog.showModal();
    return () => {
      dialog.close();
      window.scrollTo(0, y);
    };
  }, []);
  useLayoutEffect(() => {
    const d = ref.current!,
      card = d.querySelector("article")!,
      ring = d.querySelector<HTMLElement>(".ring")!,
      shade = d.previousElementSibling as HTMLElement;
    const target = document.querySelector(selector);
    if (!target) {
      if (last) close();
      else go(index + 1);
      return;
    }
    function place() {
      const r = target!.getBoundingClientRect(),
        w = d.clientWidth,
        h = d.clientHeight;
      const l = Math.max(3, r.left - 5),
        t = Math.max(3, r.top - 5),
        right = Math.min(w - 3, r.right + 5),
        bottom = Math.min(h - 3, r.bottom + 5);
      const hole = [l, t, right, bottom].map((v) => v + "px");
      const [x, y, a, b] = hole;
      shade.style.clipPath = `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${x} ${y},${a} ${y},${a} ${b},${x} ${b},${x} ${y})`;
      Object.assign(ring.style, {
        left: x,
        top: y,
        width: right - l + "px",
        height: bottom - t + "px",
      });
      const below = h - bottom >= t;
      const room = below ? h - bottom : t;
      card.style.maxHeight = Math.max(110, room - 28) + "px";
      card.style.top =
        (below ? bottom + 15 : t - card.offsetHeight - 15) + "px";
      card.style.left =
        Math.max(
          10,
          Math.min(
            w - card.offsetWidth - 10,
            (l + right - card.offsetWidth) / 2,
          ),
        ) + "px";
    }
    target.scrollIntoView({ block: "center", behavior: "instant" });
    place();
    const observer = new ResizeObserver(place);
    observer.observe(document.body);
    observer.observe(d);
    observer.observe(target);
    observer.observe(card);
    window.addEventListener("scroll", place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", place, true);
    };
  }, [selector]);
  return (
    <>
      <div className="tourShade" />
      <dialog
        className="tour"
        ref={ref}
        aria-labelledby="tourTitle"
        onCancel={close}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") next();
          if (e.key === "ArrowLeft" && index) go(index - 1);
        }}
      >
        <div className="ring" />
        <article>
          <div className="row">
            <strong>
              LOOPI GUIDE · {index + 1} / {steps.length}
            </strong>
            <button aria-label="Close guide" onClick={close}>
              <X size={20} />
            </button>
          </div>
          <div className="lessonTip" key={selector} aria-live="polite">
            <Mascot
              mood={last ? "cheer" : index % 2 ? "curious" : "idea"}
              badge
            />
            <div>
              <h2 id="tourTitle">{title}</h2>
              <p>{copy}</p>
            </div>
          </div>
          <div className="row">
            <button onClick={() => (index ? go(index - 1) : close())}>
              {index ? (
                <>
                  <ArrowLeft size={16} />
                  Previous
                </>
              ) : (
                "Skip tour"
              )}
            </button>
            <button className="primary" onClick={next}>
              {last ? (
                <>
                  Done <Check size={17} />
                </>
              ) : (
                <>
                  Next <ArrowRight size={17} />
                </>
              )}
            </button>
          </div>
        </article>
      </dialog>
    </>
  );
}
