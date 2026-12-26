import { useEffect, useState } from "react";
import { Flame, Zap } from "lucide-react";
import { Mascot } from "./Mascot";

export class Stats {
  keys = 0;
  hits = 0;
  errors = 0;
  elapsed = 0;
  lastKey = 0;
  count = 0;
  lastWord = 0;
  streak = 0;
  best = 0;
  peak = 0;
  latest = -1;
  burst = 0;
  imperfect = new Set<number>();
  credited = new Set<string>();
  get accuracy() {
    return this.keys ? Math.round((this.hits * 100) / this.keys) : null;
  }
  get wpm() {
    return this.elapsed
      ? Math.round((this.hits * 12000) / Math.max(3000, this.elapsed))
      : 0;
  }
  frozenAt: number | null = null;
  freeze(stop: boolean, now = Date.now()) {
    if (stop && this.frozenAt == null) {
      this.frozenAt = now;
      this.lastKey = 0;
    } else if (!stop && this.frozenAt != null) {
      this.lastWord += now - this.frozenAt;
      this.frozenAt = null;
    }
  }
  typing(now = Date.now()) {
    if (this.lastKey) this.elapsed += Math.max(0, now - this.lastKey);
    this.lastKey = now;
  }
  combo(now = Date.now()) {
    const idle = (this.frozenAt ?? now) - this.lastWord;
    return Math.max(
      0,
      this.count - Math.max(0, 1 + Math.floor((idle - 1500) / 350)),
    );
  }
  activity(now = Date.now()) {
    this.count = this.combo(now);
    this.lastWord = this.frozenAt ?? now;
  }
  word(line: number, index: number, now = Date.now()) {
    const id = line + "/" + index;
    if (this.credited.has(id)) return;
    this.credited.add(id);
    this.count = this.combo(now) + 1;
    this.lastWord = this.frozenAt ?? now;
    this.peak = Math.max(this.peak, this.count);
    this.burst++;
  }
  mistake(line: number) {
    this.imperfect.add(line);
    this.count = 0;
    this.streak = 0;
  }
  finish(line: number) {
    this.lastKey = 0;
    this.streak = this.imperfect.has(line)
      ? 0
      : line === this.latest + 1
        ? this.streak + 1
        : 1;
    this.best = Math.max(this.best, this.streak);
    this.latest = line;
  }
}
export function Combo({ stats }: { stats: Stats }) {
  const [, tick] = useState(0);
  const count = stats.combo();
  useEffect(() => {
    if (!count) return;
    const timer = setInterval(() => tick((x) => x + 1), 250);
    return () => clearInterval(timer);
  }, [!!count]);
  const levels = [
    [50, "Legendary!", "#ffc227"],
    [30, "Unstoppable!", "#a485ff"],
    [20, "On fire!", "#ff624b"],
    [10, "Excellent!", "#ff9c36"],
    [5, "Great!", "#49dfa1"],
    [0, "Nice!", "#58c6ff"],
  ] as const;
  const [, label, color] = levels.find(([min]) => count >= min)!;
  return (
    <div
      className="comboBar"
      style={{ "--flare": color } as React.CSSProperties}
    >
      <div className="scorePair">
        <b key={"c" + count}>
          <Zap fill="currentColor" />
          {count}×<small>Combo</small>
        </b>
        <b key={"s" + stats.streak}>
          <Flame fill="currentColor" />
          {stats.streak}
          <small>Streak</small>
        </b>
      </div>
      {!!count && (
        <strong
          key={stats.burst}
          className="burst"
          style={{
            rotate: ((stats.burst * 13) % 21) - 10 + "deg",
            scale: 0.93 + (stats.burst % 5) * 0.04,
            right: 4 + ((stats.burst * 17) % 20) + "px",
          }}
        >
          <Flame fill="currentColor" size={38} />
          {stats.count}× <small>{label}</small>
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} style={{ rotate: i * 40 + "deg" }} />
          ))}
        </strong>
      )}
      {!!stats.streak && (
        <strong className="perfectFlash" key={stats.streak}>
          <Flame fill="currentColor" /> {stats.streak} perfect{" "}
          {stats.streak === 1 ? "line" : "lines"}!
        </strong>
      )}
    </div>
  );
}
export function Result({
  stats,
  total,
  solved,
  watch,
}: {
  stats: Stats;
  total: number;
  solved: number;
  watch: boolean;
}) {
  const accuracy = stats.accuracy;
  const score = Math.round(
    (solved / total) * (accuracy == null ? 100 : 70 + 0.3 * accuracy),
  );
  const level = watch
    ? 4
    : score >= 90
      ? 4
      : score >= 70
        ? 3
        : score >= 50
          ? 2
          : score >= 30
            ? 1
            : 0;
  const faces = ["oops", "curious", "idea", "happy", "cheer"] as const;
  return (
    <div className="report">
      <div className="celebrate">
        {Array.from({ length: 42 }, (_, i) => (
          <i
            aria-hidden
            key={i}
            style={{
              left: ((i * 37) % 100) + "%",
              animationDelay: (i % 11) * 0.09 + "s",
              animationDuration: 1.6 + (i % 6) * 0.25 + "s",
              background: [
                "#fa572c",
                "#f8b927",
                "#0983ed",
                "#18b680",
                "#925afc",
              ][i % 5],
            }}
          />
        ))}
        <Mascot mood={faces[level]} badge />
        <div>
          <small>{watch ? "WATCH SESSION" : "SESSION SCORE"}</small>
          <strong>{watch ? "Finished" : score + "/100"}</strong>
          <b>
            {watch
              ? "Thanks for listening!"
              : [
                  "Keep practicing",
                  "Fair",
                  "Steady progress",
                  "Great work!",
                  "Excellent!",
                ][level]}
          </b>
        </div>
      </div>
      {!watch && (
        <>
          <div className="rating" aria-label="Performance levels">
            {faces.map((m, i) => (
              <span key={m} aria-current={i === level}>
                <Mascot mood={m} />
              </span>
            ))}
          </div>
          <div className="totals">
            {[
              ["Solved", solved + "/" + total],
              ["Accuracy", accuracy == null ? "—" : accuracy + "%"],
              ["Best streak", stats.best],
              ["Top combo", stats.peak + "×"],
            ].map(([label, n]) => (
              <div key={label}>
                <strong>{n}</strong>
                {label}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
