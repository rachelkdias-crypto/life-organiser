const calendarGrid = document.getElementById("calendarGrid");
const monthLabel = document.getElementById("monthLabel");

const modal = document.getElementById("modal");
const addTaskBtn = document.getElementById("addTaskBtn");
const closeModalBtn = document.getElementById("closeModal");
const saveTaskBtn = document.getElementById("saveTask");
const backdrop = document.getElementById("modalBackdrop");

const taskText = document.getElementById("taskText");
const taskType = document.getElementById("taskType");
const taskDate = document.getElementById("taskDate");
const taskStart = document.getElementById("taskStart");
const taskEnd = document.getElementById("taskEnd");

const toggleDoneBtn = document.getElementById("toggleDone");
const deleteTaskBtn = document.getElementById("deleteTask");

const prevMonthBtn = document.getElementById("prevMonth");
const nextMonthBtn = document.getElementById("nextMonth");
const todayBtn = document.getElementById("todayBtn");

// Context menu (Done/Delete)
const contextMenu = document.getElementById("contextMenu");
const cmToggleDone = document.getElementById("cmToggleDone");
const cmDelete = document.getElementById("cmDelete");

let current = new Date();
current.setDate(1);

const STORAGE_KEY = "life_organiser_tasks_v6_grey_boldtime";

let editing = { on: false, id: null };
let contextTargetId = null;

// ---------- Storage ----------
function loadTasks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveTasks(tasks) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function ymd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function monthName(dateObj) {
  return dateObj.toLocaleString("en-GB", { month: "long", year: "numeric" });
}

function findTaskById(tasks, id) {
  for (const dateStr in tasks) {
    const idx = tasks[dateStr].findIndex(t => t.id === id);
    if (idx !== -1) return { dateStr, idx, task: tasks[dateStr][idx] };
  }
  return null;
}

// ---------- Modal ----------
function openModalForNew(defaultDateStr) {
  editing = { on: false, id: null };

  taskText.value = "";
  taskType.value = "uni";
  taskDate.value = defaultDateStr || ymd(new Date());
  taskStart.value = "";
  taskEnd.value = "";

  toggleDoneBtn.classList.add("hidden");
  deleteTaskBtn.classList.add("hidden");
  saveTaskBtn.textContent = "Save";

  modal.classList.remove("hidden");
  taskText.focus();
}

function openModalForEdit(taskId) {
  const tasks = loadTasks();
  const found = findTaskById(tasks, taskId);
  if (!found) return;

  editing = { on: true, id: taskId };

  taskText.value = found.task.text;
  taskType.value = found.task.type;
  taskDate.value = found.dateStr;
  taskStart.value = found.task.start || "";
  taskEnd.value = found.task.end || "";

  toggleDoneBtn.classList.remove("hidden");
  deleteTaskBtn.classList.remove("hidden");
  toggleDoneBtn.textContent = found.task.done ? "Mark as not done" : "Mark as done";
  saveTaskBtn.textContent = "Update";

  modal.classList.remove("hidden");
  taskText.focus();
}

function closeTheModal() {
  modal.classList.add("hidden");
  editing = { on: false, id: null };
}

addTaskBtn.addEventListener("click", () => openModalForNew(ymd(new Date())));
closeModalBtn.addEventListener("click", closeTheModal);
backdrop.addEventListener("click", closeTheModal);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeTheModal();
    hideContextMenu();
  }
});

// ---------- Month Controls ----------
prevMonthBtn.addEventListener("click", () => {
  current.setMonth(current.getMonth() - 1);
  renderCalendar();
});

nextMonthBtn.addEventListener("click", () => {
  current.setMonth(current.getMonth() + 1);
  renderCalendar();
});

todayBtn.addEventListener("click", () => {
  current = new Date();
  current.setDate(1);
  renderCalendar();
});

