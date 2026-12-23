export const LIMIT = 30_000;

export type Task = {
  title: string;
  owner: string | null;
  originalOwner?: string | null;
  deadline: string | null;
  quote: string;
  spans?: { start: number; end: number }[];
};
export type Brief = { summary: string; tasks: Task[]; omitted?: number };

export function validateInput(text: string): string | null {
  if (!text.trim()) return "Вставьте текст встречи, чтобы подвести итоги.";
  if (text.length > LIMIT) return "Сократите текст до 30 000 символов.";
  return null;
}

export function asText(brief: Brief, done: readonly number[] = []) {
  const lines = brief.tasks.map(
    ({ title, owner, deadline, originalOwner }, index) => {
      const label = owner || "Не назначен";
      const person = originalOwner === undefined ? label : label + " (вручную)";
      return (done.includes(index) ? "✓ " : "• ") + [person, title, deadline].filter(Boolean).join(" — ");
    },
  );
  return [
    "Резюме встречи",
    brief.summary,
    "",
    "Задачи",
    ...(brief.omitted ? [`Без подтверждения в тексте пропущено задач: ${brief.omitted}`] : []),
    ...(lines.length ? lines : ["Задачи не обсуждались."]),
  ].join("\n");
}

// Speaker labels are suggestions only. Never assign a task from a label alone.
export function participants(text: string, brief: Brief) {
  const names = new Map<string, string>();
  function add(name?: string | null) {
    if (!name) return;
    const label = name.trim().replace(/\s+/gu, " ");
    const key = label.toLowerCase();
    if (label && !names.has(key)) names.set(key, label);
  }
  for (const task of brief.tasks) {
    add(task.owner);
    add(task.originalOwner);
  }
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*)?(\p{Lu}[\p{L}’'-]+(?: +\p{Lu}[\p{L}’'-]+){0,2})\s*:/u);
    if (match && !/^(?:Итоги|Задачи|Решение|Срок|Тема|Важно|План|Резюме)$/i.test(match[1])) add(match[1]);
  }
  return [...names.values()];
}

export function assignOwner(brief: Brief, index: number, owner: string | null): Brief {
  const tasks = brief.tasks.map((task, i) => {
    if (index !== i) return task;
    const { originalOwner = task.owner, ...rest } = task;
    const name = owner?.trim().replace(/\s+/gu, " ") || null;
    return name === originalOwner ? { ...rest, owner: name } : { ...rest, owner: name, originalOwner };
  });
  return { ...brief, tasks };
}
