"use strict";

const situations = [
  {
    category: "До вылета",
    stop: "Выбор полиса",
    title: "В какой стране действует полис?",
    story: "Вы проведёте 10 дней в Италии и на один день заедете в Швейцарию. Какой полис подойдёт по территории и сроку?",
    choices: [
      "Полис на все 10 дней, в котором указана только Италия.",
      "Полис на все 10 дней, который действует в обеих странах.",
      "Полис для обеих стран, который закончится за день до возвращения."
    ],
    correct: 1,
    explanation: "Сверьте территорию действия полиса с маршрутом и проверьте даты. Включите все страны, где будете находиться, и покройте поездку до дня возвращения."
  },
  {
    category: "До вылета",
    stop: "Спорт и отдых",
    title: "В планах горные лыжи",
    story: "Вы едете на курорт и хотите несколько дней кататься на горных лыжах по подготовленным трассам. Что проверить перед покупкой?",
    choices: [
      "Только размер покрытия медицинских расходов.",
      "Только наличие ответственности перед другими людьми.",
      "Покрывает ли полис горные лыжи и какие ограничения действуют."
    ],
    correct: 2,
    explanation: "Условия для зимних видов спорта зависят от договора. Проверьте, указаны ли горные лыжи в покрытии и есть ли ограничения по трассам или требованиям к экипировке."
  },
  {
    category: "До вылета",
    stop: "Условия договора",
    title: "Что такое франшиза?",
    story: "При сравнении полисов вы заметили условие «безусловная франшиза 50 €». Согласованный счёт за покрываемое лечение — 200 €, лимита хватает. Сколько возместит страховщик по этому условию?",
    choices: ["150 €", "50 €", "200 €"],
    correct: 0,
    explanation: "Безусловная франшиза — сумма, которую вы оплачиваете сами в этом примере. Из 200 € страховая компания вычитает 50 € и возмещает 150 €."
  },
  {
    category: "В поездке",
    stop: "Обращение за помощью",
    title: "Нужно найти врача",
    story: "За границей вам понадобилась консультация врача. Ситуация позволяет сначала сделать звонок. Куда обратиться, чтобы уточнить порядок действий по полису?",
    choices: [
      "К администратору отеля за списком клиник.",
      "В службу помощи по номеру, указанному в полисе.",
      "К туроператору, чтобы он выбрал клинику."
    ],
    correct: 1,
    explanation: "Служба помощи подскажет, куда обратиться и как согласовать расходы. Если помощь нужна срочно, обращайтесь в местную экстренную службу и сообщите страховщику о случившемся, как только это будет безопасно."
  },
  {
    category: "В поездке",
    stop: "Задержка багажа",
    title: "Чемодан не прилетел",
    story: "На ленте выдачи багажа вашего чемодана нет. В полис включена задержка багажа. Что лучше сделать в аэропорту?",
    choices: [
      "Сразу купить всё необходимое и выбросить чеки.",
      "Дождаться следующего дня и сообщить только страховщику.",
      "Сообщить перевозчику, оформить акт о задержке и сохранить документы."
    ],
    correct: 2,
    explanation: "Обратитесь на стойку розыска багажа и сохраните акт, багажную бирку и посадочный талон. Свяжитесь со страховщиком, чтобы уточнить сроки уведомления и перечень расходов, которые можно подтвердить чеками."
  },
  {
    category: "После поездки",
    stop: "Подача заявления",
    title: "Как подтвердить расходы?",
    story: "Служба помощи согласовала приём, а вы оплатили его самостоятельно. Какие документы стоит подготовить для заявления на возмещение?",
    choices: [
      "Медицинское заключение, подробный счёт и подтверждение оплаты.",
      "Выписку по карте с общей суммой за день.",
      "Бронирование отеля и фотографию входа в клинику."
    ],
    correct: 0,
    explanation: "Сохраните медицинское заключение, счёт с перечнем услуг и чек или другое подтверждение оплаты. Сверьте полный перечень документов и срок подачи с условиями договора."
  }
];

const get = id => document.getElementById(id);
const form = get("game-form");
const choices = get("choices");
const action = get("action");
const feedback = get("feedback");
const questionTitle = get("question-title");
const rules = get("rules");
const letters = ["А", "Б", "В"];
let current = 0;
let answers = [];

