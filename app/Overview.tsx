import { ArrowUpRight, CalendarDays, Circle, ListChecks, AlignLeft } from "lucide-react";
import { examples } from "./example";

export function Wave() {
  return (
    <svg className="wave" viewBox="0 0 360 78" aria-hidden="true">
      {Array.from({ length: 90 }, (_, i) => {
        const peak = (p: number, w: number) => Math.exp(-(((i - p) / w) ** 2));
        const h =
          1.3 +
          (peak(16, 6) * 13 +
            peak(34, 7) * 26 +
            peak(49, 4) * 10 +
            peak(63, 8) * 34 +
            peak(77, 4) * 10) *
            (0.34 + 0.66 * Math.cos(i * 2.7) ** 2);
        return (
          <path
            key={i}
            d={`M${2 + i * 4} ${39 - h}v${2 * h}`}
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity={0.28 + h / 48}
          />
        );
      })}
    </svg>
  );
}

export function Overview({ index, open }: { index: number; open?: () => void }) {
  const item = examples[index];
  return (
    <aside className="panel overview" aria-label="Пример результата">
      <div className="bar previewTitle">
        <span>Пример результата</span>
        {open ? (
          <button onClick={open}>
            Открыть пример
            <ArrowUpRight />
          </button>
        ) : (
          <small>{item.title}</small>
        )}
      </div>
      <div className="sampleSummary">
        <h2>
          <AlignLeft />
          Краткое резюме
        </h2>
        <p>{item.brief.summary}</p>
      </div>
      <div className="sampleTasks">
        <h2>
          <ListChecks />
          Список задач <small>{item.brief.tasks.length}</small>
        </h2>
        {item.brief.tasks.map(({ owner, title, deadline }, i) => (
          <div className="sampleRow" key={title}>
            <Circle />
            <div>
              <strong>{title}</strong>
              <div className="meta">
                <span className="person">
                  <i className={"avatar tone-" + i}>{owner?.[0]}</i>
                  {owner}
                </span>
                {deadline && (
                  <span className="deadline">
                    <CalendarDays />
                    {deadline}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
