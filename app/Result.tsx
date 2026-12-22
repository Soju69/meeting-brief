import { useState } from "react";
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  Quote,
  ListChecks,
  AudioLines,
  X,
} from "lucide-react";
import { asText, type Brief } from "@/lib/meeting";

type Props = {
  brief: Brief;
  active: number | null;
  select: (index: number | null) => void;
  done: number[];
  setDone: (next: number[]) => void;
  canHighlight: boolean;
};

function initials(owner: string) {
  return owner
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => Array.from(s)[0])
    .join("")
    .toUpperCase();
}

export default function Result({ brief, active, select, done, setDone, canHighlight }: Props) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);

  const plain = asText(brief, done);
  const total = brief.tasks.length;
  const people = [...new Set(brief.tasks.map((t) => t.owner).filter(Boolean))];

  async function copy() {
    try {
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setManual(true);
    }
  }

  return (
    <>
      <section className="panel" aria-labelledby="summary">
        <h2 id="summary">
          <AudioLines />
          Краткое резюме
        </h2>
        <p className="summary">{brief.summary}</p>
      </section>
      <section className="panel" id="tasks" aria-labelledby="list">
        <div className="bar">
          <h2 id="list">
            <ListChecks />
            Список задач
          </h2>
          {total > 0 && (
            <small>
              Выполнено {done.length} из {total}
            </small>
          )}
        </div>
        {brief.omitted && (
          <p role="status" className="muted">
            Не удалось подтвердить часть поручений. Пропущено задач: {brief.omitted}. Сверьте список
            с текстом встречи.
          </p>
        )}
        {!total && <p className="muted">На встрече задачи не обсуждались.</p>}
        {brief.tasks.map(({ title, owner, deadline, quote }, i) => {
          const picked = active === i;
          const checked = done.includes(i);
          return (
            <div
              key={i}
              id={"task-" + i}
              tabIndex={-1}
              className={"task" + (picked ? " picked" : "")}
            >
              <div className="task-line">
                <label>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      setDone(checked ? done.filter((n) => n !== i) : [...done, i]);
                      setCopied(false);
                    }}
                  />
                  <span className="box">
                    <Check />
                  </span>
                  <strong>{title}</strong>
                </label>
                <button
                  type="button"
                  className="source-btn"
                  aria-pressed={picked}
                  aria-label={(picked ? "Скрыть цитату. " : "Показать цитату. ") + title}
                  onClick={() => select(picked ? null : i)}
                >
                  <Quote />
                  <span>Цитата</span>
                </button>
              </div>
              {(owner || deadline) && (
                <div className="meta">
                  {owner && (
                    <span className="person">
                      <i
                        aria-hidden="true"
                        className={"avatar tone-" + (people.indexOf(owner) % 4)}
                      >
                        {initials(owner)}
                      </i>
                      {owner}
                    </span>
                  )}
                  {deadline && (
                    <span className="deadline">
                      <CalendarDays />
                      {deadline}
                    </span>
                  )}
                </div>
              )}
              {picked && !canHighlight && <blockquote>{quote}</blockquote>}
            </div>
          );
        })}
      </section>
      <div className="exports">
        <button className="copy" onClick={copy} aria-live="polite">
          {copied ? (
            <>
              <Check />
              Скопировано
            </>
          ) : (
            <>
              <Copy />
              Скопировать итоги
            </>
          )}
        </button>
        <a
          className="secondary"
          href={"data:text/plain;charset=utf-8," + encodeURIComponent(plain)}
          download="Итоги встречи.txt"
        >
          <Download />
          Скачать .txt
        </a>
      </div>
      {manual && (
        <div className="manual">
          <div className="bar">
            <label htmlFor="copy-text">Скопируйте текст вручную</label>
            <button
              className="icon"
              aria-label="Закрыть поле копирования"
              onClick={() => setManual(false)}
            >
              <X />
            </button>
          </div>
          <textarea
            id="copy-text"
            autoFocus
            value={plain}
            readOnly
            onFocus={(e) => e.currentTarget.select()}
          />
        </div>
      )}
    </>
  );
}
