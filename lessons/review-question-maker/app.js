const ENDPOINT = "https://script.google.com/macros/s/AKfycbzo65FVTkmFP6gD1ccy23bhLA2ZG1JwZX4mzNSFxHDURZ3zBJFLf79kO0lmpZ5CVoAouw/exec";

const tabs = [...document.querySelectorAll(".mode-tab")];
const panels = [...document.querySelectorAll(".panel")];
const questionForm = document.querySelector("#question-form");
const submitButton = document.querySelector("#submit-button");
const submitMessage = document.querySelector("#submit-message");
const submitSuccess = document.querySelector("#submit-success");
const quizEmpty = document.querySelector("#quiz-empty");
const quizCard = document.querySelector("#quiz-card");
const quizQuestion = document.querySelector("#quiz-question");
const quizChoices = document.querySelector("#quiz-choices");
const answerForm = document.querySelector("#answer-form");
const answerMessage = document.querySelector("#answer-message");
const answerResult = document.querySelector("#answer-result");
let currentProblem = null;

function showMessage(element, text, kind = "error") {
  element.textContent = text;
  element.dataset.kind = kind;
  element.hidden = false;
}

function selectPanel(panelId) {
  panels.forEach((panel) => { panel.hidden = panel.id !== panelId; });
  tabs.forEach((tab) => {
    const selected = tab.dataset.panel === panelId;
    tab.classList.toggle("is-active", selected);
    tab.setAttribute("aria-selected", String(selected));
  });
}

tabs.forEach((tab) => tab.addEventListener("click", () => selectPanel(tab.dataset.panel)));

questionForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitMessage.hidden = true;
  if (!questionForm.reportValidity()) return;
  const data = new FormData(questionForm);
  const studentNumber = String(data.get("student_number") || "").trim();
  if (!/^\d{5}$/.test(studentNumber)) {
    showMessage(submitMessage, "학번을 5자리 숫자로 입력해 주세요.");
    questionForm.elements.student_number.focus();
    return;
  }
  const payload = {
    student_number: studentNumber,
    student_name: String(data.get("student_name") || "").trim(),
    question: String(data.get("question") || "").trim(),
    choices: [1, 2, 3, 4, 5].map((number) => String(data.get(`choice_${number}`) || "").trim()),
    correct_answer: Number(data.get("correct_answer")),
    explanation: String(data.get("explanation") || "").trim(),
  };
  submitButton.disabled = true;
  submitButton.textContent = "제출 중…";
  try {
    const response = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
    const result = await response.json();
    if (!result.success) throw new Error(result.message || "제출하지 못했습니다.");
    questionForm.hidden = true;
    submitSuccess.hidden = false;
    submitSuccess.focus();
  } catch (error) {
    showMessage(submitMessage, error.message || "인터넷 연결을 확인한 뒤 다시 제출해 주세요.");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "문제 제출하기";
  }
});

document.querySelector("#make-another").addEventListener("click", () => {
  questionForm.reset();
  questionForm.hidden = false;
  submitSuccess.hidden = true;
  questionForm.elements.student_number.focus();
});

async function loadRandomQuestion() {
  quizEmpty.querySelector("p").textContent = "문제를 불러오는 중입니다…";
  document.querySelector("#load-question").disabled = true;
  answerMessage.hidden = true;
  try {
    const response = await fetch(`${ENDPOINT}?mode=random&time=${Date.now()}`, { cache: "no-store" });
    const result = await response.json();
    if (!result.success) throw new Error(result.message || "문제를 불러오지 못했습니다.");
    currentProblem = result.problem;
    quizQuestion.textContent = currentProblem.question;
    quizChoices.querySelectorAll("label").forEach((label) => label.remove());
    currentProblem.choices.forEach((choice, index) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      const number = document.createElement("span");
      const text = document.createElement("span");
      input.type = "radio";
      input.name = "answer";
      input.value = String(index + 1);
      input.required = true;
      number.className = "choice-number";
      number.textContent = String(index + 1);
      text.textContent = choice;
      label.append(input, number, text);
      quizChoices.append(label);
    });
    answerResult.hidden = true;
    document.querySelector("#check-answer").hidden = false;
    quizEmpty.hidden = true;
    quizCard.hidden = false;
    quizCard.focus?.();
  } catch (error) {
    quizEmpty.querySelector("p").textContent = error.message || "문제를 불러오지 못했습니다.";
  } finally {
    document.querySelector("#load-question").disabled = false;
  }
}

document.querySelector("#load-question").addEventListener("click", loadRandomQuestion);
document.querySelector("#next-question").addEventListener("click", loadRandomQuestion);

answerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  answerMessage.hidden = true;
  const selected = new FormData(answerForm).get("answer");
  if (!selected) {
    showMessage(answerMessage, "답을 하나 선택해 주세요.");
    return;
  }
  const button = document.querySelector("#check-answer");
  button.disabled = true;
  button.textContent = "정답 확인 중…";
  try {
    const response = await fetch(`${ENDPOINT}?mode=answer&id=${encodeURIComponent(currentProblem.id)}&time=${Date.now()}`, { cache: "no-store" });
    const result = await response.json();
    if (!result.success) throw new Error(result.message || "정답을 불러오지 못했습니다.");
    const correct = Number(selected) === Number(result.answer.correct_answer);
    document.querySelector("#answer-verdict").textContent = correct ? "정답입니다!" : `정답은 ${result.answer.correct_answer}번입니다.`;
    document.querySelector("#answer-explanation").textContent = result.answer.explanation;
    quizChoices.querySelectorAll("input").forEach((input) => { input.disabled = true; });
    answerResult.hidden = false;
    button.hidden = true;
  } catch (error) {
    showMessage(answerMessage, error.message || "정답을 불러오지 못했습니다.");
  } finally {
    button.disabled = false;
    button.textContent = "정답 확인하기";
  }
});
