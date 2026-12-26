import { locate, seek, type Options } from "./engine";
import type { Line } from "./services";
import type { Player } from "./media";

export class Playback {
  player?: Player;
  active = 0;
  waiting = false;
  playing = false;
  time = 0;
  duration = 0;
  offset = 0;
  held = false;
  reached = -1;
  complete = false;

  slow = false;
  revision = 0;
  private targeted = false;
  private pending?: number;
  private resetAt = 0;
  private timer?: number;
  private last = 0;
  private polled = 0;
  private ended = false;
  constructor(
    public lines: Line[],
    public p: Options,
    public render: () => void,
    public missed: (line: number) => void,
    public summary: () => void,
  ) {}
  changeLines(lines: Line[]) {
    this.cancel();
    this.revision++;
    this.lines = lines;
    this.pending = undefined;
    this.held = this.complete = this.slow = this.ended = false;
    this.player?.rate(this.p.speed);
    this.reached = -1;
  }
  refreshHold() {
    if (!this.held) return;
    this.cancel();
    if (this.p.mode === "Watch" && this.p.end === "Continue") {
      this.play();
    } else if (this.p.end === "Repeat") {
      this.timer = window.setTimeout(() => {
        if (this.held) this.go(this.active);
      }, 1000 * this.p.delay);
    }
  }
  cancel() {
    window.clearTimeout(this.timer);
  }
  pause() {
    this.cancel();
    this.player?.pause();
    this.playing = false;
    this.render();
  }
  play() {
    this.cancel();
    if (this.held && this.p.mode === "Watch" && this.p.end !== "Repeat") {
      this.held = false;
      this.active++;
      this.waiting = true;
    }
    if (this.held && !this.complete) {
      this.go(this.active);
      return;
    }
    this.held = false;
    if (this.ended) {
      this.summary();
      return;
    }
    this.player?.play();
  }
  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }
  jump(t: number, play = true, index?: number) {
    this.cancel();
    if (index === undefined || this.complete) this.revision++;
    this.targeted =
      index !== undefined && this.lines[index]?.[0] + this.offset > t;
    if (index !== this.active) this.reached = -1;
    this.held = this.complete = this.ended = false;
    this.slow = false;
    this.player?.rate(this.p.speed);
    this.time = this.last = t;
    const pos = locate(this.lines, t - this.offset);
    this.active = index ?? (pos.current >= 0 ? pos.current : pos.next);
    this.waiting =
      !this.targeted && (pos.current < 0 || this.active !== pos.current);
    this.pending = t;
    this.resetAt = performance.now() + 1400;
    this.player?.seek(t);
    if (play) this.player?.play();
    else this.pause();
    this.render();
  }
  go(i: number) {
    if (i < 0 || i >= this.lines.length) return;
    const slow = this.slow && i === this.active;
    this.jump(
      Math.max(0, this.lines[i][0] + this.offset - this.p.lead),
      true,
      i,
    );
    if (slow) {
      this.slow = true;
      this.player?.rate(Math.min(0.75, this.p.speed));
    }
  }
  // Re-evaluate the active line at the same playhead. Keep work on the same line.
  retime() {
    const t = this.player?.time() ?? this.time;
    const pos = locate(this.lines, t - this.offset);
    const index = pos.current >= 0 ? pos.current : pos.next;
    this.time = this.last = t;
    if (index !== this.active) {
      this.cancel();
      this.active = index;
      this.held = this.complete = false;
      this.reached = -1;
    }
    this.waiting = pos.current < 0;
    this.targeted = false;
    this.render();
  }
  scrub(t: number) {
    const pos = locate(this.lines, t - this.offset);
    this.jump(
      seek(this.lines, t, this.offset, this.p.lead),
      true,
      pos.current >= 0 ? pos.current : undefined,
    );
  }
  solve() {
    this.reached = -1;
    this.complete = true;
    this.cancel();
    if (this.held || !this.playing) {
      this.held = false;
      this.timer = window.setTimeout(() => {
        if (this.ended) this.summary();
        else this.player?.play();
      }, 450);
    }
    this.render();
  }
  state(s: string) {
    this.playing = s === "playing";
    if (s === "ended") {
      this.ended = true;
      this.tick(true);
    }
    this.render();
  }
  tick(end = false) {
    const a = this.player;
    if (!a) return;
    const oldDuration = this.duration;
    this.duration = a.duration() || this.duration;
    if (
      !end &&
      this.held &&
      !this.playing &&
      Math.abs(a.time() - this.time) < 1
    )
      return;
    const now = end ? this.duration : a.time();
    if (
      !end &&
      this.pending !== undefined &&
      Math.abs(now - this.pending) > 0.65 &&
      performance.now() < this.resetAt
    )
      return;
    const elapsed = performance.now() - this.polled;
    this.polled = performance.now();
    const external =
      this.pending === undefined &&
      !end &&
      elapsed < 500 &&
      Math.abs(now - this.last) > 1.25 &&
      document.visibilityState === "visible";
    this.pending = undefined;
    if (external) {
      this.scrub(now);
      return;
    }
    if (
      !end &&
      !this.playing &&
      this.time === now &&
      oldDuration === this.duration
    )
      return;
    this.last = this.time = now;
    if (this.held && this.playing) {
      if (this.p.mode === "Watch" && this.p.end !== "Repeat") {
        this.held = false;
        this.active++;
      } else {
        this.go(this.active);
        return;
      }
    }
    if (!this.playing && !end) {
      this.render();
      return;
    }
    const t = now - this.offset;
    while (this.active < this.lines.length) {
      const [start, finish] = this.lines[this.active];
      if (!end && t < start) {
        this.waiting = !this.targeted;
        break;
      }
      this.targeted = false;
      this.waiting = false;
      const boundary = Math.min(
        finish,
        this.lines[this.active + 1]?.[0] ?? Infinity,
      );
      if (!end && t < boundary) break;
      if (!this.complete) {
        if (this.p.mode !== "Watch" || this.p.end !== "Continue") {
          this.reached = this.active;
          this.held = true;
          this.pause();
          this.refreshHold();
          return;
        }
        if (this.p.mode !== "Watch") this.missed(this.active);
      }
      this.complete = false;
      this.active++;
      if (this.slow) a.rate(this.p.speed);
      this.slow = false;
      if (end) break;
    }
    if (this.active >= this.lines.length) this.waiting = true;
    if (end) this.summary();
    this.render();
  }
}
