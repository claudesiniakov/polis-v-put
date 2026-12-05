"use strict";

const budget = 25;
const basePrice = 12;
const bagLimit = 3;

const routes = [
  {
    id: "alps",
    icon: "🏔️",
    name: "Альпы",
    country: "Австрия",
    days: 7,
    plan: "Катание по подготовленным трассам",
    item: "goggles"
  },
  {
    id: "rome",
    icon: "🏛️",
    name: "Рим",
    country: "Италия",
    days: 5,
    plan: "Прогулки, музеи и съёмка города",
    item: "guide"
  },
  {
    id: "kazbegi",
    icon: "⛰️",
    name: "Казбеги",
    country: "Грузия",
    days: 6,
    plan: "Пеший маршрут по горным тропам",
    item: "boots"
  }
];

const items = {
  goggles: { name: "Лыжные очки", icon: "🥽", note: "Поездка на горнолыжную трассу", event: "ski" },
  guide: { name: "Путеводитель", icon: "🗺️", note: "Маршрут по музеям и площадям" },
  boots: { name: "Треккинговые ботинки", icon: "🥾", note: "Выход на горную тропу", event: "hike" },
  camera: { name: "Фотоаппарат", icon: "📷", note: "Камера в зарегистрированном багаже", event: "camera" },
  medicine: { name: "Запас лекарств", icon: "💊", note: "Вы едете с хроническим заболеванием", event: "chronic" },
  charger: { name: "Пауэрбанк", icon: "🔋", note: "В кармане ручной клади" },
  clothes: { name: "Сменная одежда", icon: "👕", note: "На каждый день" },
  raincoat: { name: "Дождевик", icon: "☔", note: "На случай дождя" }
};

const commonItems = ["camera", "medicine", "charger", "clothes", "raincoat"];

const upgrades = [
  { id: "activity", name: "Активный отдых", price: 7, note: "Травмы на лыжной трассе и на горной тропе." },
  { id: "luggage", name: "Багаж", price: 6, note: "Расходы при задержке багажа и повреждение камеры в сданном чемодане." },
  { id: "condition", name: "Хроническое заболевание", price: 8, note: "Неотложная помощь при обострении, если заболевание указано в полисе." }
];

const events = {
  doctor: {
    title: "Пришлось обратиться к врачу",
    bill: 90,
    covered: "Осмотр при внезапном заболевании входит в базовый полис."
  },
  delay: {
    title: "Чемодан задержали",
    bill: 45,
    upgrade: "luggage",
    covered: "Вы оформили акт у перевозчика и предъявили чеки за необходимые вещи. Опция «Багаж» покрывает покупку.",
    uncovered: "Покупки из-за задержки багажа оплачивает опция «Багаж». В вашем полисе её нет."
  },
  ski: {
    title: "Вы получили травму на лыжной трассе",
    bill: 240,
    upgrade: "activity",
    covered: "В вашем полисе травмы на подготовленных лыжных трассах покрывает опция «Активный отдых».",
    uncovered: "Лечение после травмы на лыжах требует опции «Активный отдых». В вашем полисе её нет."
  },
  hike: {
    title: "Вы подвернули ногу на тропе",
    bill: 160,
    upgrade: "activity",
    covered: "В условиях вашего полиса этот горный маршрут входит в покрытие «Активный отдых».",
    uncovered: "Травмы на этой горной тропе покрывает опция «Активный отдых». В вашем полисе её нет."
  },
  camera: {
    title: "Повредился фотоаппарат",
    bill: 130,
    upgrade: "luggage",
    covered: "В этой симуляции опция «Багаж» включает камеру в зарегистрированном чемодане. У реального полиса проверьте исключения для электроники.",
    uncovered: "Повреждение камеры в чемодане покрыла бы игровая опция «Багаж». У реальных полисов для электроники могут быть отдельные ограничения."
  },
  chronic: {
    title: "Обострилось хроническое заболевание",
    bill: 180,
    upgrade: "condition",
    covered: "Вы указали заболевание при оформлении. Выбранная опция покрывает неотложную помощь при обострении.",
    uncovered: "В вашем базовом полисе помощь при обострении исключена. Покрытие для указанного заболевания можно было добавить отдельно."
  }
};

