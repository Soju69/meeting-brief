import { useEffect, useRef, useState } from "react";
import { UserPlus, X } from "lucide-react";
import { participants, type Task } from "@/lib/meeting";
import type { Report } from "./Workspace";

export type Assign = (id: number, index: number) => void;

export function OwnerButton({ task, tone, onClick }: {
  task: Task;
  tone: number;
  onClick: () => void;
}) {
  const { owner, title, originalOwner } = task;
  const label = owner || "Не назначен";
  const changed = originalOwner !== undefined;
  return (
    <button
      type="button"
      className={"assignee" + (owner ? "" : " vacant")}
      aria-haspopup="dialog"
      aria-label={label + ". Изменить исполнителя задачи «" + title + "»"}
      title={label + (changed ? " · Изменено вручную" : "") + " · Изменить исполнителя"}
      onClick={onClick}
    >
      {owner ? (
        <i aria-hidden="true" className={"avatar tone-" + (tone % 4)}>
          {owner.split(/\s+/).slice(0, 2).map(s => Array.from(s)[0]).join("").toUpperCase()}
        </i>
      ) : <UserPlus aria-hidden="true" />}
      <span>{label}</span>
    </button>
  );
}

export function OwnerDialog({ report, index, close, save }: {
  report: Report;
  index: number;
  close: () => void;
  save: (owner: string | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const task = report.brief.tasks[index];
  const [name, setName] = useState(task.owner ?? "");
  const [people] = useState(() => participants(report.text, report.brief));
  const value = name.trim().replace(/\s+/gu, " ");
  useEffect(() => { dialog.current?.showModal(); }, []);
  function apply(owner: string | null) {
    dialog.current?.close();
    save(owner);
  }
  return (
    <dialog ref={dialog} className="ownerDialog" onClose={close} aria-labelledby="owner-title">
      <div className="bar">
        <h2 id="owner-title">Исполнитель</h2>
        <button className="icon" aria-label="Закрыть" onClick={() => dialog.current?.close()}><X /></button>
      </div>
      <p>{task.title}</p>
      <form onSubmit={e => {
        e.preventDefault();
        if (value) apply(value);
      }}>
        <label className="key-label">
          Имя
          <input autoComplete="off" maxLength={150} value={name}
            placeholder="Введите имя или выберите из списка"
            onChange={e => setName(e.target.value)} />
        </label>
        {!!people.length && (
          <div className="ownerChoices" role="group" aria-label="Участники встречи">
            {people.map(person => (
              <button type="button" key={person} aria-pressed={person === value}
                onClick={() => setName(person)}>{person}</button>
            ))}
          </div>
        )}
        {task.originalOwner !== undefined && (
          <p>По итогам встречи — {task.originalOwner || "без исполнителя"}. Назначение изменено вручную.</p>
        )}
        <div className="actions">
          {task.owner && <button type="button" onClick={() => apply(null)}>Снять назначение</button>}
          <button type="submit" className="primary" disabled={!value || value === task.owner}>
            {task.owner ? "Сохранить" : "Назначить"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