// ---------- Save (Create or Update) ----------
saveTaskBtn.addEventListener("click", () => {
  const text = taskText.value.trim();
  const type = taskType.value;
  const dateStr = taskDate.value;

  const start = taskStart.value; // "HH:MM" or ""
  const end = taskEnd.value;     // "HH:MM" or ""

  if (!text || !dateStr) return;

  const tasks = loadTasks();

  // Update existing
  if (editing.on && editing.id) {
    const found = findTaskById(tasks, editing.id);
    if (!found) return;

    const existing = found.task;

    // Remove from old date
    tasks[found.dateStr].splice(found.idx, 1);
    if (tasks[found.dateStr].length === 0) delete tasks[found.dateStr];

    // Add to new date
    if (!tasks[dateStr]) tasks[dateStr] = [];
    tasks[dateStr].push({ ...existing, text, type, start, end });

    saveTasks(tasks);
    closeTheModal();
    renderCalendar();
    return;
  }

  // Create new
  const id = crypto.randomUUID();
  if (!tasks[dateStr]) tasks[dateStr] = [];
  tasks[dateStr].push({ id, text, type, done: false, start, end });

  saveTasks(tasks);
  closeTheModal();
  renderCalendar();
});

// ---------- Done / Delete inside modal ----------
toggleDoneBtn.addEventListener("click", () => {
  if (!editing.on || !editing.id) return;

  const tasks = loadTasks();
  const found = findTaskById(tasks, editing.id);
  if (!found) return;

  found.task.done = !found.task.done;
  saveTasks(tasks);

  toggleDoneBtn.textContent = found.task.done ? "Mark as not done" : "Mark as done";
  renderCalendar();
});

deleteTaskBtn.addEventListener("click", () => {
  if (!editing.on || !editing.id) return;

  const tasks = loadTasks();
  const found = findTaskById(tasks, editing.id);
  if (!found) return;

  tasks[found.dateStr].splice(found.idx, 1);
  if (tasks[found.dateStr].length === 0) delete tasks[found.dateStr];

  saveTasks(tasks);
  closeTheModal();
  renderCalendar();
});

// ---------- Drag reorder helpers ----------
function getDragAfterElement(list, y) {
  const els = [...list.querySelectorAll(".task:not(.dragging)")];
  let closest = { offset: Number.NEGATIVE_INFINITY, element: null };

  for (const el of els) {
    const box = el.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) closest = { offset, element: el };
  }
  return closest.element;
}

function rebuildDateFromDOM(dateStr, ul) {
  const tasks = loadTasks();
  const rebuilt = [];

  ul.querySelectorAll(".task").forEach(li => {
    const id = li.dataset.id;
    const found = findTaskById(tasks, id)?.task;
    if (found) rebuilt.push(found);
  });

  tasks[dateStr] = rebuilt;
  saveTasks(tasks);
}

// ---------- Context Menu ----------
function showContextMenu(x, y, taskId) {
  contextTargetId = taskId;

  const tasks = loadTasks();
  const found = findTaskById(tasks, taskId);
  if (found) {
    cmToggleDone.textContent = found.task.done ? "Mark as not done" : "Mark as done";
  }

  contextMenu.style.left = `${x}px`;
  contextMenu.style.top = `${y}px`;
  contextMenu.classList.remove("hidden");
}

function hideContextMenu() {
  contextTargetId = null;
  contextMenu.classList.add("hidden");
}

cmToggleDone.addEventListener("click", () => {
  if (!contextTargetId) return;

  const tasks = loadTasks();
  const found = findTaskById(tasks, contextTargetId);
  if (!found) return;

  found.task.done = !found.task.done;
  saveTasks(tasks);

  hideContextMenu();
  renderCalendar();
});

cmDelete.addEventListener("click", () => {
  if (!contextTargetId) return;

  const tasks = loadTasks();
  const found = findTaskById(tasks, contextTargetId);
  if (!found) return;

  tasks[found.dateStr].splice(found.idx, 1);
  if (tasks[found.dateStr].length === 0) delete tasks[found.dateStr];

  saveTasks(tasks);

  hideContextMenu();
  renderCalendar();
});

// Hide menu when clicking elsewhere
document.addEventListener("click", () => hideContextMenu());
document.addEventListener("scroll", () => hideContextMenu(), true);

