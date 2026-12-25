/* ============================================================
   LIFER — игровая логика (vanilla JavaScript)
   Прогресс хранится в localStorage браузера.
   ============================================================ */

// ---------- Категории заданий ----------
const CATEGORIES = {
  movement: "Движение",
  growth: "Развитие",
  creativity: "Творчество",
  discipline: "Дисциплина",
};

// Пул заданий: у каждой категории свой список
const QUEST_POOL = {
  movement: [
    { title: "Небольшая тренировка", desc: "Сделай зарядку или лёгкий комплекс упражнений на 15 минут.", xp: 30, diff: 2 },
    { title: "Прогулка 30 минут", desc: "Выйди на улицу и пройди пешком хотя бы полчаса.", xp: 25, diff: 1 },
    { title: "100 приседаний за день", desc: "Можно по частям: главное — сделать их все до вечера.", xp: 35, diff: 2 },
    { title: "Растяжка перед сном", desc: "Потяни мышцы 10 минут, чтобы тело отдохнуло.", xp: 20, diff: 1 },
    { title: "Лестница вместо лифта", desc: "Весь день передвигайся по лестницам.", xp: 20, diff: 1 },
  ],
  growth: [
    { title: "Прочитать 10 страниц книги", desc: "Любой книги. Главное — стабильность, а не скорость.", xp: 30, diff: 2 },
    { title: "Изучить новое 20 минут", desc: "Курс, статья, документация — что угодно, что учит тебя новому.", xp: 30, diff: 2 },
    { title: "Выучить 10 иностранных слов", desc: "Запиши их и проверь себя вечером.", xp: 25, diff: 1 },
    { title: "Посмотреть познавательную лекцию", desc: "Одна лекция или документальный фильм по теме, которая интересна.", xp: 25, diff: 1 },
    { title: "Разобрать одну формулу или правило", desc: "То, что раньше казалось сложным.", xp: 35, diff: 3 },
  ],
  creativity: [
    { title: "Создать что-нибудь своими руками", desc: "Поделка, рисунок, рецепт — что угодно созданное тобой.", xp: 35, diff: 2 },
    { title: "Записать три идеи на будущее", desc: "Идеи проектов, статей, подарков — любые.", xp: 20, diff: 1 },
    { title: "Нарисовать скетч на 10 минут", desc: "Не важно, как получится. Важно, что ты рисуешь.", xp: 25, diff: 1 },
    { title: "Написать короткий текст", desc: "Мини-рассказ, пост или письмо другу на 150 слов.", xp: 30, diff: 2 },
    { title: "Приготовить новое блюдо", desc: "Рецепт, который ты раньше не пробовал.", xp: 35, diff: 3 },
  ],
  discipline: [
    { title: "Разобрать рабочее пространство", desc: "Стол, папки на компьютере — наведи порядок там, где работаешь.", xp: 25, diff: 1 },
    { title: "Сделать отложенное дело", desc: "То самое, которое переносишь уже несколько дней.", xp: 40, diff: 3 },
    { title: "День без лишних покупок", desc: "Ничего импульсивного — только необходимое.", xp: 30, diff: 2 },
    { title: "Разобрать цифровой мусор", desc: "Удали 20 старых файлов или фотографий.", xp: 20, diff: 1 },
    { title: "Составить план на завтра", desc: "Пять пунктов, которые завтра точно нужно сделать.", xp: 20, diff: 1 },
  ],
};

// Сложность: 1 — легко, 2 — средне, 3 — сложно
const DIFF_LABELS = { 1: "легко", 2: "средне", 3: "сложно" };

const DAILY_QUEST_COUNT = 5; // сколько заданий генерируем на день

// ---------- Достижения ----------
const ACHIEVEMENTS = [
  { id: "first-step", num: "01", name: "Первый шаг", desc: "Выполнено первое задание", check: (s) => s.doneTotal >= 1 },
  { id: "in-motion", num: "02", name: "В движении", desc: "Выполнено 5 заданий", check: (s) => s.doneTotal >= 5 },
  { id: "persistence", num: "03", name: "Постоянство", desc: "Выполнено 10 заданий", check: (s) => s.doneTotal >= 10 },
  { id: "explorer", num: "04", name: "Исследователь", desc: "Выполнено задание каждой категории", check: (s) => Object.keys(CATEGORIES).every((c) => (s.catCounts[c] || 0) > 0) },
  { id: "new-level", num: "05", name: "Новый уровень", desc: "Достигнут второй уровень", check: (s) => levelFromXp(s.xpTotal).level >= 2 },
];

