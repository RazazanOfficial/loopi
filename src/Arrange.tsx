import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import { useEffect, useState } from "react";
import { shuffle } from "./engine";
const keys = "ASDFJKLGHQWERTYUIOPZXCVBNM";
function Tile({
  id,
  word,
  on,
  keycap,
  clue,
  wrong,
}: {
  id: number;
  word: string;
  on: () => void;
  keycap?: string;
  clue?: boolean;
  wrong: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id });
  const { setNodeRef: drop } = useDroppable({ id: "tile" + id });
  return (
    <span ref={drop}>
      <button
        type="button"
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        onClick={on}
        className={"tile " + (clue ? "clue" : wrong ? "wrong" : "")}
        style={
          transform
            ? {
                transform:
                  "translate(" + transform.x + "px," + transform.y + "px)",
                position: "relative",
                zIndex: isDragging ? 5 : 1,
              }
            : undefined
        }
      >
        {keycap && <kbd>{keycap}</kbd>}
        {word}
      </button>
    </span>
  );
}
function Tray({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={"tray " + id + (isOver ? " over" : "")}>
      {children}
    </div>
  );
}
export function Arrange({
  words,
  extra,
  hint,
  update,
  wrong,
  other,
}: {
  words: string[];
  extra: boolean;
  hint: boolean;
  update: (s: string) => void;
  wrong: boolean;
  other: string[];
}) {
  const [all] = useState(() =>
    extra
      ? [...words, ...other.filter((w) => !words.includes(w)).slice(0, 2)]
      : words,
  );
  const [order] = useState(() => shuffle(all.map((_, i) => i)));
  const [chosen, set] = useState<number[]>([]);
  const pool = order.filter((x) => !chosen.includes(x));
  const mismatch = chosen.findIndex((id, i) => all[id] !== words[i]);
  const slot = mismatch < 0 ? chosen.length : mismatch;
  const suggested = [...pool, ...chosen.slice(slot + 1)].find(
    (id) => all[id] === words[slot],
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );
  function move(id: number, to: string) {
    const next = chosen.filter((x) => x !== id);
    const dest = Number(to.slice(4));
    if (to !== "pool" && !(chosen.includes(id) && pool.includes(dest)))
      next.splice(
        to === "selected" || !chosen.includes(dest)
          ? next.length
          : chosen.indexOf(dest),
        0,
        id,
      );
    set(next);
    update(next.map((x) => all[x]).join(" "));
  }
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        document.querySelector("dialog,[role=menu]") ||
        (e.target as HTMLElement).tagName === "INPUT"
      )
        return;
      const id = pool[keys.indexOf(e.key.toUpperCase())];
      if (id !== undefined) move(id, "selected");
      if (e.key === "Backspace" && chosen.length) {
        e.preventDefault();
        move(chosen.at(-1)!, "pool");
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
  return (
    <DndContext
      sensors={sensors}
      onDragEnd={({ active, over }) => {
        if (over) move(Number(active.id), String(over.id));
      }}
    >
      <Tray id="selected">
        {!chosen.length
          ? "Drop or tap words here"
          : chosen.map((x, i) => (
              <Tile
                key={x}
                id={x}
                word={all[x]}
                clue={hint && x === suggested}
                wrong={
                  (hint && mismatch === i) || (wrong && all[x] !== words[i])
                }
                on={() => move(x, "pool")}
              />
            ))}
      </Tray>
      <Tray id="pool">
        {pool.map((x, i) => (
          <Tile
            key={x}
            id={x}
            word={all[x]}
            keycap={keys[i]}
            clue={hint && x === suggested}
            wrong={false}
            on={() => move(x, "selected")}
          />
        ))}
      </Tray>
    </DndContext>
  );
}
