/* ─────────────────────────────────────────────
   TODO · Bento Dark
   Single-file vanilla JS, localStorage 영속화
   ───────────────────────────────────────────── */

const STORAGE_KEY = 'todo.bento.v1';
const THEME_KEY   = 'todo.bento.theme';   // ⚠️ index.html head의 inline 스크립트와 동일해야 함

const CATEGORY_COLORS = {
  '개발':   '#22d3ee',
  '디자인': '#ec4899',
  '업무':   '#eab308',
  '개인':   '#22c55e',
  '학습':   '#a855f7',
};
const PRIORITY_COLORS = {
  '긴급': '#ef4444',
  '보통': '#eab308',
  '낮음': '#6b7280',
};

const DEFAULT_DRAFT = { category: '개발', priority: '보통' };

/* ── state ─────────────────────────────────── */
const state = {
  todos: [],
  filter: 'all',                       // 'all' | 'active' | 'done'
  draft: { ...DEFAULT_DRAFT },
};

/* ── dom refs ─────────────────────────────── */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const form        = $('#todoForm');
const input       = $('#todoInput');
const listEl      = $('#todoList');
const emptyEl     = $('#emptyState');
const captionEl   = $('#listCaption');
const ringFg      = $('#ringFg');
const progressNum = $('#progressNum');
const todayLabel  = $('#todayLabel');

/* ── init ─────────────────────────────────── */
function init() {
  load();
  bindForm();
  bindChips();
  bindFilters();
  bindTheme();
  setTodayLabel();
  render();
}

/* ── theme · 클릭 위치 원형 reveal ───────────── */
function getCurrentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}
function applyTheme(theme) {
  if (theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}
function toggleTheme(e) {
  const next = getCurrentTheme() === 'light' ? 'dark' : 'light';
  try { localStorage.setItem(THEME_KEY, next); } catch (_) {}

  const prefersReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const supportsVT    = typeof document.startViewTransition === 'function';

  // fallback: 즉시 적용 (CSS transition이 부드럽게 마무리)
  if (!supportsVT || prefersReduce) {
    applyTheme(next);
    return;
  }

  // 클릭 좌표 → 화면 모서리까지의 최대 반지름 계산
  const x = e?.clientX ?? window.innerWidth - 40;
  const y = e?.clientY ?? 40;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth  - x),
    Math.max(y, window.innerHeight - y)
  );

  const transition = document.startViewTransition(() => applyTheme(next));
  transition.ready.then(() => {
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${endRadius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: 520,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        pseudoElement: '::view-transition-new(root)',
      }
    );
  });
}
function bindTheme() {
  const btn = $('#themeToggle');
  if (!btn) return;
  btn.addEventListener('click', toggleTheme);

  // 저장된 선택이 없을 때만 OS 테마 변경 따라가기
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener?.('change', (ev) => {
    if (localStorage.getItem(THEME_KEY)) return;
    applyTheme(ev.matches ? 'dark' : 'light');
  });
}

