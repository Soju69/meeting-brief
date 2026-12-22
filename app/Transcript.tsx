import { Fragment, useMemo } from "react";
import { locate } from "@/lib/source";
import type { Task } from "@/lib/meeting";

export default function Transcript({
  text,
  tasks,
  active,
  choose,
}: {
  text: string;
  tasks: Task[];
  active: number | null;
  choose: (i: number) => void;
}) {
  // Split at quote boundaries so overlapping evidence never duplicates text.
  const parts = useMemo(() => {
    const spans = tasks.flatMap((task, id) => {
      const legacy = task.spans ? null : locate(text, task.quote);
      return (task.spans ?? (legacy ? [legacy] : [])).map((span) => ({ ...span, id }));
    });
    const edges = [
      ...new Set([0, text.length, ...spans.flatMap((s) => (s ? [s.start, s.end] : []))]),
    ].sort((a, b) => a - b);
    return edges.slice(1).map((end, i) => {
      const start = edges[i];
      return {
        start,
        value: text.slice(start, end),
        ids: spans.flatMap((s) => (s.start <= start && s.end >= end ? [s.id] : [])),
      };
    });
  }, [text, tasks]);
  return (
    <div className="transcript" tabIndex={0} aria-label="Текст встречи с цитатами">
      {parts.map(({ start, value, ids }) =>
        ids.length ? (
          <button
            key={start}
            className={start === 0 || text[start - 1] === "\n" ? "quote line-start" : "quote"}
            title="Перейти к задаче"
            data-ids={ids.join(" ")}
            aria-pressed={active !== null && ids.includes(active)}
            onClick={() => choose(ids[(ids.indexOf(active ?? -1) + 1) % ids.length])}
          >
            {value}
          </button>
        ) : (
          <Fragment key={start}>{value}</Fragment>
        ),
      )}
    </div>
  );
}
