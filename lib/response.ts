import type { Brief } from "./meeting.ts";

type Outcome = { brief: Brief } | { error: string };
const incomplete = "Не удалось прочитать итоги. Повторите запрос.";
const optionalText = (value: unknown) => value === null || typeof value === "string";

export async function readSummary(response: Response): Promise<Outcome> {
  // Reverse proxies may return an HTML error page instead of API JSON.
  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  if (!response.ok) {
    if (typeof data?.error === "string" && data.error.trim()) return { error: data.error };
    const messages: Record<number, string> = {
      413: "Расшифровка слишком длинная. Сократите текст.",
      429: "Слишком много запросов. Повторите через минуту.",
      504: "Сервер не успел ответить. Повторите запрос.",
    };
    return { error: messages[response.status] || "Сервис временно недоступен. Попробуйте позже." };
  }
  if (
    typeof data?.summary !== "string" ||
    !data.summary.trim() ||
    !Array.isArray(data.tasks) ||
    (data.omitted !== undefined && (!Number.isInteger(data.omitted) || data.omitted < 1)) ||
    !data.tasks.every(
      (task: Brief["tasks"][number]) =>
        typeof task?.title === "string" &&
        task.title.trim() &&
        typeof task.quote === "string" &&
        task.quote.trim() &&
        (task.spans === undefined ||
          (Array.isArray(task.spans) &&
            task.spans.length > 0 &&
            task.spans.every(
              (span) =>
                Number.isInteger(span?.start) &&
                Number.isInteger(span?.end) &&
                span.start >= 0 &&
                span.end > span.start,
            ))) &&
        optionalText(task.owner) &&
        optionalText(task.deadline),
    )
  ) {
    return { error: incomplete };
  }
  return { brief: data };
}
