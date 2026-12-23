import test from "node:test";
import assert from "node:assert/strict";
import { asText, LIMIT, validateInput } from "../lib/meeting.ts";
import { summarize, parseBrief } from "../lib/summarize.ts";

const transcript =
  "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.";
const brief = {
  summary: "Первую версию выпустят в пятницу.",
  tasks: [
    { title: "Подготовить макет", owner: "Аня", deadline: null, sources: [2] },
    { title: "Проверить форму", owner: "Борис", deadline: null, sources: [2] },
  ],
};

const sentence = "Аня подготовит макет, Борис проверит форму.";
const expected = {
  summary: brief.summary,
  tasks: brief.tasks.map(({ sources, ...t }) => ({
    ...t,
    quote: sentence,
    spans: [{ start: transcript.indexOf(sentence), end: transcript.length }],
  })),
};
function request(text = transcript) {
  return new Request("https://example.test/api/summary", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
}
function completed(value) {
  return Response.json({
    status: "completed",
    output: [
      { type: "reasoning" },
      { type: "message", content: [{ type: "output_text", text: JSON.stringify(value) }] },
    ],
  });
}

test("Пустой ввод, пробелы, размер и неверный тип блокируются до API", async () => {
  let calls = 0;
  for (const text of ["", " \t\n ", "а".repeat(LIMIT + 1), 42, null, "ю".repeat(LIMIT * 4)]) {
    if (typeof text === "string") assert.ok(validateInput(text));
    const res = await summarize(request(text), {
      key: "test",
      send: async () => {
        calls++;
      },
    });
    assert.equal(res.status, 400);
  }
  assert.equal(calls, 0);
  assert.equal(validateInput("я".repeat(LIMIT)), null);
});

test("Контракт Responses API и успешная обработка двух задач", async () => {
  let upstream;
  const response = await summarize(request(), {
    key: "test",
    send: async (url, init) => {
      upstream = { url, body: JSON.parse(init.body), auth: init.headers.Authorization };
      return completed(brief);
    },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), expected);
  assert.equal(upstream.url, "https://api.openai.com/v1/responses");
  assert.equal(upstream.auth, "Bearer test");
  assert.equal(
    upstream.body.input,
    "[1] Договорились выпустить первую версию в пятницу.\n[2] " + sentence,
  );
  assert.equal(upstream.body.text.format.strict, true);
  assert.equal(upstream.body.store, false);
  assert.equal(upstream.body.model, "gpt-5.4");
});

test("Дата выпуска из другой реплики не попадает в срок задачи", () => {
  const wrong = structuredClone(brief);
  wrong.tasks[0].deadline = "в пятницу";
  wrong.tasks[1].owner = "Олег";
  const { tasks } = parseBrief(JSON.stringify(wrong), transcript);
  assert.equal(tasks[0].deadline, null);
  assert.equal(tasks[1].owner, null);
  assert.equal(tasks[1].title, "Проверить форму");
});

test("Явный срок и исполнитель сохраняются даже при переносе строки", () => {
  const value = {
    summary: "Обсудили отчёт.",
    tasks: [
      {
        title: "Сдать отчёт",
        owner: "Маша",
        deadline: "к среде",
        sources: [1, 2],
      },
    ],
  };
  const [task] = parseBrief(JSON.stringify(value), "Маша сдаст\nотчёт к среде.").tasks;
  assert.equal(task.owner, "Маша");
  assert.equal(task.deadline, "к среде");
  assert.equal(task.spans.length, 2);
});

test("Подстрока имени не считается подтверждением", () => {
  const value = structuredClone(brief);
  value.tasks[0].owner = "ня";
  assert.equal(parseBrief(JSON.stringify(value), transcript).tasks[0].owner, null);
});

test("Нет задач — явное сообщение, никаких пустых реквизитов в экспорте", () => {
  const value = { summary: "Обменялись новостями.", tasks: [] };
  assert.match(asText(parseBrief(JSON.stringify(value), "Привет")), /Задачи не обсуждались/);
  assert.doesNotMatch(asText(brief), /null|undefined/);
});

test("Ошибочный формат и поддельная цитата не проходят проверку", async () => {
  for (const data of [
    {},
    { ...brief, summary: "" },
    { ...brief, tasks: [null] },
    { ...brief, tasks: [{ ...brief.tasks[0], quote: "Он всё сделает" }] },
  ]) {
    const res = await summarize(request(), { key: "test", send: async () => completed(data) });
    assert.equal(res.status, 502);
  }
});

test("Отсутствие ключа не подменяется заготовкой", async () => {
  const res = await summarize(request(), {});
  assert.equal(res.status, 503);
  assert.ok((await res.json()).error);
});

test("Ограничение частоты, сетевой сбой, отказ, неполный ответ и невалидный JSON", async () => {
  for (const [status, send] of [
    [429, async () => new Response("private", { status: 429 })],
    [502, async () => new Response("private", { status: 401 })],
    [
      502,
      async () => {
        throw new Error("private");
      },
    ],
    [502, async () => new Response("private")],
    [502, async () => Response.json({ status: "incomplete" })],
    [
      422,
      async () =>
        Response.json({
          status: "completed",
          output: [{ type: "message", content: [{ type: "refusal" }] }],
        }),
    ],
  ]) {
    const res = await summarize(request(), { key: "test", send });
    assert.equal(res.status, status);
    assert.doesNotMatch((await res.json()).error, /private|test/);
  }
});

test("Неверный Content-Type и сломанный JSON", async () => {
  for (const [mime, status] of [
    ["text/plain", 415],
    ["application/json", 400],
  ]) {
    const req = new Request("https://example.test", {
      method: "POST",
      headers: { "Content-Type": mime },
      body: "{",
    });
    assert.equal((await summarize(req, {})).status, status);
  }
});

import { config, publicConfig } from "../lib/provider.ts";

test("Выбор провайдера по ключу, секрет не выдаётся клиенту", () => {
  assert.deepEqual(publicConfig({ OPENAI_API_KEY: "test" }), {
    provider: "openai",
    needsKey: false,
  });
  assert.deepEqual(publicConfig({ LLM_PROVIDER: "groq", GROQ_API_KEY: "test" }), {
    provider: "groq",
    needsKey: false,
  });
  assert.equal(config({ LLM_PROVIDER: "openai" }).provider, "openai");
});

const temporary = "gsk_" + "x".repeat(24);
function withKey(groqKey = temporary) {
  return new Request("https://example.test/api/summary", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: transcript, groqKey }),
  });
}