// ---------- Формула уровней ----------
// На каждый уровень нужно на 50 XP больше, чем на предыдущий
const XP_PER_LEVEL = (level) => 100 + (level - 1) * 50;

// Сколько XP всего нужно, чтобы достичь уровня (не используется напрямую, но полезно для отладки)
function levelFromXp(totalXp) {
  let level = 1;
  let rest = totalXp;
  while (rest >= XP_PER_LEVEL(level)) {
    rest -= XP_PER_LEVEL(level);
    level++;
  }
  return { level: level, rest: rest, need: XP_PER_LEVEL(level) };
}

// ---------- Сохранение ----------
const SAVE_KEY = "lifer-save-v2";

function defaultState() {
  return {
    xpTotal: 0,          // всего XP за всё время
    doneTotal: 0,        // всего выполнено заданий
    doneToday: 0,        // выполнено сегодня
    todayKey: null,      // строка с сегодняшней датой
    catCounts: {},       // выполнено по категориям
    completedIds: [],    // id выполненных заданий за сегодня
    dailyQuests: [],     // задания, сгенерированные на сегодня
    achievements: [],    // id открытых достижений
    lastDay: null,       // день последней генерации заданий
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Object.assign(defaultState(), parsed);
  } catch (e) {
    return null;
  }
}

let state = loadState() || defaultState();

function saveState() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

// ---------- Генерация заданий ----------
function todayString() {
  const d = new Date();
  // months начинаются с нуля, поэтому +1
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}

let idCounter = 0; // простой счётчик для уникальных id заданий

function generateDailyQuests() {
  const quests = [];
  const cats = Object.keys(CATEGORIES);
  const usedTitles = []; // чтобы не было повторов в одном наборе

  for (let i = 0; i < DAILY_QUEST_COUNT; i++) {
    const cat = i < cats.length ? cats[i] : cats[Math.floor(Math.random() * cats.length)];
    const pool = QUEST_POOL[cat];
    // Ищем задание, которого ещё нет в сегодняшнем наборе
    let pick = pool[Math.floor(Math.random() * pool.length)];
    let tries = 0;
    while (usedTitles.includes(pick.title) && tries < pool.length) {
      pick = pool[Math.floor(Math.random() * pool.length)];
      tries++;
    }
    usedTitles.push(pick.title);
    quests.push({
      id: "q" + Date.now() + "-" + idCounter,
      category: cat,
      title: pick.title,
      desc: pick.desc,
      xp: pick.xp,
      diff: pick.diff,
    });
    idCounter++;
  }

  // Перемешиваем, чтобы категории шли в случайном порядке
  for (let i = quests.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = quests[i];
    quests[i] = quests[j];
    quests[j] = tmp;
  }
  return quests;
}

// Если наступил новый день или заданий нет — генерируем новый набор
function ensureDailyQuests() {
  const today = todayString();
  if (state.lastDay !== today || !Array.isArray(state.dailyQuests) || state.dailyQuests.length === 0) {
    state.dailyQuests = generateDailyQuests();
    state.completedIds = [];
    state.doneToday = 0;
    state.lastDay = today;
    saveState();
  }
  // Сбрасываем счётчик «сегодня», если день сменился
  if (state.todayKey !== today) {
    state.todayKey = today;
    state.doneToday = 0;
    saveState();
  }
}

// ---------- Элементы страницы ----------
const taskList = document.getElementById("taskList");
const filterRow = document.getElementById("filterRow");
const regenBtn = document.getElementById("regenBtn");
const resetBtn = document.getElementById("resetBtn");
const startDayBtn = document.getElementById("startDayBtn");
const achList = document.getElementById("achList");
const achCount = document.getElementById("achCount");
const toast = document.getElementById("toast");
const levelup = document.getElementById("levelup");
const levelupNum = document.getElementById("levelupNum");
const levelupClose = document.getElementById("levelupClose");

let currentFilter = "all";
let toastTimer = null;

