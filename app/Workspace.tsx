"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Wave, Overview } from "./Overview";
import {
  FileText,
  AudioLines,
  History,
  Trash2,
  Moon,
  Sun,
  ListChecks,
  Plus,
  Pencil,
  Upload,
  LoaderCircle,
  ArrowRight,
} from "lucide-react";
import Transcript from "./Transcript";
import { OwnerDialog, type Assign } from "./Owner";
import { assignOwner, LIMIT, validateInput, type Brief } from "@/lib/meeting";
import { locate } from "@/lib/source";
import { examples } from "./example";

import Processing from "./Processing";
import { readSummary } from "@/lib/response";
import Result from "./Result";
import KeyDialog from "./KeyDialog";
import type { publicConfig } from "@/lib/provider";

type Settings = ReturnType<typeof publicConfig>;
import { TaskHub, QuickTasks, type Page } from "./TaskHub";
export type Report = {
  text: string;
  brief: Brief;
  id: number;
  done: number[];
  demo: boolean;
  pinned?: number;
};
async function getSettings(signal?: AbortSignal): Promise<Settings> {
  const res = await fetch("/api/summary", {
    cache: "no-store",
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
      : AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error("Missing configuration");
  const config = (await res.json()) as Settings;
  if (!["groq", "openai"].includes(config.provider) || typeof config.needsKey !== "boolean")
    throw new Error("Invalid configuration");
  return config;
}

export default function Workspace({ offline = false }: { offline?: boolean }) {
  const [text, setText] = useState("");
  const [dark, setDark] = useState(true);
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState("");
  const [failure, setFailure] = useState("");
  const [history, save] = useState<Report[]>([]);
  const [current, open] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [warning, warn] = useState("");
  const [editing, edit] = useState(true);
  const [active, setActive] = useState<number | null>(null);
  const report = history.find((r) => r.id === current);
  const [page, setPage] = useState<Page>("История");
  function go(p: Page) {
    setPage(p);
    window.scrollTo(0, 0);
  }
  function update(id: number, done: number[]) {
    save((prev) => prev.map((r) => (r.id === id ? { ...r, done } : r)));
  }
  const quick = report?.brief.tasks.length && !editing && report.text === text ? report : null;
  const pinned = history.filter((r) => r.pinned).sort((a, b) => a.pinned! - b.pinned!);
  const banners = pinned.length ? pinned : !page && quick ? [quick] : [];
  const [assignment, setAssignment] = useState<{ id: number; index: number } | null>(null);
  const assign: Assign = (id, index) => setAssignment({ id, index });
  const selected = assignment && history.find(item => item.id === assignment.id);
  function pin(id: number) {
    save((prev) =>
      prev.map((r) =>
        r.id !== id
          ? r
          : r.pinned
            ? { ...r, pinned: undefined }
            : prev.filter((x) => x.pinned).length < 2 && r.brief.tasks.length
              ? { ...r, pinned: Date.now() }
              : r,
      ),
    );
  }
  const store = offline ? "itog-examples-v1" : "itog-meetings-v1";

  const [settings, setSettings] = useState<Settings | null>(null);
  const [hasKey, setHasKey] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const results = useRef<HTMLElement>(null);
  const editor = useRef<HTMLElement>(null);

  const clear = useRef<HTMLDialogElement>(null);
  const keyDialog = useRef<HTMLDialogElement>(null);
  const groqKey = useRef("");
  const inFlight = useRef<AbortController | null>(null);
  const stale = Boolean(report && report.text !== text);
  const quote = active === null ? "" : report?.brief.tasks[active]?.quote;
  const highlight = useMemo(
    () => (quote && !stale ? locate(text, quote) : null),
    [quote, stale, text],
  );
  const provider = settings?.provider === "groq" ? "Groq" : settings ? "OpenAI" : "";
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(store);
      if (raw) {
        const { items, id } = JSON.parse(raw) as { items: Report[]; id: number | null };
        const item = items.find((r) => r.id === id);
        save(items);
        if (item) {
          open(item.id);
          setText(item.text);
          edit(false);
        }
      }
    } catch {
      warn("История доступна только до перезагрузки страницы.");
    }
    setReady(true);
  }, [store]);

  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(store, JSON.stringify({ items: history, id: current }));
      warn("");
    } catch {
      warn("Не удалось сохранить изменения в этой вкладке. Скачайте итоги до перезагрузки.");
    }
  }, [history, current, ready, store]);

  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const resize = () => {
      el.style.height = "auto";
      el.style.height = el.scrollHeight + "px";
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [editing, text, current, page]);

  useEffect(() => {
    try {
      setDark(localStorage.getItem("itog-theme") !== "light");
    } catch {
      /* Private browsing. */
    }
    if (!offline)
      getSettings()
        .then(setSettings)
        .catch(() => {
          /* Retry on submit. */
        });
    const forget = () => {
      groqKey.current = "";
      setHasKey(false);
      inFlight.current?.abort();
    };
    window.addEventListener("pagehide", forget);
    return () => window.removeEventListener("pagehide", forget);
  }, [offline]);

  function change(value: string) {
    setText(value);
    setActive(null);
    setFailure("");
    setInvalid("");
  }

  function load(item?: Report) {
    go(null);
    change(item?.text ?? "");
    open(item?.id ?? null);
    edit(!item);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      if (!item) input.current?.focus({ preventScroll: true });
    });
  }

  function showResult(source: string, brief: Brief, demo = false) {
    const item = { text: source, brief, id: Date.now(), done: [], demo };
    save((prev) => [item, ...prev]);
    change(source);
    open(item.id);
    edit(false);
    requestAnimationFrame(() => {
      const summary = results.current?.firstElementChild;
      if (
        summary &&
        summary.getBoundingClientRect().bottom > window.innerHeight &&
        summary.getBoundingClientRect().top > window.innerHeight / 2
      )
        results.current?.scrollIntoView({ block: "start" });
    });
  }

  async function importText(read: () => Promise<string>, fallback: string) {
    try {
      const value = await read();
      if (!value.trim()) return setInvalid("Здесь нет текста. Попробуйте другой источник.");
      setText((current) => (current.trim() ? current : value));
      setInvalid("");
      setFailure("");
    } catch {
      setInvalid(fallback);
    }
    input.current?.focus();
  }

  async function run() {
    if (inFlight.current) return;
    if (visible) {
      edit(false);
      results.current?.scrollIntoView({ block: "start" });
      return;
    }
    const hint = validateInput(text);
    if (hint) {
      setInvalid(hint);
      input.current?.focus();
      return;
    }
    setInvalid("");
    setFailure("");
    const example = examples.find((ex) => ex.text === text.trim());
    if (offline && example) {
      const existing = history.find((item) => item.text === example.text);
      if (existing) load(existing);
      else showResult(example.text, example.brief, true);
      return;
    }
    if (offline) {
      setFailure(
        "В демо доступны два примера. Для анализа своего текста запустите серверную версию из репозитория.",
      );
      return;
    }
    const controller = new AbortController();
    inFlight.current = controller;
    setBusy(true);
    try {
      const current = settings ?? (await getSettings(controller.signal));
      if (controller.signal.aborted) return;
      setSettings(current);
      if (current.needsKey && !groqKey.current) {
        keyDialog.current?.showModal();
        return;
      }
      const response = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "error",
        cache: "no-store",
        body: JSON.stringify(current.needsKey ? { text, groqKey: groqKey.current } : { text }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(55_000)]),
      });
      const outcome = await readSummary(response);
      if (controller.signal.aborted) return;
      if ("error" in outcome) {
        setFailure(outcome.error);
        if (response.status === 409) setSettings(null);
        if (current.needsKey && response.status === 401) {
          groqKey.current = "";
          setHasKey(false);
        }
      } else {
        showResult(text, outcome.brief);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setFailure(
          error instanceof Error && error.name === "TimeoutError"
            ? "Время ожидания истекло. Попробуйте ещё раз или сократите текст."
            : "Не удалось связаться с сервером. Проверьте соединение и повторите запрос.",
        );
      }
    } finally {
      inFlight.current = null;
      setBusy(false);
    }
  }

  function select(index: number | null, fromText = false) {
    setActive(index);
    if (index === null) return;
    edit(false);
    requestAnimationFrame(() => {
      const target = fromText
        ? document.getElementById("task-" + index)
        : editor.current?.querySelector<HTMLElement>('[data-ids~="' + index + '"]');
      if (!target) return;
      target.focus({ preventScroll: true });
      const rect = target.getBoundingClientRect();
      const bounds = target.parentElement?.getBoundingClientRect();
      if (
        rect.top < 16 ||
        rect.bottom > window.innerHeight - 16 ||
        (!fromText && bounds && (rect.top < bounds.top || rect.bottom > bounds.bottom))
      )
        target.scrollIntoView({ block: "center" });
    });
  }

  const visible = report && !stale && !(report.demo && editing && !offline);
  const reading = visible && !editing;
  const exampleIndex = examples.findIndex((ex) => ex.text === text.trim());
  return (
    <div
      className={(dark ? "app dark" : "app") + (visible ? " ready" : "")}
      onClickCapture={(event) => {
        // Chromium can turn on :focus-visible for a mouse click when Shift alone is pressed.
        const button = (event.target as Element).closest("button");
        if (event.detail > 0 && button && button === document.activeElement)
          button.dataset.pointerFocus = "true";
      }}
      onBlurCapture={(event) => {
        delete event.target.dataset.pointerFocus;
      }}
      onKeyDownCapture={(event) => {
        if (!["Shift", "Control", "Alt", "Meta"].includes(event.key))
          delete (event.target as HTMLElement).dataset.pointerFocus;
      }}
    >
      <meta name="theme-color" content={dark ? "#000000" : "#ffffff"} />
      <header>
        <div className="brand">
          <AudioLines aria-hidden="true" />
          Итог
        </div>
        {!!banners.length && (
          <div className="banners" inert={busy} data-pair={banners.length === 2}>
            {banners.map((r) => (
              <QuickTasks assign={assign} key={r.id} r={r} update={update} go={() => go("Задачи")} />
            ))}
          </div>
        )}
        <button
          className="icon theme"
          aria-label={dark ? "Светлая тема" : "Тёмная тема"}
          onClick={() => {
            setDark(!dark);
            try {
              localStorage.setItem("itog-theme", dark ? "light" : "dark");
            } catch {}
          }}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
      </header>
      {page ? (
        <TaskHub
          assign={assign}
          pin={pin}
          items={history}
          ready={ready}
          hasDraft={!!text.trim()}
          page={page}
          go={go}
          update={update}
          load={(r) => {
            if (
              text.trim() &&
              !visible &&
              !window.confirm("Заменить несохранённый текст выбранной встречей?")
            )
              return;
            load(r);
          }}
          remove={(r) => {
            if (!window.confirm("Удалить текст, итоги и отметки этой встречи из истории?")) return;
            save((prev) => prev.filter((item) => item.id !== r.id));
            if (r.id === current) {
              open(null);
              edit(true);
              setActive(null);
              if (!stale) change("");
            }
          }}
        />
      ) : (
        <main>
          <div className="bar title">
            <div className="headingCopy">
              <h1>Итоги встречи</h1>
              <p>
                {visible
                  ? "Нажмите на цитату, чтобы найти задачу в списке."
                  : "Из разговора — в краткое резюме и список задач с исполнителями."}
              </p>
            </div>
            {!history.length && <Wave />}
            <div className="tools">
              {history.length > 0 && (
                <button disabled={busy} onClick={() => go("Задачи")} aria-label="Задачи">
                  <ListChecks />
                  <span>Задачи</span>
                </button>
              )}
              {history.length > 0 && (
                <button disabled={busy} onClick={() => go("История")} aria-label="История встреч">
                  <History />
                  <span>История</span>
                </button>
              )}
              {report && (
                <button
                  disabled={busy}
                  onClick={() => (stale ? clear.current?.showModal() : load())}
                  aria-label="Новая встреча"
                >
                  <Plus />
                  <span>Новая встреча</span>
                </button>
              )}
            </div>
          </div>
          <div className="workspace">
            <div className="inputColumn">
              <section ref={editor} className="panel editor" aria-label="Текст встречи">
                <div className="bar editorTitle">
                  <h2>
                    <FileText />
                    Текст встречи
                  </h2>
                  {text.trim() && (
                    <small>
                      {exampleIndex >= 0 ? "Пример" : text.length.toLocaleString("ru") + " симв."}
                    </small>
                  )}
                </div>
                {reading ? (
                  <Transcript
                    text={text}
                    tasks={report.brief.tasks}
                    active={active}
                    choose={(i) => select(i, true)}
                  />
                ) : (
                  <textarea
                    rows={2}
                    ref={input}
                    value={text}
                    readOnly={busy}
                    aria-describedby="input-error"
                    aria-label="Текст встречи"
                    placeholder="Вставьте расшифровку или загрузите файл .txt"
                    onChange={(e) => change(e.target.value)}
                    aria-invalid={!!invalid || text.length > LIMIT}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        run();
                      }
                    }}
                  />
                )}
                {!report && !text && (
                  <div className="examples">
                    <span>Попробуйте на примере</span>
                    {examples.map((ex) => (
                      <button
                        key={ex.title}
                        onClick={() => {
                          change(ex.text);
                          requestAnimationFrame(() =>
                            input.current?.focus({ preventScroll: true }),
                          );
                        }}
                      >
                        {ex.title}
                      </button>
                    ))}
                  </div>
                )}
                <div id="input-error" role="alert" className="error">
                  {text.length > LIMIT
                    ? "Уберите ещё " +
                      (text.length - LIMIT).toLocaleString("ru") +
                      " симв. Лимит — 30 000."
                    : invalid || failure}
                  {failure && !offline && (
                    <small>Текст остался в поле. Повторный запрос запускается вручную.</small>
                  )}
                </div>
                <div className="bar controls">
                  <button
                    className="trash"
                    aria-label="Очистить поле"
                    title={visible ? "Очистить поле и оставить встречу в истории" : "Очистить поле"}
                    disabled={busy || (!text && !report)}
                    onClick={() => (visible ? load() : clear.current?.showModal())}
                  >
                    <Trash2 />
                  </button>
                  {reading ? (
                    <button
                      className="subtle"
                      onClick={() => {
                        edit(true);
                        setActive(null);
                        requestAnimationFrame(() => input.current?.focus());
                      }}
                    >
                      <Pencil />
                      Изменить
                    </button>
                  ) : !text ? (
                    <>
                      <input
                        ref={file}
                        type="file"
                        hidden
                        accept=".txt,text/plain"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          if (!/\.txt$/i.test(f.name) || f.size > LIMIT * 4)
                            return setInvalid("Выберите .txt до 30 000 символов.");
                          importText(() => f.text(), "Не удалось прочитать файл.");
                        }}
                      />
                      <button
                        className="subtle"
                        aria-label="Загрузить .txt"
                        onClick={() => file.current?.click()}
                      >
                        <Upload />
                        .txt
                      </button>
                    </>
                  ) : (
                    <small className={text.length > LIMIT ? "error" : ""}>
                      {text.length.toLocaleString("ru")} / 30 000
                    </small>
                  )}
                  {busy && (
                    <button
                      className="subtle"
                      onClick={() => {
                        inFlight.current?.abort();
                        requestAnimationFrame(() => input.current?.focus());
                      }}
                    >
                      Отмена
                    </button>
                  )}
                  <button
                    className="primary"
                    aria-keyshortcuts="Control+Enter Meta+Enter"
                    title={visible ? "Перейти к итогам" : "Подвести итоги (Ctrl или ⌘ + Enter)"}
                    disabled={busy}
                    onClick={run}
                  >
                    {busy ? (
                      <>
                        <LoaderCircle className="spin" />
                        Обработка
                      </>
                    ) : (
                      <>
                        {visible
                          ? "К итогам"
                          : failure && !offline
                            ? "Повторить запрос"
                            : "Подвести итоги"}
                        <ArrowRight />
                      </>
                    )}
                  </button>
                </div>
              </section>
              {stale && (
                <button className="restore" onClick={() => load(report)} disabled={busy}>
                  Вернуть исходный текст и итоги
                </button>
              )}
              {warning && <p className="error">{warning}</p>}
            </div>
            {busy ? (
              <Processing />
            ) : !visible && (failure || (text.trim() && exampleIndex < 0)) ? (
              <aside className="panel overview" aria-label="Итоги встречи">
                <div className="bar previewTitle">
                  <span>Итоги встречи</span>
                </div>
                <div className="sampleSummary">
                  <h2>{failure ? "Итоги не получены" : "Текст готов к обработке"}</h2>
                  <p>
                    {failure
                      ? offline
                        ? "Для проверки выберите один из двух примеров."
                        : "Расшифровка осталась в поле. Можно изменить текст или повторить запрос."
                      : "Нажмите «Подвести итоги». Здесь появятся краткое резюме и задачи со ссылками на реплики."}
                  </p>
                </div>
              </aside>
            ) : (
              !visible && (
                <Overview
                  index={Math.max(0, exampleIndex)}
                  open={
                    !text.trim() && !busy
                      ? () => {
                          const ex = examples[0],
                            saved = history.find((r) => r.text === ex.text);
                          if (saved) load(saved);
                          else showResult(ex.text, ex.brief, true);
                        }
                      : undefined
                  }
                />
              )
            )}
            <article hidden={!visible} ref={results} aria-live="polite">
              {visible && (
                <Result
                  key={report.id}
                  assign={index => assign(report.id, index)}
                  brief={report.brief}
                  done={report.done}
                  setDone={(done) => update(report.id, done)}
                  active={active}
                  select={select}
                  canHighlight={Boolean(highlight)}
                />
              )}
            </article>
          </div>
          <footer>
            {offline
              ? "Офлайн-просмотр на двух примерах. Текст никуда не отправляется."
              : visible && report.demo
                ? "Пример без запроса к модели."
                : "При анализе текст передаётся " + (provider || "модели") + "."}{" "}
            История хранится в этой вкладке.
          </footer>
        </main>
      )}
      {assignment && selected && (
        <OwnerDialog
          report={selected}
          index={assignment.index}
          close={() => setAssignment(null)}
          save={owner => save(items => items.map(item =>
            item.id === assignment.id
              ? { ...item, brief: assignOwner(item.brief, assignment.index, owner) }
              : item
          ))}
        />
      )}
      <dialog ref={clear} aria-label="Очистить поле">
        <h2>Очистить поле?</h2>
        <p>Несохранённый текст будет удалён. Готовые итоги останутся в истории.</p>
        <div className="actions">
          <button onClick={() => clear.current?.close()}>Отмена</button>
          <button
            className="primary"
            onClick={() => {
              clear.current?.close();
              load();
            }}
          >
            Очистить
          </button>
        </div>
      </dialog>
      {!offline && (
        <KeyDialog
          dialog={keyDialog}
          connected={hasKey}
          onChange={(value) => {
            groqKey.current = value;
            setHasKey(!!value);
            setFailure("");
            if (value) void run();
          }}
        />
      )}
    </div>
  );
}