// ---------- Task element ----------
function createTaskElement(taskObj) {
  const li = document.createElement("li");
  li.className = `task ${taskObj.type}${taskObj.done ? " done" : ""}`;
  li.draggable = true;
  li.dataset.id = taskObj.id;

  const timeLabel =
    taskObj.start && taskObj.end ? `${taskObj.start}–${taskObj.end}` :
    taskObj.start ? `${taskObj.start}` :
    "";

  if (timeLabel) {
    const timeSpan = document.createElement("span");
    timeSpan.className = "task-time";
    timeSpan.textContent = timeLabel + " ";
    li.appendChild(timeSpan);
  }

  const textSpan = document.createElement("span");
  textSpan.className = "task-text";
  textSpan.textContent = taskObj.text;
  li.appendChild(textSpan);

  // Click opens edit modal
  li.addEventListener("click", (e) => {
    e.stopPropagation();
    openModalForEdit(taskObj.id);
  });

  // Right click opens context menu (Done/Delete)
  li.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    e.stopPropagation();
    showContextMenu(e.clientX, e.clientY, taskObj.id);
  });

  li.addEventListener("dragstart", () => li.classList.add("dragging"));
  li.addEventListener("dragend", () => li.classList.remove("dragging"));

  return li;
}

// ---------- Calendar render ----------
function renderCalendar() {
  const tasks = loadTasks();
  calendarGrid.innerHTML = "";
  monthLabel.textContent = monthName(current);

  const year = current.getFullYear();
  const month = current.getMonth();

  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonthDays = new Date(year, month, 0).getDate();
  for (let i = startWeekday - 1; i >= 0; i--) {
    const dayNum = prevMonthDays - i;
    calendarGrid.appendChild(makeDayCell(new Date(year, month - 1, dayNum), tasks, true));
  }

  for (let d = 1; d <= daysInMonth; d++) {
    calendarGrid.appendChild(makeDayCell(new Date(year, month, d), tasks, false));
  }

  const totalCells = calendarGrid.children.length;
  const trailing = (7 - (totalCells % 7)) % 7;
  for (let d = 1; d <= trailing; d++) {
    calendarGrid.appendChild(makeDayCell(new Date(year, month + 1, d), tasks, true));
  }
}

function makeDayCell(dateObj, tasks, muted) {
  const dateStr = ymd(dateObj);
  const todayStr = ymd(new Date());

  const cell = document.createElement("div");
  cell.className = `day${muted ? " muted" : ""}${dateStr === todayStr ? " today" : ""}`;
  cell.dataset.date = dateStr;

  const header = document.createElement("div");
  header.className = "day-header";

  const number = document.createElement("div");
  number.className = "day-number";
  number.textContent = String(dateObj.getDate());

  const plus = document.createElement("button");
  plus.textContent = "+";
  plus.title = "Add task";
  plus.addEventListener("click", () => openModalForNew(dateStr));

  header.appendChild(number);
  header.appendChild(plus);

  const ul = document.createElement("ul");
  ul.className = "task-list";

  (tasks[dateStr] || []).forEach(t => ul.appendChild(createTaskElement(t)));

  ul.addEventListener("dragover", (e) => {
    e.preventDefault();
    const dragging = document.querySelector(".dragging");
    if (!dragging) return;

    const after = getDragAfterElement(ul, e.clientY);
    if (after == null) ul.appendChild(dragging);
    else ul.insertBefore(dragging, after);
  });

  ul.addEventListener("drop", () => {
    const dragged = document.querySelector(".dragging");
    if (!dragged) return;

    const draggedId = dragged.dataset.id;
    const all = loadTasks();
    const where = findTaskById(all, draggedId);
    if (!where) return;

    all[where.dateStr] = all[where.dateStr].filter(t => t.id !== draggedId);
    if (all[where.dateStr].length === 0) delete all[where.dateStr];
    saveTasks(all);

    const updated = loadTasks();
    if (!updated[dateStr]) updated[dateStr] = [];
    updated[dateStr].push(where.task);
    saveTasks(updated);

    rebuildDateFromDOM(dateStr, ul);
    renderCalendar();
  });

  cell.appendChild(header);
  cell.appendChild(ul);
  return cell;
}

renderCalendar();


