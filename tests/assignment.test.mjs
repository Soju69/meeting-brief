import test from "node:test";
import assert from "node:assert/strict";
import { participants, assignOwner, asText } from "../lib/meeting.ts";

const brief = {
  summary: "Обновление согласовано.",
  tasks: [
    { title: "Обновить прайс", owner: null, deadline: null, quote: "Нужно обновить прайс." },
    { title: "Сверить цены", owner: "Иван", deadline: "завтра", quote: "Иван сверит цены завтра." },
  ],
};

test("Участники включают говорящих без задач и не повторяются", () => {
  const text = "Тема: цены\n[09:30] Анна Орлова: Да.\nИван: Беру.\nАнна Орлова: Хорошо.";
  assert.deepEqual(participants(text, brief), ["Иван", "Анна Орлова"]);
});

test("Назначение сохраняет цитату, отметку и исходного исполнителя", () => {
  const updated = assignOwner(brief, 0, " Елена  Орлова ");
  assert.equal(brief.tasks[0].owner, null);
  assert.equal(updated.tasks[0].quote, brief.tasks[0].quote);
  assert.equal(updated.tasks[0].originalOwner, null);
  assert.equal(updated.tasks[1], brief.tasks[1]);
  assert.match(asText(updated, [0]), /✓ Елена Орлова \(вручную\) — Обновить прайс/);
  assert.deepEqual(assignOwner(JSON.parse(JSON.stringify(updated)), 0, null), brief);
});

test("Снятое назначение можно восстановить даже после переназначения", () => {
  const cleared = assignOwner(assignOwner(brief, 1, "Мария"), 1, null);
  assert.equal(cleared.tasks[1].owner, null);
  assert.equal(cleared.tasks[1].originalOwner, "Иван");
  assert.match(asText(cleared), /Не назначен \(вручную\) — Сверить цены — завтра/);
  assert.deepEqual(assignOwner(cleared, 1, "Иван"), brief);
});