// ---------- Отрисовка ----------
function renderTasks() {
  taskList.innerHTML = "";
  let shown = 0;

  state.dailyQuests.forEach(function (quest) {
    if (currentFilter !== "all" && quest.category !== currentFilter) return;
    shown++;

    const done = state.completedIds.includes(quest.id);

    const card = document.createElement("article");
    card.className = "task-card" + (done ? " done" : "");

    // Цветная пиксельная метка категории
    const tag = document.createElement("span");
    tag.className = "task-tag tag-" + quest.category;
    card.appendChild(tag);

    // Верхняя строка: категория + награда
    const top = document.createElement("div");
    top.className = "task-top";
    const cat = document.createElement("span");
    cat.className = "task-category";
    cat.textContent = CATEGORIES[quest.category];
    const xp = document.createElement("span");
    xp.className = "task-xp";
    xp.textContent = "+" + quest.xp + " XP";
    top.appendChild(cat);
    top.appendChild(xp);
    card.appendChild(top);

    // Название и описание
    const title = document.createElement("h3");
    title.className = "task-title";
    title.textContent = quest.title;
    card.appendChild(title);

    const desc = document.createElement("p");
    desc.className = "task-desc";
    desc.textContent = quest.desc;
    card.appendChild(desc);

    // Мета-информация: сложность и номер
    const meta = document.createElement("div");
    meta.className = "task-meta";
    const diff = document.createElement("span");
    diff.textContent = "Сложность: " + DIFF_LABELS[quest.diff];
    const num = document.createElement("span");
    num.textContent = "Задание " + String(state.dailyQuests.indexOf(quest) + 1).padStart(2, "0");
    meta.appendChild(diff);
    meta.appendChild(num);
    card.appendChild(meta);

    // Кнопки
    const actions = document.createElement("div");
    actions.className = "task-actions";

    const btn = document.createElement("button");
    if (done) {
      btn.className = "task-btn done-btn";
      btn.textContent = "Выполнено";
      btn.disabled = true;
    } else {
      btn.className = "task-btn complete";
      btn.textContent = "Выполнить";
      btn.addEventListener("click", function () {
        completeQuest(quest.id);
      });
    }
    actions.appendChild(btn);
    card.appendChild(actions);

    taskList.appendChild(card);
  });

  // Если после фильтра ничего не осталось — показываем подсказку
  if (shown === 0) {
    const note = document.createElement("p");
    note.className = "empty-note";
    note.textContent = "Нет заданий в этой категории. Нажми «Обновить набор».";
    taskList.appendChild(note);
  }
}

function renderProgress() {
  const info = levelFromXp(state.xpTotal);

  document.getElementById("topbarLevel").textContent = info.level;
  document.getElementById("heroLevel").textContent = info.level;
  document.getElementById("heroXp").textContent = state.xpTotal + " XP";
  document.getElementById("heroDone").textContent = state.doneTotal;

  document.getElementById("progressLevel").textContent = info.level;
  document.getElementById("progressXp").textContent = state.xpTotal;
  document.getElementById("statDone").textContent = state.doneTotal;
  document.getElementById("statToday").textContent = state.doneToday;

  const percent = Math.round((info.rest / info.need) * 100);
  document.getElementById("xpbarFill").style.width = percent + "%";
  document.getElementById("xpbarHint").textContent = "До следующего уровня: " + (info.need - info.rest) + " XP";
}

function renderCategoryStats() {
  const wrap = document.getElementById("catStats");
  // Удаляем старые строки, но оставляем заголовок
  const rows = wrap.querySelectorAll(".cat-row");
  rows.forEach(function (r) {
    r.remove();
  });

  const max = Math.max(1, ...Object.keys(CATEGORIES).map(function (c) {
    return state.catCounts[c] || 0;
  }));

  Object.keys(CATEGORIES).forEach(function (cat) {
    const count = state.catCounts[cat] || 0;
    const row = document.createElement("div");
    row.className = "cat-row";

    const name = document.createElement("span");
    name.className = "cat-name";
    name.textContent = CATEGORIES[cat];

    const bar = document.createElement("div");
    bar.className = "cat-bar";
    const fill = document.createElement("div");
    fill.className = "cat-bar-fill";
    fill.style.width = Math.round((count / max) * 100) + "%";
    bar.appendChild(fill);

    const num = document.createElement("span");
    num.className = "cat-count";
    num.textContent = count;

    row.appendChild(name);
    row.appendChild(bar);
    row.appendChild(num);
    wrap.appendChild(row);
  });
}