test("Groq Responses API получает ключ только в заголовке, без store и перенаправлений", async () => {
  let upstream;
  const res = await summarize(withKey(), {
    ...config({ LLM_PROVIDER: "groq" }),
    send: async (url, init) => {
      upstream = { url, init, body: JSON.parse(init.body) };
      return completed(brief);
    },
  });
  assert.equal(upstream.url, "https://api.groq.com/openai/v1/responses");
  assert.equal(upstream.init.headers.Authorization, "Bearer " + temporary);
  assert.equal(upstream.init.redirect, "manual");
  assert.equal(upstream.init.body.includes(temporary), false);
  assert.equal(upstream.body.model, "openai/gpt-oss-120b");
  assert.equal(upstream.body.text.format.strict, true);
  assert.equal("store" in upstream.body, false);
  assert.deepEqual(await res.json(), expected);
});

test("Нельзя подменить серверный ключ или передать ключ Groq в OpenAI", async () => {
  let calls = 0;
  const send = async () => {
    calls++;
  };
  for (const options of [
    config({ LLM_PROVIDER: "groq", GROQ_API_KEY: "test" }),
    config({ LLM_PROVIDER: "openai" }),
  ]) {
    assert.equal((await summarize(withKey(), { ...options, send })).status, 409);
  }
  assert.equal(
    (await summarize(withKey("bad"), { ...config({ LLM_PROVIDER: "groq" }), send })).status,
    400,
  );
  assert.equal(calls, 0);
});

test("При сбое Groq не раскрываются ключи и не включается второй провайдер", async () => {
  for (const status of [401, 403, 413, 429]) {
    const urls = [];
    const res = await summarize(request(), {
      ...config({ LLM_PROVIDER: "groq", GROQ_API_KEY: temporary, OPENAI_API_KEY: "unused" }),
      send: async (url) => {
        urls.push(url);
        return new Response(temporary, { status });
      },
    });
    assert.deepEqual(urls, ["https://api.groq.com/openai/v1/responses"]);
    assert.equal(res.ok, false);
    assert.equal((await res.text()).includes(temporary), false);
  }
});

test("Сервер не перенаправляет ключ и расшифровку при ответе 307", async () => {
  const calls = [];
  const res = await summarize(withKey(), {
    ...config({ LLM_PROVIDER: "groq" }),
    send: async (url, init) => {
      calls.push([url, init.redirect]);
      return new Response(null, {
        status: 307,
        headers: { Location: "https://example.test/unexpected" },
      });
    },
  });
  assert.deepEqual(calls, [["https://api.groq.com/openai/v1/responses", "manual"]]);
  assert.equal(res.status, 502);
  const { error } = await res.json();
  assert.match(error, /другой адрес/);
  assert.ok(!error.includes(temporary));
});

