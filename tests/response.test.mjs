import test from "node:test";
import assert from "node:assert/strict";
import { readSummary } from "../lib/response.ts";
import { summarize } from "../lib/summarize.ts";

test("HTML от прокси не попадает в интерфейс", async () => {
  for (const [status, hint] of [
    [504, /не успел/],
    [429, /запросов/],
    [413, /длинная/],
    [502, /недоступен/],
  ]) {
    const result = await readSummary(new Response("<html>private</html>", { status }));
    assert.match(result.error, hint);
    assert.doesNotMatch(result.error, /private/);
  }
});

test("Повреждённые результаты не попадают в историю", async () => {
  for (const data of [null, {}, { summary: " ", tasks: [] }, { summary: "Итог", tasks: [null] }]) {
    assert.ok((await readSummary(Response.json(data))).error);
  }
  const brief = { summary: "Обсудили запуск.", tasks: [] };
  assert.deepEqual(await readSummary(Response.json(brief)), { brief });
});

test("Ошибку сервера можно показать без подмены общим сообщением", async () => {
  const error = "Лимит запросов исчерпан.";
  assert.deepEqual(await readSummary(Response.json({ error }, { status: 429 })), { error });
});

test("Отмена передаётся провайдеру без повторной отправки", async () => {
  const controller = new AbortController();
  const request = new Request("https://example.test/api/summary", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "Анна подготовит отчёт." }),
    signal: controller.signal,
  });
  let calls = 0;
  const response = await summarize(request, {
    key: "test",
    send: async (_, { signal }) => {
      calls++;
      controller.abort();
      signal.throwIfAborted();
    },
  });
  assert.equal(calls, 1);
  assert.equal(response.status, 504);
});