function setTodayLabel() {
  const d = new Date();
  const wd = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  todayLabel.textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 (${wd})`;
}

/* ── storage ───────────────────────────────── */
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.todos)) state.todos = parsed.todos;
  } catch { /* ignore */ }
}
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ todos: state.todos }));
}

/* ── form ──────────────────────────────────── */
function bindForm() {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    addTodo(text, state.draft.category, state.draft.priority);
    input.value = '';
    input.focus();
  });
}

/* ── chips (category / priority) ───────────── */
function bindChips() {
  $$('.chip-group').forEach((group) => {
    const key = group.dataset.group;          // 'category' | 'priority'
    const initial = state.draft[key];
    group.querySelectorAll('.chip').forEach((chip) => {
      if (chip.dataset.value === initial) chip.classList.add('is-active');
      chip.addEventListener('click', () => {
        group.querySelectorAll('.chip').forEach(c => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        state.draft[key] = chip.dataset.value;
      });
    });
  });
}

/* ── filters ──────────────────────────────── */
function bindFilters() {
  $$('.pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      state.filter = pill.dataset.filter;
      $$('.pill').forEach(p => {
        const active = p === pill;
        p.classList.toggle('is-active', active);
        p.setAttribute('aria-selected', String(active));
      });
      render();
    });
  });
}

/* ── mutations ────────────────────────────── */
function addTodo(text, category, priority) {
  state.todos.unshift({
    id: cryptoRandomId(),
    text,
    category,
    priority,
    done: false,
    createdAt: Date.now(),
  });
  save();
  render();
}
function toggleTodo(id) {
  const t = state.todos.find(x => x.id === id);
  if (!t) return;
  t.done = !t.done;
  save();
  render();
}
function deleteTodo(id) {
  // 항목 DOM 먼저 애니메이션, 끝나면 state에서 제거
  const li = listEl.querySelector(`[data-id="${id}"]`);
  if (!li) {
    state.todos = state.todos.filter(t => t.id !== id);
    save(); render();
    return;
  }
  li.classList.add('is-removing');
  li.addEventListener('animationend', () => {
    state.todos = state.todos.filter(t => t.id !== id);
    save();
    render();
  }, { once: true });
}

/* ── render ───────────────────────────────── */
function render() {
  renderList();
  renderStats();
  renderCaption();
}

function visibleTodos() {
  switch (state.filter) {
    case 'active': return state.todos.filter(t => !t.done);
    case 'done':   return state.todos.filter(t => t.done);
    default:       return state.todos;
  }
}

function renderList() {
  const items = visibleTodos();
  listEl.innerHTML = '';
  items.forEach((t) => listEl.appendChild(itemEl(t)));
  emptyEl.classList.toggle('is-visible', items.length === 0);
}

function itemEl(t) {
  const li = document.createElement('li');
  li.className = 'todo-item' + (t.done ? ' is-done' : '');
  li.dataset.id = t.id;
  li.style.setProperty('--cat-color', CATEGORY_COLORS[t.category] || '#6b7280');
  li.style.setProperty('--pri-color', PRIORITY_COLORS[t.priority] || '#6b7280');

  // ── checkbox
  const check = document.createElement('button');
  check.type = 'button';
  check.className = 'tcheck';
  check.setAttribute('aria-label', t.done ? '완료 해제' : '완료 표시');
  check.innerHTML = `
    <svg viewBox="0 0 24 24"><polyline points="4 12 10 18 20 6"></polyline></svg>
  `;
  check.addEventListener('click', () => toggleTodo(t.id));

  // ── body
  const body = document.createElement('div');
  body.className = 'tbody';

  const text = document.createElement('div');
  text.innerHTML = `<span class="ttext"></span>`;
  text.querySelector('.ttext').textContent = t.text;

  const meta = document.createElement('div');
  meta.className = 'tmeta';
  meta.innerHTML = `
    <span class="tag cat"><span class="dot"></span>${escapeHtml(t.category)}</span>
    <span class="tag pri"><span class="dot"></span>${escapeHtml(t.priority)}</span>
  `;

  body.append(text, meta);

  // ── delete
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'tdelete';
  del.setAttribute('aria-label', '삭제');
  del.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14"></path>
    </svg>
  `;
  del.addEventListener('click', () => deleteTodo(t.id));

  li.append(check, body, del);
  return li;
}

function renderStats() {
  const total  = state.todos.length;
  const done   = state.todos.filter(t => t.done).length;
  const active = total - done;
  const pct    = total === 0 ? 0 : Math.round((done / total) * 100);

  // numbers
  $('[data-stat="total"]').textContent  = total;
  $('[data-stat="active"]').textContent = active;
  $('[data-stat="done"]').textContent   = done;

  // filter pill counts
  $('[data-count="all"]').textContent    = total;
  $('[data-count="active"]').textContent = active;
  $('[data-count="done"]').textContent   = done;

  // ring
  progressNum.textContent = pct + '%';
  const circumference = 326.7; // 2π·52
  const offset = circumference * (1 - pct / 100);
  ringFg.style.strokeDashoffset = offset;
}

function renderCaption() {
  const map = { all: '전체', active: '진행중', done: '완료' };
  captionEl.textContent = map[state.filter];
}

/* ── utils ────────────────────────────────── */
function cryptoRandomId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return 't_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

document.addEventListener('DOMContentLoaded', init);
