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
const imageInput = document.querySelector("#question-image");
const imagePreview = document.querySelector("#image-preview");
const previewImage = document.querySelector("#preview-image");
const quizImage = document.querySelector("#quiz-image");
const quizProgress = document.querySelector("#quiz-progress");
const recommendButton = document.querySelector("#recommend-question");
const recommendCount = document.querySelector("#recommend-count");
const recommendMessage = document.querySelector("#recommend-message");
let currentProblem = null;
let currentSequenceIndex = 0;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_RECOMMENDATIONS = 4;
const RECOMMENDATION_TOKEN_KEY = "review-question-recommendation-token";
const RECOMMENDED_PROBLEMS_KEY = "review-question-recommended-problems";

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

function clearSelectedImage() {
  imageInput.value = "";
  if (previewImage.src.startsWith("blob:")) URL.revokeObjectURL(previewImage.src);
  previewImage.removeAttribute("src");
  imagePreview.hidden = true;
}

imageInput.addEventListener("change", () => {
  submitMessage.hidden = true;
  const file = imageInput.files[0];
  if (!file) {
    clearSelectedImage();
    return;
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    showMessage(submitMessage, "PNG, JPG, WebP 이미지만 첨부할 수 있습니다.");
    clearSelectedImage();
    return;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    showMessage(submitMessage, "이미지는 3MB 이하만 첨부할 수 있습니다.");
    clearSelectedImage();
    return;
  }
  if (previewImage.src.startsWith("blob:")) URL.revokeObjectURL(previewImage.src);
  previewImage.src = URL.createObjectURL(file);
  imagePreview.hidden = false;
});

document.querySelector("#remove-image").addEventListener("click", clearSelectedImage);

function readImageAsBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve("");
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result).split(",")[1] || ""));
    reader.addEventListener("error", () => reject(new Error("이미지 파일을 읽지 못했습니다.")));
    reader.readAsDataURL(file);
  });
}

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
    const imageFile = imageInput.files[0];
    payload.image_type = imageFile ? imageFile.type : "";
    payload.image_base64 = await readImageAsBase64(imageFile);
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
  clearSelectedImage();
  questionForm.hidden = false;
  submitSuccess.hidden = true;
  questionForm.elements.student_number.focus();
});

function getRecommendationToken() {
  let token = localStorage.getItem(RECOMMENDATION_TOKEN_KEY);
  if (!token) {
    token = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(RECOMMENDATION_TOKEN_KEY, token);
  }
  return token;
}

function getRecommendedProblems() {
  try {
    return new Set(JSON.parse(localStorage.getItem(RECOMMENDED_PROBLEMS_KEY) || "[]"));
  } catch {
    return new Set();
  }
}

function updateRecommendationUi() {
  const recommended = getRecommendedProblems();
  const alreadyRecommended = currentProblem && recommended.has(currentProblem.id);
  const limitReached = recommended.size >= MAX_RECOMMENDATIONS;
  recommendButton.disabled = Boolean(alreadyRecommended || limitReached);
  recommendButton.textContent = alreadyRecommended ? "추천했어요" : limitReached ? "추천 4개 완료" : "좋은 문제 추천";
  recommendCount.textContent = `이 문제 추천 ${Number(currentProblem?.recommendation_count || 0)}개 · 내 추천 ${recommended.size}/${MAX_RECOMMENDATIONS}`;
  recommendMessage.hidden = true;
}

async function loadSequentialQuestion(index = 0) {
  quizEmpty.querySelector("p").textContent = "문제를 불러오는 중입니다…";
  document.querySelector("#load-question").disabled = true;
  answerMessage.hidden = true;
  try {
    const response = await fetch(`${ENDPOINT}?mode=sequence&index=${encodeURIComponent(index)}&time=${Date.now()}`, { cache: "no-store" });
    const result = await response.json();
    if (!result.success) throw new Error(result.message || "문제를 불러오지 못했습니다.");
    currentProblem = result.problem;
    currentSequenceIndex = Number(currentProblem.sequence_index || 0);
    quizQuestion.textContent = currentProblem.question;
    quizProgress.textContent = `${currentSequenceIndex + 1} / ${currentProblem.total}`;
    if (currentProblem.image_url) {
      quizImage.src = currentProblem.image_url;
      quizImage.hidden = false;
    } else {
      quizImage.removeAttribute("src");
      quizImage.hidden = true;
    }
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
    updateRecommendationUi();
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

document.querySelector("#load-question").addEventListener("click", () => loadSequentialQuestion(0));
document.querySelector("#next-question").addEventListener("click", () => loadSequentialQuestion(currentSequenceIndex + 1));

recommendButton.addEventListener("click", async () => {
  if (!currentProblem || recommendButton.disabled) return;
  recommendButton.disabled = true;
  recommendButton.textContent = "추천 중…";
  recommendMessage.hidden = true;
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "recommend",
        problem_id: currentProblem.id,
        recommendation_token: getRecommendationToken(),
      }),
    });
    const result = await response.json();
    if (!result.success) throw new Error(result.message || "추천하지 못했습니다.");
    currentProblem.recommendation_count = Number(result.recommendation_count || 0);
    const recommended = getRecommendedProblems();
    recommended.add(currentProblem.id);
    localStorage.setItem(RECOMMENDED_PROBLEMS_KEY, JSON.stringify([...recommended]));
    updateRecommendationUi();
    showMessage(recommendMessage, result.already_recommended ? "이미 추천한 문제입니다." : "이 문제를 추천했습니다!", "success");
  } catch (error) {
    recommendButton.disabled = false;
    recommendButton.textContent = "좋은 문제 추천";
    showMessage(recommendMessage, error.message || "추천하지 못했습니다.");
  }
});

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
