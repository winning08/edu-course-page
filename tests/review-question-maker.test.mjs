import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("문제 제작 활동은 5지선다 제출과 익명 무작위 풀기를 제공한다", async () => {
  const [html, js] = await Promise.all([
    readFile(new URL("lessons/review-question-maker/index.html", root), "utf8"),
    readFile(new URL("lessons/review-question-maker/app.js", root), "utf8"),
  ]);
  assert.match(html, /문제 만들기/);
  assert.match(html, /우리 반 문제 풀기/);
  assert.equal((html.match(/name="choice_[1-5]"/g) ?? []).length, 5);
  assert.equal((html.match(/name="correct_answer"/g) ?? []).length, 5);
  assert.match(js, /AKfycbzo65FVTkmFP6gD1ccy23bhLA2ZG1JwZX4mzNSFxHDURZ3zBJFLf79kO0lmpZ5CVoAouw/);
  assert.match(js, /mode=random/);
  assert.match(js, /mode=answer/);
  assert.doesNotMatch(js, /result\.problem\.(student_number|student_name)/);
});

test("문제 제작 활동이 공개 활동 데이터와 첫 화면에 등록되어 있다", async () => {
  const [groupsRaw, lessonsRaw, hub] = await Promise.all([
    readFile(new URL("data/activity-groups.json", root), "utf8"),
    readFile(new URL("data/lessons.json", root), "utf8"),
    readFile(new URL("index.html", root), "utf8"),
  ]);
  const group = JSON.parse(groupsRaw).groups.find(({ id }) => id === "review-question-maker");
  assert.ok(group);
  assert.equal(group.active, true);
  assert.equal(group.children[0].id, "review-question-maker");
  assert.ok(JSON.parse(lessonsRaw).lessons.some(({ id }) => id === "review-question-maker"));
  assert.match(hub, /data-group-card="review-question-maker"/);
});
