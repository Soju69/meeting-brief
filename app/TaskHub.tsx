import { useEffect, useRef, useState } from "react";
import {
  Pin,
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  CalendarDays,
  Columns2,
  List,
  Users,
  ArrowRight,
  ArrowLeft,
  Check,
  ChevronDown,
  CircleCheck,
  CircleDashed,
  Clock,
  FileText,
  Trash2,
  X,
} from "lucide-react";
import { OwnerButton, type Assign } from "./Owner";
import type { Report } from "./Workspace";
import { examples } from "./example";

type Update = (id: number, done: number[]) => void;
export type Page = "Задачи" | "История" | null;
const titleOf = (r: Report) =>
  examples.find((e) => e.text === r.text)?.title ||
  "Встреча · " +
    new Date(r.id).toLocaleString("ru", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
function Status({ r }: { r: Report }) {
  const n = r.done.length,
    total = r.brief.tasks.length;
  const state = !total ? 0 : n === total ? 3 : n ? 2 : 1;
  const Icon = [Clock, Clock, CircleDashed, CircleCheck][state];
  return (
    <span className={"pill s" + state}>
      <Icon />
      {["Без задач", "К выполнению", "В работе", "Готово"][state]}
    </span>
  );
}
function Ring({ r }: { r: Report }) {
  const n = r.done.length,
    total = r.brief.tasks.length;
  return (
    <span className="progressRing" aria-label={`Выполнено ${n} из ${total}`} role="img">
      <svg viewBox="0 0 36 36">
        <circle cx="18" cy="18" r="16" opacity=".16" />
        <circle
          cx="18"
          cy="18"
          r="16"
          pathLength="100"
          strokeDasharray={(100 * n) / (total || 1) + " 100"}
        />
      </svg>
      {n}
    </span>
  );
}
function Rows({ r, update, assign, filter = 0 }: { assign: Assign; r: Report; update: Update; filter?: number }) {
  return (
    <div className="taskRows">
      {r.brief.tasks.map(({ title, deadline }, i) => {
        const done = r.done.includes(i);
        if ((filter === 1 && done) || (filter === 2 && !done)) return null;
        return (
          <div className="taskEntry" key={i}>
            <button
              role="checkbox"
              aria-checked={done}
              onClick={() => update(r.id, done ? r.done.filter((k) => k !== i) : [...r.done, i])}
            >
              <span className="tick">{done && <Check />}</span>
              <span className="rowText">
                {title}
                {deadline && <small>{deadline}</small>}
              </span>
            </button>
            <OwnerButton task={r.brief.tasks[i]} tone={i} onClick={() => assign(r.id, i)} />
          </div>
        );
      })}
    </div>
  );
}
export function QuickTasks({ r, update, assign, go }: { assign: Assign; r: Report; update: Update; go: () => void }) {
  const [expanded, set] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  const people = [...new Set(r.brief.tasks.map((t) => t.owner).filter(Boolean))];
  useEffect(() => {
    if (!expanded) return;
    const outside = (e: Event) => {
      if ((e.target as Element).closest?.(".ownerDialog")) return;
      if (!el.current?.contains(e.target as Node)) set(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target as Element).closest?.(".ownerDialog")) {
        set(false);
        el.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [expanded]);
  return (
    <div className="quick" ref={el} data-open={expanded}>
      <button className="quickHead" aria-expanded={expanded} onClick={() => set(!expanded)}>
        <Ring r={r} />
        <span className="quickCopy">
          <strong>
            {r.pinned && <Pin className="tinyPin" />}
            {titleOf(r)}
          </strong>
          <Status r={r} />
        </span>
        <span className="people">
          {people.slice(0, 3).map((p, i) => (
            <i key={p} title={p!} className={"avatar tone-" + i}>
              {p![0]}
            </i>
          ))}
        </span>
        <ChevronDown />
      </button>
      <div className="fold" inert={!expanded}>
        <div>
          <Rows assign={assign} r={r} update={update} />
          <div className="bar quickFoot">
            <small aria-live="polite">
              Выполнено {r.done.length} из {r.brief.tasks.length}
            </small>
            <button
              onClick={() => {
                set(false);
                go();
              }}
            >
              Все задачи <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TaskHub({
  items,
  ready,
  hasDraft,
  assign,
  page,
  go,
  update,
  load,
  remove,
  pin,
}: {
  pin: (id: number) => void;
  items: Report[];
  ready: boolean;
  hasDraft: boolean;
  assign: Assign;
  page: NonNullable<Page>;
  go: (p: Page) => void;
  update: Update;
  load: (r: Report) => void;
  remove: (r: Report) => void;
}) {
  const [filter, set] = useState(0);
  const [source, show] = useState<Report | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const tasks = page === "Задачи";
  const [query, search] = useState("");
  const [oldest, sort] = useState(false);
  const [scope, restrict] = useState("Все");
  const [expanded, expand] = useState<number | null>(null);
  const [list, toggle] = useState(false);
  const count = items.filter((r) => r.pinned).length;
  const found = items.filter((r) => {
    const active = r.done.length < r.brief.tasks.length;
    return (
      (scope === "Все" ||
        (scope === "Активные"
          ? active
          : scope === "Готово"
            ? !!r.done.length && !active
            : !!r.pinned)) &&
      [titleOf(r), r.brief.summary, r.text, ...r.brief.tasks.flatMap((t) => [t.title, t.owner])]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  });
  if (oldest) found.reverse();
  const groups = items.filter(
    (r) =>
      !tasks ||
      (filter === 2 ? r.done.length : r.brief.tasks.length > (filter === 1 ? r.done.length : 0)),
  );
  function pinButton(r: Report) {
    if (!r.brief.tasks.length) return null;
    const hint = r.pinned
      ? "Открепить"
      : count === 2
        ? "Сначала открепите один из двух списков"
        : "Закрепить в баннере";
    return (
      <button
        className="pinBtn"
        aria-pressed={!!r.pinned}
        title={hint}
        aria-label={hint + " · " + titleOf(r)}
        disabled={!r.pinned && count === 2}
        onClick={() => pin(r.id)}
      >
        <Pin />
      </button>
    );
  }
  function details(r: Report) {
    return (
      <div className="details">
        <button
          className="summaryLink"
          onClick={() => {
            show(r);
            dialog.current?.showModal();
          }}
        >
          {r.brief.summary}
          <span>
            <FileText />
            Текст встречи
          </span>
        </button>
        {r.brief.omitted && (
          <p className="muted">Список неполный. Пропущено задач: {r.brief.omitted}</p>
        )}
        <Rows assign={assign} r={r} update={update} filter={tasks ? filter : 0} />
        {!tasks && (
          <div className="bar">
            <button className="openReport" onClick={() => load(r)}>
              Открыть итоги <ArrowRight />
            </button>
            <button
              className="icon remove"
              aria-label={"Удалить " + titleOf(r)}
              onClick={() => remove(r)}
            >
              <Trash2 />
            </button>
          </div>
        )}
      </div>
    );
  }
  function card(r: Report) {
    const people = [...new Set(r.brief.tasks.flatMap((t) => (t.owner ? [t.owner] : [])))];
    const open = expanded === r.id;
    return (
      <section className="meetingCard" key={r.id}>
        <button
          className="cardFace"
          aria-expanded={open}
          onClick={() => expand(open ? null : r.id)}
        >
          <strong>{titleOf(r)}</strong>
          <span className="facts">
            <span>
              <CalendarDays />
              {new Date(r.id).toLocaleString("ru", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
            {!!people.length && (
              <span>
                <Users />
                {people.length}
              </span>
            )}
            {!!r.brief.tasks.length && (
              <span>
                <i
                  style={{
                    background:
                      "conic-gradient(#31bd99 " +
                      (100 * r.done.length) / r.brief.tasks.length +
                      "%,var(--line) 0)",
                  }}
                />
                {r.done.length}/{r.brief.tasks.length}
              </span>
            )}
          </span>
          <span className="tags">
            <Status r={r} />
            {r.demo && <span className="pill demoTag">Пример</span>}
          </span>
          <span className="owners">
            {people.slice(0, 3).map((name, i) => (
              <span key={name}>
                <i className={"avatar tone-" + i}>{name[0]}</i>
                {name}
              </span>
            ))}
            {people.length > 3 && "+" + (people.length - 3)}
            <ChevronDown />
          </span>
        </button>
        {pinButton(r)}
        <div className="reveal" inert={!open} data-open={open}>
          <div>{details(r)}</div>
        </div>
      </section>
    );
  }
  const columns = list ? [found] : [found.filter((r) => !r.pinned), found.filter((r) => r.pinned)];
  return (
    <main className={"hub" + (tasks ? "" : " board")}>
      {!!items.length && (
        <button className="backHome" onClick={() => go(null)}>
          <ArrowLeft />К встрече
        </button>
      )}
      <div className="hubTabs">
        {(["История", "Задачи"] as const).map((p) => (
          <button key={p} aria-pressed={p === page} onClick={() => go(p)}>
            {p}
          </button>
        ))}
      </div>
      {!ready ? null : !items.length ? (
        <section className="panel emptyHistory">
          <h1>{tasks ? "Задач пока нет" : "Здесь будут итоги встреч"}</h1>
          <p>Вставьте текст встречи или загрузите TXT, чтобы получить резюме и список задач.</p>
          <button className="primary" onClick={() => go(null)}>
            {hasDraft ? "Продолжить встречу" : "Новая встреча"} <ArrowRight />
          </button>
        </section>
      ) : tasks ? (
        <>
          <div className="filters">
            {["Все", "Активные", "Выполненные"].map((p, i) => (
              <button key={p} aria-pressed={filter === i} onClick={() => set(i)}>
                {p}
              </button>
            ))}
          </div>
          {!groups.length && (
            <p>
              {["Задач пока нет", "Все задачи выполнены", "Выполненных задач пока нет"][filter]}
            </p>
          )}
          {groups.map((r) => (
            <section className="groupCard" key={r.id}>
              <div className="groupTop">
                <Ring r={r} />
                <div>
                  <strong>{titleOf(r)}</strong>
                  <small>
                    Выполнено {r.done.length} из {r.brief.tasks.length}
                  </small>
                </div>
                <Status r={r} />
                {pinButton(r)}
              </div>
              {details(r)}
            </section>
          ))}
        </>
      ) : (
        <>
          <div className="boardTools">
            <label className="searchField">
              <Search />
              <input
                type="search"
                aria-label="Поиск по встречам"
                placeholder="Поиск по встречам"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <label>
              <SlidersHorizontal />
              <select aria-label="Фильтр" value={scope} onChange={(e) => restrict(e.target.value)}>
                <option value="Все">Все встречи</option>
                <option>Активные</option>
                <option>Готово</option>
                <option>Закреплены</option>
              </select>
            </label>
            <button onClick={() => sort(!oldest)}>
              <ArrowUpDown />
              {oldest ? "Сначала старые" : "Сначала новые"}
            </button>
            <div className="viewOptions">
              <button aria-label="Доска" aria-pressed={!list} onClick={() => toggle(false)}>
                <Columns2 />
              </button>
              <button aria-label="Список" aria-pressed={list} onClick={() => toggle(true)}>
                <List />
              </button>
            </div>
          </div>
          {!found.length ? (
            <p>Нет подходящих встреч</p>
          ) : (
            <div className="lanes" data-list={list}>
              {columns.map((col, i) => (
                <div key={i}>
                  <div className="laneTitle">
                    <span>
                      {i ? <Pin /> : <Columns2 />}
                      {list ? "Встречи" : i ? "Закреплены" : "В истории"}
                    </span>
                    <small>{i ? count + " / 2" : col.length}</small>
                  </div>
                  {col.map(card)}
                  {!col.length && (
                    <div className="laneEmpty">
                      {i && !count ? (
                        <>
                          <Pin />
                          Нажмите на булавку в карточке, чтобы закрепить до двух списков в шапке.
                        </>
                      ) : !i && count === items.length ? (
                        "Все встречи закреплены"
                      ) : (
                        "Нет встреч по фильтру"
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {count === 2 && <small>Чтобы закрепить другой список, открепите один из двух.</small>}
        </>
      )}
      <footer>История и задачи хранятся до закрытия вкладки.</footer>
      <dialog ref={dialog} className="sourceModal" aria-label="Текст встречи">
        <div className="bar">
          <h2>{source && titleOf(source)}</h2>
          <button className="icon" aria-label="Закрыть" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <p>{source?.text}</p>
      </dialog>
    </main>
  );
}
