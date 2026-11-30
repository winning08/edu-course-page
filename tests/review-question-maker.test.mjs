import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("문제 제작 활동은 5지선다 제출과 익명 순서 풀기를 제공한다", async () => {
  const [html, js] = await Promise.all([
    readFile(new URL("lessons/review-question-maker/index.html", root), "utf8"),
    readFile(new URL("lessons/review-question-maker/app.js", root), "utf8"),
  ]);
  assert.match(html, /문제 만들기/);
  assert.match(html, /우리 반 문제 풀기/);
  assert.equal((html.match(/name="choice_[1-5]"/g) ?? []).length, 5);
  assert.equal((html.match(/name="correct_answer"/g) ?? []).length, 5);
  assert.match(js, /AKfycbzo65FVTkmFP6gD1ccy23bhLA2ZG1JwZX4mzNSFxHDURZ3zBJFLf79kO0lmpZ5CVoAouw/);
  assert.match(js, /mode=sequence/);
  assert.match(js, /mode=answer/);
  assert.doesNotMatch(js, /result\.problem\.(student_number|student_name)/);
});

test("그림·그래프는 선택적으로 첨부하고 공개 문제에서 다시 표시한다", async () => {
  const [html, js, script] = await Promise.all([
    readFile(new URL("lessons/review-question-maker/index.html", root), "utf8"),
    readFile(new URL("lessons/review-question-maker/app.js", root), "utf8"),
    readFile(new URL("lessons/review-question-maker/apps-script-image-example.gs.txt", root), "utf8"),
  ]);
  assert.match(html, /type="file"[^>]+accept="image\/png,image\/jpeg,image\/webp"/);
  assert.match(html, /id="image-preview"/);
  assert.match(html, /id="quiz-image"/);
  assert.match(js, /3 \* 1024 \* 1024/);
  assert.match(js, /payload\.image_base64/);
  assert.match(js, /currentProblem\.image_url/);
  assert.match(script, /IMAGE_FOLDER_ID = "1FNH0UTeRZ-p2KUrvkLIMyhn-G8WIuw3J"/);
  assert.match(script, /DriveApp\.Access\.ANYONE_WITH_LINK/);
  assert.match(script, /image_url: cleanValue\(row\[13\]\)/);
});

test("공개 문제를 제출 순서대로 풀고 마음에 드는 문제를 제한 없이 추천한다", async () => {
  const [html, js, script] = await Promise.all([
    readFile(new URL("lessons/review-question-maker/index.html", root), "utf8"),
    readFile(new URL("lessons/review-question-maker/app.js", root), "utf8"),
    readFile(new URL("lessons/review-question-maker/apps-script-image-example.gs.txt", root), "utf8"),
  ]);
  assert.match(html, /우리 반 문제 차례대로 풀기/);
  assert.match(html, /id="recommend-question"/);
  assert.match(js, /mode=sequence/);
  assert.doesNotMatch(js, /mode=random/);
  assert.doesNotMatch(js, /MAX_RECOMMENDATIONS/);
  assert.match(js, /alreadyRecommended/);
  assert.match(html, /마음에 드는 문제는 자유롭게 추천/);
  assert.match(script, /function getSequentialProblem/);
  assert.doesNotMatch(script, /MAX_RECOMMENDATIONS_PER_STUDENT/);
  assert.match(script, /tokens\.indexOf\(token\) !== -1/);
  assert.match(script, /"추천 수", "추천 기록"/);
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
