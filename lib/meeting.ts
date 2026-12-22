export const LIMIT = 30_000;

export type Task = {
  title: string;
  owner: string | null;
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
    ({ title, owner, deadline }, index) =>
      (done.includes(index) ? "✓ " : "• ") + [owner, title, deadline].filter(Boolean).join(" — "),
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