function element(tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function renderRoute() {
  get("progress-text").textContent = `${answers.length} из ${situations.length}`;
  get("progress").setAttribute("aria-valuenow", answers.length);
  get("progress").style.setProperty("--complete", `${100 * answers.length / situations.length}%`);
  get("route-list").replaceChildren(...situations.map((situation, index) => {
    const item = element("li", "");
    const complete = index < answers.length;
    const mark = element("span", complete ? "✓" : index + 1, "step");
    mark.setAttribute("aria-hidden", "true");
    if (complete) item.className = "done";
    if (index === current) item.setAttribute("aria-current", "step");
    item.append(mark, element("span", situation.stop));
    return item;
  }));
}

function renderQuestion() {
  const situation = situations[current];
  get("category").textContent = situation.category;
  get("count").textContent = `Ситуация ${current + 1} из ${situations.length}`;
  questionTitle.textContent = situation.title;
  get("scenario").textContent = situation.story;
  choices.disabled = false;
  choices.replaceChildren(...situation.choices.map((choice, index) => {
    const label = element("label", "", "choice");
    const input = element("input", "");
    input.type = "radio";
    input.name = "answer";
    input.value = index;
    const option = element("span", "", "option");
    const letter = element("span", letters[index], "letter");
    letter.setAttribute("aria-hidden", "true");
    option.append(letter, element("span", choice));
    label.append(input, option);
    return label;
  }));
  feedback.hidden = true;
  feedback.replaceChildren();
  form.hidden = false;
  get("summary").hidden = true;
  get("action-tip").hidden = false;
  action.disabled = true;
  action.textContent = "Проверить ответ";
  renderRoute();
}

function checkAnswer(selection) {
  const situation = situations[current];
  const correct = selection === situation.correct;
  answers.push(selection);
  choices.disabled = true;
  const options = choices.querySelectorAll(".option");
  options[situation.correct].classList.add("correct");
  options[situation.correct].append(element("span", "✓", "option-status"));
  if (!correct) {
    options[selection].classList.add("incorrect");
    options[selection].append(element("span", "✕", "option-status"));
  }
  feedback.hidden = false;
  feedback.append(element("strong", correct ? "Верно! +1 балл" : `Верный ответ — ${letters[situation.correct]}`), document.createTextNode(situation.explanation));
  action.textContent = answers.length === situations.length ? "Посмотреть результат" : "Следующая ситуация";
  get("action-tip").hidden = true;
  renderRoute();
}

function renderSummary() {
  const score = answers.filter((answer, index) => answer === situations[index].correct).length;
  get("category").textContent = "Итоги игры";
  get("count").textContent = "Маршрут завершён";
  questionTitle.textContent = `${score} из ${situations.length} верных ответов`;
  get("scenario").textContent = "Откройте любую ситуацию, чтобы ещё раз посмотреть ответ и разбор.";
  form.hidden = true;
  get("summary").hidden = false;
  get("review").replaceChildren(...situations.map((situation, index) => {
    const detail = element("details", "");
    const correct = answers[index] === situation.correct;
    detail.append(
      element("summary", `${correct ? "✓" : "✕"} ${situation.stop}`),
      element("p", `Ваш ответ — ${situation.choices[answers[index]]}`),
      element("p", `Верный ответ — ${situation.choices[situation.correct]}`),
      element("p", situation.explanation)
    );
    return detail;
  }));
  renderRoute();
}

choices.addEventListener("change", () => {
  action.disabled = false;
  get("action-tip").hidden = true;
});
form.addEventListener("submit", event => {
  event.preventDefault();
  if (answers.length === current) {
    const selection = new FormData(form).get("answer");
    if (selection !== null) checkAnswer(Number(selection));
    return;
  }
  current += 1;
  if (current === situations.length) renderSummary();
  else renderQuestion();
  questionTitle.focus();
});
get("restart").addEventListener("click", () => {
  current = 0;
  answers = [];
  renderQuestion();
  questionTitle.focus();
});
get("rules-button").addEventListener("click", () => rules.showModal());

renderQuestion();