const steps = [
  { title: "Куда поедем?", note: "Выберите направление. От маршрута зависит, чем вы сможете заняться в поездке.", action: "К чемодану" },
  { title: "Что возьмём с собой?", note: "Выберите три вещи. Нажмите на вещь в чемодане, чтобы освободить место.", action: "Подобрать страховку" },
  { title: "Что включим в полис?", note: "У вас 25 € на всю страховку. Сопоставьте покрытие с тем, что взяли в поездку.", action: "Отправиться в поездку" },
  { title: "Как прошла поездка?", note: "Посмотрите, какие расходы покрыл полис и за что пришлось заплатить самим.", action: "Собрать новый чемодан" }
];

const get = id => document.getElementById(id);
const game = get("game");
const next = get("next");
const back = get("back");
const boardTitle = get("board-title");
const announcement = get("announcement");
const stageList = get("stage-list").children;
let step = 0;
let route = null;
const packed = new Set();
const protection = new Set();

function make(tag, label, className) {
  const node = document.createElement(tag);
  if (label) node.textContent = label;
  if (className) node.className = className;
  return node;
}

function money(amount) {
  return `${amount} €`;
}

function price() {
  return upgrades.reduce((total, option) => total + (protection.has(option.id) ? option.price : 0), basePrice);
}

function tile(id, isSelected, classes, onClick) {
  const button = make("button", "", `tile ${classes}`);
  button.id = id;
  button.type = "button";
  button.setAttribute("aria-pressed", isSelected);
  button.addEventListener("click", onClick);
  return button;
}

function icon(text, className = "tile-icon") {
  const mark = make("span", text, className);
  mark.setAttribute("aria-hidden", "true");
  return mark;
}

function announce(text) {
  announcement.textContent = text;
}

function renderRoutes() {
  const grid = make("div", "", "tile-grid");
  routes.forEach(destination => {
    const button = tile(`route-${destination.id}`, route === destination, "route-tile", () => {
      if (route !== destination) {
        route = destination;
        packed.clear();
        protection.clear();
      }
      render(button.id);
      announce(`Направление выбрано — ${destination.name}.`);
    });
    button.append(icon(destination.icon), make("strong", destination.name), make("small", `${destination.country} · ${destination.days} дн.`), make("small", destination.plan));
    grid.append(button);
  });
  return grid;
}

function updatePacking(id, focusId) {
  const item = items[id];
  if (packed.has(id)) {
    packed.delete(id);
    render(focusId);
    announce(`Убрано из чемодана — ${item.name}. Мест занято ${packed.size} из ${bagLimit}.`);
  } else if (packed.size < bagLimit) {
    packed.add(id);
    render(focusId);
    announce(`В чемодане — ${item.name}. Мест занято ${packed.size} из ${bagLimit}.`);
  } else {
    announce("Все три места заняты. Уберите одну вещь из чемодана.");
  }
}

function renderBag() {
  const content = document.createDocumentFragment();
  const bag = make("div", "", "case");
  const slots = make("div", "", "slots");
  for (const id of packed) {
    const slot = make("button", items[id].name, "slot");
    slot.type = "button";
    slot.setAttribute("aria-label", `Убрать из чемодана: ${items[id].name}`);
    slot.addEventListener("click", () => updatePacking(id, `item-${id}`));
    slots.append(slot);
  }
  for (let count = packed.size; count < bagLimit; count += 1) {
    slots.append(make("span", "Свободно", "slot"));
  }
  bag.append(make("h3", `В чемодане · ${packed.size} из ${bagLimit}`), slots);
  const grid = make("div", "", "tile-grid");
  for (const id of [route.item, ...commonItems]) {
    const item = items[id];
    const button = tile(`item-${id}`, packed.has(id), "item-tile", () => updatePacking(id, button.id));
    if (packed.size === bagLimit && !packed.has(id)) button.setAttribute("aria-disabled", "true");
    button.append(icon(item.icon), make("strong", item.name), make("small", item.note));
    grid.append(button);
  }
  content.append(bag, grid);
  return content;
}

function updateProtection(option, focusId) {
  if (protection.has(option.id)) {
    protection.delete(option.id);
  } else if (price() + option.price <= budget) {
    protection.add(option.id);
  } else {
    announce("Бюджета не хватает. Снимите одно из выбранных дополнений.");
    return;
  }
  render(focusId);
  announce(`Свободно в бюджете ${money(budget - price())}.`);
}

