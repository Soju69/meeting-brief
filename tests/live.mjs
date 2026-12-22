// Explicit opt-in only. Uses two real model requests with synthetic text.
import assert from "node:assert/strict";
import { summarize } from "../lib/summarize.ts";

import { config } from "../lib/provider.ts";

const options = config(process.env);
if (!options.key) throw new Error("Укажите ключ выбранного провайдера в .env");

async function analyze(text) {
  const request = new Request("https://example.test/api/summary", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const result = await summarize(request, options);
  const body = await result.json();
  assert.equal(result.status, 200, body.error);
  console.log(body);
  return body;
}

const release = await analyze(
  "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.",
);
assert.equal(release.tasks.length, 2);
assert.deepEqual(release.tasks.map((task) => task.owner).sort(), ["Аня", "Борис"]);
assert.ok(release.tasks.every((task) => task.deadline === null));
const news = await analyze(
  "Обменялись новостями о прошедшей конференции. Доклады понравились. Поручений и планов нет.",
);
assert.deepEqual(news.tasks, []);
