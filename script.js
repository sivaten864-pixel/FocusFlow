const STORAGE_KEY = "focusflow_tasks_v1";
let tasks = loadTasks();
let activeFilter = "all";
let activeCategory = null;
let editingId = null;

const $ = (id) => document.getElementById(id);
const taskList = $("taskList");
const modal = $("modalBackdrop");
const form = $("taskForm");

function loadTasks() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  render();
}
function todayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function formatDate(date) {
  if (!date) return "No due date";
  return new Date(date + "T00:00:00").toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
}
function escapeHTML(value="") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function visibleTasks() {
  let result = [...tasks];
  if (activeCategory) result = result.filter(t => t.category === activeCategory);
  else if (activeFilter === "today") result = result.filter(t => t.due === todayString() && !t.completed);
  else if (activeFilter === "upcoming") result = result.filter(t => t.due && t.due > todayString() && !t.completed);
  else if (activeFilter === "completed") result = result.filter(t => t.completed);
  else if (activeFilter === "all") result = result.filter(t => !t.completed);
  const query = $("searchInput").value.trim().toLowerCase();
  if (query) result = result.filter(t => `${t.title} ${t.description} ${t.category}`.toLowerCase().includes(query));
  const priority = $("priorityFilter").value;
  if (priority !== "all") result = result.filter(t => t.priority === priority);
  const sort = $("sortSelect").value;
  if (sort === "priority") {
    const rank = {High:0,Medium:1,Low:2};
    result.sort((a,b) => rank[a.priority]-rank[b.priority]);
  } else if (sort === "created") result.sort((a,b) => b.createdAt-a.createdAt);
  else result.sort((a,b) => (a.due || "9999").localeCompare(b.due || "9999"));
  return result;
}
function render() {
  const completed = tasks.filter(t => t.completed).length;
  const pending = tasks.length - completed;
  const percent = tasks.length ? Math.round(completed/tasks.length*100) : 0;
  $("totalStat").textContent = tasks.length;
  $("completedStat").textContent = completed;
  $("pendingStat").textContent = pending;
  $("progressText").textContent = percent + "%";
  $("progressBar").style.width = percent + "%";
  $("allCount").textContent = pending;
  $("todayCount").textContent = tasks.filter(t => t.due === todayString() && !t.completed).length;

  const titles = {all:"All tasks",today:"Today's tasks",upcoming:"Upcoming tasks",completed:"Completed tasks"};
  $("listTitle").textContent = activeCategory || titles[activeFilter];
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.classList.toggle("active", activeCategory ? btn.dataset.category === activeCategory : btn.dataset.filter === activeFilter);
  });

  const shown = visibleTasks();
  taskList.innerHTML = shown.map(task => {
    const overdue = task.due && task.due < todayString() && !task.completed;
    return `<article class="task-card ${task.completed?"done":""}">
      <button class="check-task" data-action="toggle" data-id="${task.id}" aria-label="Mark task ${task.completed?"incomplete":"complete"}">${task.completed?"✓":""}</button>
      <div class="task-info">
        <p class="task-title">${escapeHTML(task.title)}</p>
        ${task.description?`<p class="task-description">${escapeHTML(task.description)}</p>`:""}
        <div class="task-meta"><span class="tag">${escapeHTML(task.category)}</span><span class="priority ${task.priority}">${task.priority} priority</span><span class="due-label ${overdue?"overdue":""}">${task.due?`${overdue?"Overdue · ":"Due "}${formatDate(task.due)}`:"No due date"}</span></div>
      </div>
      <div class="task-actions"><button class="icon-button" data-action="edit" data-id="${task.id}" aria-label="Edit task">✎</button><button class="icon-button" data-action="delete" data-id="${task.id}" aria-label="Delete task">×</button></div>
    </article>`;
  }).join("");
  $("emptyState").classList.toggle("show", shown.length === 0);
  taskList.style.display = shown.length ? "grid" : "none";
}
function openModal(task=null) {
  editingId = task ? task.id : null;
  $("modalTitle").textContent = task ? "Edit task" : "Create a task";
  $("saveTask").textContent = task ? "Update task" : "Save task";
  $("taskTitle").value = task?.title || "";
  $("taskDescription").value = task?.description || "";
  $("taskCategory").value = task?.category || "College";
  $("taskPriority").value = task?.priority || "Medium";
  $("taskDue").value = task?.due || "";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden","false");
  $("taskTitle").focus();
}
function closeModal() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden","true");
  form.reset();
  editingId = null;
}
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"),2200);
}
function addOrUpdateTask(event) {
  event.preventDefault();
  const title = $("taskTitle").value.trim();
  if (!title) return;
  const details = {
    title,
    description:$("taskDescription").value.trim(),
    category:$("taskCategory").value,
    priority:$("taskPriority").value,
    due:$("taskDue").value
  };
  if (editingId) {
    tasks = tasks.map(t => t.id === editingId ? {...t,...details} : t);
    toast("Task updated");
  } else {
    tasks.unshift({id:crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),...details,completed:false,createdAt:Date.now()});
    toast("Task added");
  }
  closeModal();
  saveTasks();
}
taskList.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const task = tasks.find(t => t.id === button.dataset.id);
  if (!task) return;
  if (button.dataset.action === "toggle") {
    task.completed = !task.completed;
    toast(task.completed ? "Task completed" : "Task marked as pending");
    saveTasks();
  } else if (button.dataset.action === "edit") openModal(task);
  else if (button.dataset.action === "delete") {
    if (confirm(`Delete "${task.title}"?`)) {
      tasks = tasks.filter(t => t.id !== task.id);
      toast("Task deleted");
      saveTasks();
    }
  }
});
document.querySelectorAll("[data-filter]").forEach(btn => btn.addEventListener("click",() => {
  activeFilter = btn.dataset.filter; activeCategory = null; render();
}));
document.querySelectorAll("[data-category]").forEach(btn => btn.addEventListener("click",() => {
  activeCategory = btn.dataset.category; render();
}));
$("openAdd").addEventListener("click",() => openModal());
$("emptyAdd").addEventListener("click",() => openModal());
$("closeModal").addEventListener("click",closeModal);
$("cancelModal").addEventListener("click",closeModal);
modal.addEventListener("click",e => {if(e.target===modal) closeModal();});
document.addEventListener("keydown",e => {if(e.key==="Escape") closeModal();});
form.addEventListener("submit",addOrUpdateTask);
["searchInput","priorityFilter","sortSelect"].forEach(id => $(id).addEventListener("input",render));
$("dateLine").textContent = new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"});
const hour = new Date().getHours();
$("greeting").textContent = hour < 12 ? "Good morning. Let's get things done." : hour < 17 ? "Good afternoon. Let's get things done." : "Good evening. Let's get things done.";
render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .then(() => {
        console.log("FocusFlow offline support enabled!");
      })
      .catch((error) => {
        console.error("Service worker registration failed:", error);
      });
  });
}