function renderPolicy() {
  const content = document.createDocumentFragment();
  const base = make("p", "", "policy-base");
  base.append(make("strong", `Базовый полис · ${money(basePrice)}`), document.createElement("br"), document.createTextNode(`Лечение при внезапном заболевании в стране поездки на все ${route.days} дн. Дополнения ниже.`));
  const grid = make("div", "", "policy-grid");
  for (const option of upgrades) {
    const selected = protection.has(option.id);
    const button = tile(`policy-${option.id}`, selected, "policy", () => updateProtection(option, button.id));
    const description = make("span", "", "policy-copy");
    description.append(make("strong", option.name), make("small", option.note));
    if (!selected && price() + option.price > budget) {
      button.setAttribute("aria-disabled", "true");
      description.append(make("small", "Не хватает бюджета"));
    }
    button.append(icon("✓", "policy-icon"), description, make("span", money(option.price), "policy-price"));
    grid.append(button);
  }
  content.append(base, grid, make("p", `Свободно в бюджете: ${money(budget - price())}`, "budget-note"));
  return content;
}

function tripOutcomes() {
  const triggered = ["doctor", "delay"];
  for (const id of packed) {
    if (items[id].event) triggered.push(items[id].event);
  }
  return triggered.map(id => {
    const event = events[id];
    return { ...event, insured: !event.upgrade || protection.has(event.upgrade) };
  });
}

function renderResults() {
  const outcomes = tripOutcomes();
  const saved = outcomes.reduce((total, event) => total + (event.insured ? event.bill : 0), 0);
  const spending = outcomes.reduce((total, event) => total + (event.insured ? 0 : event.bill), 0);
  const content = document.createDocumentFragment();
  const totals = make("div", "", "totals");
  totals.append(make("span", `Полис покрыл ${money(saved)}`, "total"), make("span", `Ваши расходы в поездке ${money(spending)}`, "total"));
  const list = make("ul", "", "events");
  outcomes.forEach(event => {
    const entry = make("li", "", "event");
    const head = make("div", "", "event-head");
    head.append(make("h3", event.title), make("span", `${event.insured ? "Покрыто" : "Вы платите"} ${money(event.bill)}`, event.insured ? "" : "uncovered"));
    entry.append(head, make("p", event.insured ? event.covered : event.uncovered));
    list.append(entry);
  });
  content.append(totals, list);
  return content;
}

function renderTicket() {
  const ticket = get("ticket-content");
  if (!route) {
    ticket.replaceChildren(make("p", "Выберите маршрут", "ticket-place"), make("p", `${money(budget)} на страховку и три места в чемодане.`, "ticket-note"));
    return;
  }
  const facts = make("dl", "", "ticket-facts");
  const sizes = [
    ["Срок", `${route.days} дн.`],
    ["Чемодан", `${packed.size} из ${bagLimit}`],
    ["Цена полиса", money(price())],
    ["Остаток бюджета", money(budget - price())]
  ];
  for (const [name, value] of sizes) {
    const line = make("div");
    line.append(make("dt", name), make("dd", value));
    facts.append(line);
  }
  ticket.replaceChildren(make("p", route.name, "ticket-place"), make("p", `${route.country} · ${route.plan}`, "ticket-note"), facts);
}

const renderStage = [renderRoutes, renderBag, renderPolicy, renderResults];

function canAdvance() {
  return step === 0 ? Boolean(route) : step !== 1 || packed.size === bagLimit;
}

function render(focusId) {
  document.body.dataset.step = step;
  const screen = steps[step];
  boardTitle.textContent = screen.title;
  get("board-description").textContent = screen.note;
  game.replaceChildren(renderStage[step]());
  next.textContent = screen.action;
  next.disabled = !canAdvance();
  back.hidden = step === 0;
  back.textContent = step === 3 ? "Изменить полис" : "Назад";
  Array.from(stageList).forEach((item, index) => {
    if (index === step) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
    item.classList.toggle("complete", index < step);
    item.firstElementChild.textContent = index < step ? "✓" : index + 1;
    item.firstElementChild.setAttribute("aria-hidden", "true");
  });
  renderTicket();
  if (focusId) get(focusId)?.focus();
}

next.addEventListener("click", () => {
  if (!canAdvance()) return;
  step += 1;
  if (step === steps.length) {
    step = 0;
    route = null;
    packed.clear();
    protection.clear();
  }
  render("board-title");
  boardTitle.scrollIntoView({ block: "nearest" });
});

back.addEventListener("click", () => {
  if (step === 0) return;
  step -= 1;
  render("board-title");
  boardTitle.scrollIntoView({ block: "nearest" });
});

get("rules-button").addEventListener("click", () => get("rules").showModal());
render();