test("Groq: исправление SMS, перенос срока и несколько реплик", async () => {
  const lines = [
    "Игорь: Есть проблема с повторной отправкой SMS.",
    "Алексей: Игорь, сможешь исправить это до пятницы?",
    "Игорь: Да, исправлю. Хотя давайте лучше до четверга.",
    "Алексей: Договорились, тогда до четверга.",
  ];
  const text = lines.join("\n\n");
  const res = await summarize(request(text), {
    provider: "groq",
    key: "test",
    send: async (_, init) => {
      const body = JSON.parse(init.body);
      assert.match(body.input, /\[4\] Алексей/);
      return completed({
        summary: "Исправят отправку SMS.",
        tasks: [
          {
            title: "Исправить дублирование SMS",
            owner: "Игорь",
            deadline: "до четверга",
            sources: [4, 1, 1],
          },
        ],
      });
    },
  });
  assert.equal(res.status, 200);
  const [task] = (await res.json()).tasks;
  assert.equal(task.owner, "Игорь");
  assert.equal(task.deadline, "до четверга");
  assert.deepEqual(
    task.spans.map((s) => text.slice(s.start, s.end)),
    [lines[0], lines[3]],
  );
});

test("Ошибка одной ссылки не скрывает проверенные задачи", () => {
  const data = structuredClone(brief);
  data.tasks[0].sources = [99];
  const result = parseBrief(JSON.stringify(data), transcript);
  assert.equal(result.omitted, 1);
  assert.equal(result.tasks[0].owner, "Борис");
  assert.match(asText(result), /пропущено задач/i);
});

test("Неподтверждённые задачи не превращаются в пустой список", async () => {
  const res = await summarize(request(), {
    key: "test",
    send: async () =>
      completed({
        ...brief,
        tasks: [{ ...brief.tasks[0], sources: [0] }],
      }),
  });
  assert.equal(res.status, 502);
  assert.match((await res.json()).error, /связать поручения/);
});

test("Инициатор и исполнитель разных поручений не смешиваются", () => {
  const lines = [
    "Ольга: Нам необходимо подготовить инструкцию по оформлению возвратов для покупателей.",
    "Алексей: Кто сможет взять?",
    "Алексей: Ответственного определим позже.",
    "Алексей: Отлично. Ещё необходимо проверить корректность отображения сайта в Safari и Firefox.",
    "Ольга: Это я возьму на себя.",
  ];
  const text = lines.join("\n");
  for (const [first, second] of [[[1], [4]], [[1, 2, 3], [4, 5]]]) {
    const data = { summary: "Запуск", tasks: [
      { title: "Подготовить инструкцию по возвратам", owner: "Ольга", deadline: null, sources: first },
      { title: "Проверить сайт в Safari и Firefox", owner: null, deadline: null, sources: second },
    ] };
    const [guide, site] = parseBrief(JSON.stringify(data), text).tasks;
    assert.equal(guide.owner, null);
    assert.equal(site.owner, "Ольга");
    assert.deepEqual(site.spans.map(s => text.slice(s.start, s.end)), lines.slice(3));
  }
});

test("Не переносит неоднозначные, отложенные или условные ответы на задачу", () => {
  const data = { summary: "План", tasks: [
    { title: "Проверить отчёт", owner: null, deadline: null, sources: [1] },
  ] };
  for (const reply of ["", "Анна: Беру, если успею.", "Анна: Не беру.", "Иван: А билеты?\nАнна: Беру."]) {
    assert.equal(parseBrief(JSON.stringify(data), "Яна: Нужно проверить отчёт.\n" + reply).tasks[0].owner, null);
  }
  const text = "Яна: Нужно проверить отчёт.\nАнна: Беру.";
  const multiple = { ...data, tasks: [...data.tasks, { ...data.tasks[0], title: "Сверить цифры" }] };
  assert.deepEqual(parseBrief(JSON.stringify(multiple), text).tasks.map(t => t.owner), [null, null]);
  assert.equal(parseBrief(JSON.stringify(data), text).tasks[0].owner, "Анна");
});

test("Сохраняет прямое назначение и срок, не подменяет исполнителя автором", () => {
  const data = { summary: "План", tasks: [
    { title: "Сверить отчёт", owner: "Анна", deadline: "завтра", sources: [1, 2] },
  ] };
  const text = "Анна: Нам нужно сверить отчёт завтра.\nАнна: Я сделаю.";
  const task = parseBrief(JSON.stringify(data), text).tasks[0];
  assert.equal(task.owner, "Анна");
  assert.equal(task.deadline, "завтра");
});
