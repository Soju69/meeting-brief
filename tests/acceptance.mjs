// Run explicitly against the local Docker service. No keys are read by this script.
import assert from "node:assert/strict";

const url = "http://127.0.0.1:3000/api/summary";
const post = (text) => fetch(url, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ text }),
  redirect: "error",
  signal: AbortSignal.timeout(55000),
});

const config = await (await fetch(url, { redirect: "error" })).json();
assert.equal(config.provider, "groq", "Ожидается Groq. Запросы к модели остановлены.");
assert.equal(config.needsKey, false, "На сервере не задан ключ Groq.");
for (const text of ["", "  \n ", "а".repeat(30001)]) {
  const response = await post(text);
  assert.equal(response.status, 400);
  assert.ok((await response.json()).error);
}
console.log("OK · Groq настроен, пустой ввод, пробелы и превышение лимита отклонены");
if (!process.argv.includes("--live")) process.exit(0);

let checks = 0;
let failures = 0;
function check(condition, name) {
  checks++;
  if (!condition) {
    failures++;
    console.error("ПРОВЕРИТЬ ·", name);
    process.exitCode = 1;
  }
}

async function analyze(name, text) {
  const response = await post(text);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(name + " HTTP " + response.status + " " + (data?.error ?? ""));
  const { tasks, summary, omitted } = data;
  assert.ok(Array.isArray(tasks));
  console.log(name, "·", summary);
  for (const task of tasks) console.log("  ", task.owner ?? "—", task.title, task.deadline ?? "—");
  check(summary?.trim() && !omitted, name + " · полное резюме без пропущенных задач");
  check(tasks.every(t => t.title?.trim() && t.spans?.length &&
    t.spans.every(s => Number.isInteger(s.start) && Number.isInteger(s.end) &&
      s.start >= 0 && s.end > s.start && s.end <= text.length) &&
    t.quote === text.slice(t.spans[0].start, t.spans[0].end)), name + " · привязка цитат");
  return tasks;
}

const release = await analyze("Релиз",
  "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.");
check(release.length === 2, "Две задачи");
check(release.some(t => t.owner === "Аня" && /макет/i.test(t.title)), "Макет у Ани");
check(release.some(t => t.owner === "Борис" && /форм/i.test(t.title)), "Форма у Бориса");
check(release.every(t => t.deadline === null), "Дата релиза не стала сроком поручений");

const news = await analyze("Без поручений",
  "Обменялись впечатлениями от конференции. Доклады понравились. Поручений и планов нет.");
check(news.length === 0, "Нет вымышленных поручений");

const plan = await analyze("Планёрка", `Алексей: Коллеги, всем привет. Давайте быстро пройдёмся по текущему статусу проекта. У нас релиз запланирован на 25 декабря, пока дату не переносим.
Марина: Всем привет. По дизайну основные экраны готовы, вчера загрузила их в Figma. Осталось разобраться с мобильной версией личного кабинета.
Алексей: Марина, тогда подготовь адаптив личного кабинета к среде, пожалуйста.
Марина: Хорошо, сделаю.
Игорь: По бэкенду авторизация полностью готова. Вчера протестировали восстановление пароля, всё работает. Есть проблема с повторной отправкой SMS, иногда сообщения приходят дважды.
Алексей: Игорь, сможешь исправить это до пятницы?
Игорь: Да, исправлю. Хотя давайте лучше до четверга, чтобы у тестировщиков осталось больше времени.
Алексей: Договорились, тогда до четверга.
Екатерина: У меня вопрос по оплатам. Мы всё-таки подключаем СБП в этот релиз?
Алексей: Нет, СБП пока откладываем до следующего этапа. Сейчас работаем только с банковскими картами.
Дмитрий: Я могу посмотреть интеграцию с СБП на выходных, если будет время.
Алексей: Пока не нужно, не трать на это время.
Ольга: Я вчера закончила подготовку тестовых сценариев. Сегодня начала проверять регистрацию.
Алексей: Отлично. Ольга, после исправления ошибки с SMS проведи повторное тестирование авторизации и восстановления пароля.
Ольга: Принято.
Марина: Кстати, мы обсуждали обновление логотипа. Может быть, сразу поменяем его перед релизом?
Алексей: Нет, оставляем текущий. Вернёмся к этому в январе.
Екатерина: Тогда я подготовлю инструкцию по возврату платежей и отправлю её в отдел поддержки до 23 декабря.
Алексей: Отлично. Ещё необходимо обновить документацию API и проверить корректность переменных окружения на продакшене.
Игорь: Документацию API я беру на себя.
Дмитрий: А я проверю переменные окружения завтра утром.
Алексей: Дима, ещё хотел попросить тебя перенести базу данных на новый сервер.
Дмитрий: Мы разве не решили оставить текущий сервер?
Алексей: Точно, забыл. Тогда отменяем перенос базы, ничего с ней делать не нужно.
Ольга: У нас до сих пор нет доступа к тестовому кабинету платёжной системы.
Алексей: Хорошо, я сегодня свяжусь с представителем банка и запрошу доступ.
Екатерина: Нужно будет ещё подготовить текст уведомления для пользователей о технических работах.
Алексей: Согласен, это обязательно нужно сделать. Ответственного определим позже.
Марина: А во сколько завтра встречаемся?
Алексей: Завтра ежедневная планёрка в 10:30. Релиз оставляем на 25 декабря. Если критических ошибок не будет, выкатываемся по плану. Всем спасибо!`);
for (const [owner, title, deadline] of [
  ["Марина", /адапт|мобил/i, /сред/i],
  ["Игорь", /sms|смс|сообщен/i, /четвер/i],
  ["Ольга", /авториз|парол/i],
  ["Екатерина", /инструкц|возврат|поддерж/i, /23/],
  ["Игорь", /документ|api/i, null],
  ["Дмитрий", /переменн|окружен/i, /завтра/i],
  ["Алексей", /банк|доступ/i, /сегодня/i],

]) {
  check(plan.some(t => t.owner === owner && title.test(t.title) &&
    (deadline === undefined || (deadline === null ? t.deadline === null : deadline.test(t.deadline)))),
    (owner ?? "Без ответственного") + " · " + title);
}
check(!plan.some(t => /СБП|логотип|перенос баз|перенести баз/i.test(t.title)), "Отменённые и отложенные задачи");
check(!plan.some(t => /25 дек|пятниц/i.test(t.deadline)), "Старые и общие сроки");
const notice = plan.find(t => /уведомлен|оповещ|информир.*пользоват/i.test(t.title));
check(notice && notice.owner === null && notice.deadline === null,
  notice ? "Уведомлению приписан исполнитель или срок" : "Нет задачи об уведомлении пользователей");

const unassigned = await analyze("Без исполнителя",
  "Дарья: Предлагаю обновить прайс-лист.\nРоман: Да, обновление утвердили. Исполнителя выберем на следующей встрече.");
check(unassigned.length === 1 && /прайс|цен/i.test(unassigned[0].title) &&
  unassigned[0].owner === null && unassigned[0].deadline === null,
  "Ожидается обновление прайс-листа без исполнителя и срока");
console.log("Пройдено проверок по ответам модели:", (checks - failures) + "/" + checks);