function renderAchievements() {
  achList.innerHTML = "";
  let unlocked = 0;

  ACHIEVEMENTS.forEach(function (ach) {
    const isOpen = state.achievements.includes(ach.id);
    if (isOpen) unlocked++;

    const card = document.createElement("article");
    card.className = "ach-card " + (isOpen ? "unlocked" : "locked");

    const num = document.createElement("span");
    num.className = "ach-num";
    num.textContent = "ACH/" + ach.num;

    const name = document.createElement("h3");
    name.className = "ach-name";
    name.textContent = ach.name;

    const desc = document.createElement("p");
    desc.className = "ach-desc";
    desc.textContent = ach.desc;

    const status = document.createElement("span");
    status.className = "ach-status";
    status.textContent = isOpen ? "Открыто" : "Закрыто";

    card.appendChild(num);
    card.appendChild(name);
    card.appendChild(desc);
    card.appendChild(status);
    achList.appendChild(card);
  });

  achCount.textContent = unlocked;
}

function renderAll() {
  renderTasks();
  renderProgress();
  renderCategoryStats();
  renderAchievements();
}

// ---------- Игровые действия ----------
function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toast.classList.remove("show");
  }, 2200);
}

function completeQuest(id) {
  const quest = state.dailyQuests.find(function (q) {
    return q.id === id;
  });
  if (!quest) return;

  // Запрет повторного начисления XP
  if (state.completedIds.includes(id)) return;

  const beforeLevel = levelFromXp(state.xpTotal).level;

  state.completedIds.push(id);
  state.xpTotal += quest.xp;
  state.doneTotal += 1;
  state.doneToday += 1;
  state.catCounts[quest.category] = (state.catCounts[quest.category] || 0) + 1;
  saveState();

  showToast("Задание выполнено: +" + quest.xp + " XP");

  checkAchievements();

  const afterLevel = levelFromXp(state.xpTotal).level;
  renderAll();

  // Если уровень вырос — показываем окно повышения
  if (afterLevel > beforeLevel) {
    levelupNum.textContent = afterLevel;
    levelup.classList.remove("hidden");
  }
}

function checkAchievements() {
  ACHIEVEMENTS.forEach(function (ach) {
    if (!state.achievements.includes(ach.id) && ach.check(state)) {
      state.achievements.push(ach.id);
      saveState();
      // Показываем с задержкой, чтобы не перебить тост о начисленном XP
      setTimeout(function () {
        showToast("Достижение открыто: «" + ach.name + "»");
      }, 1400);
    }
  });
}

function regenerateQuests() {
  state.dailyQuests = generateDailyQuests();
  // Выполненные задания нового набора сбрасываются — это новый день
  state.completedIds = [];
  state.doneToday = 0;
  saveState();
  renderAll();
  showToast("Набор заданий обновлён");
}

// ---------- Обработчики кнопок ----------
startDayBtn.addEventListener("click", function () {
  ensureDailyQuests();
  renderAll();
  document.getElementById("quests").scrollIntoView({ behavior: "smooth" });
});

regenBtn.addEventListener("click", regenerateQuests);

filterRow.addEventListener("click", function (e) {
  const btn = e.target.closest(".filter-btn");
  if (!btn) return;
  currentFilter = btn.dataset.filter;
  // Подсвечиваем активный фильтр
  filterRow.querySelectorAll(".filter-btn").forEach(function (b) {
    b.classList.toggle("active", b === btn);
  });
  renderTasks();
});

levelupClose.addEventListener("click", function () {
  levelup.classList.add("hidden");
});

resetBtn.addEventListener("click", function () {
  const answer = confirm("Точно сбросить весь прогресс? Опыт, задания и достижения будут удалены.");
  if (!answer) return;
  localStorage.removeItem(SAVE_KEY);
  state = defaultState();
  ensureDailyQuests();
  renderAll();
  showToast("Прогресс сброшен. С чистого листа!");
});

// ---------- Запуск ----------
ensureDailyQuests();
renderAll();
