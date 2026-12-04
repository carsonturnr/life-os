// Pure logic for the Today page: no network, so it can be tested with fixtures.

// shortcut: "today" is fixed to New York time, change it here if Carson moves.
const TZ = 'America/New_York';
const STATUS_ORDER = { started: 0, unstarted: 1, backlog: 2, triage: 3 };
const SORTS = {
  due: 'Due date',
  priority: 'Urgency',
  status: 'Status',
  updated: 'Recently updated',
};

const todayISO = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: TZ });

function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Linear priority: 1 urgent … 4 low, 0 none. None sorts last.
const prio = (i) => (i.priority === 0 ? 5 : i.priority);
const due = (i) => i.dueDate || '9999-12-31';
const byDue = (a, b) => due(a).localeCompare(due(b)) || prio(a) - prio(b);

const comparators = {
  due: byDue,
  priority: (a, b) => prio(a) - prio(b) || byDue(a, b),
  status: (a, b) => (STATUS_ORDER[a.state.type] ?? 9) - (STATUS_ORDER[b.state.type] ?? 9) || byDue(a, b),
  updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
};

function todaySections(issues, today) {
  const week = addDays(today, 7);
  const overdue = [], dueToday = [], inProgress = [], upcoming = [];
  for (const i of issues) {
    if (i.dueDate && i.dueDate < today) overdue.push(i);
    else if (i.dueDate === today) dueToday.push(i);
    else if (i.state.type === 'started') inProgress.push(i);
    else if (i.dueDate && i.dueDate <= week) upcoming.push(i);
  }
  return [
    ['Overdue', overdue],
    ['Due today', dueToday],
    ['In progress', inProgress],
    ['Next 7 days', upcoming],
  ].map(([title, list]) => [title, list.sort(byDue)]);
}

function groupByProject(issues, sort) {
  const cmp = comparators[sort] || comparators.due;
  const groups = new Map();
  for (const i of issues) {
    const key = i.project?.name || i.team.name; // Job Search issues have no project
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
  }
  return [...groups]
    .map(([name, list]) => [name, list.sort(cmp)])
    .sort(([a, x], [b, y]) => due(x.slice().sort(byDue)[0]).localeCompare(due(y.slice().sort(byDue)[0])) || a.localeCompare(b));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function fmtDue(d, today) {
  if (!d) return '';
  const label = new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const cls = d < today ? 'late' : d === today ? 'now' : '';
  return `<span class="due ${cls}">${label}</span>`;
}

function row(i, today, showGroup) {
  const labels = i.labels.nodes.map((l) => `<span class="tag">${esc(l.name)}</span>`).join('');
  const group = showGroup ? `<span class="group">${esc(i.project?.name || i.team.name)}</span>` : '';
  return `<li class="p${i.priority}">
  <a href="${esc(i.url)}" target="_blank" rel="noopener"><span class="id">${esc(i.identifier)}</span> ${esc(i.title)}</a>
  <span class="meta">${group}<span class="state ${esc(i.state.type)}">${esc(i.state.name)}</span>${labels}${fmtDue(i.dueDate, today)}</span>
</li>`;
}

function render(issues, { view = 'today', sort = 'due', now = new Date() } = {}) {
  const today = todayISO(now);
  let body;
  if (view === 'projects') {
    const sortLinks = Object.entries(SORTS)
      .map(([k, v]) => `<a href="?view=projects&sort=${k}" class="${k === sort ? 'on' : ''}">${v}</a>`)
      .join('');
    body = `<nav class="sorts">Sort: ${sortLinks}</nav>` +
      groupByProject(issues, sort)
        .map(([name, list]) => `<details ${list.length > 15 ? '' : 'open'}><summary>${esc(name)} <span class="count">${list.length}</span></summary><ul>${list.map((i) => row(i, today, false)).join('')}</ul></details>`)
        .join('');
  } else {
    body = todaySections(issues, today)
      .map(([title, list]) => `<section><h2>${title} <span class="count">${list.length}</span></h2>${list.length ? `<ul>${list.map((i) => row(i, today, true)).join('')}</ul>` : '<p class="empty">Nothing here.</p>'}</section>`)
      .join('');
  }
  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: TZ });
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Today</title><style>${CSS}</style></head>
<body><main>
<header><h1>${dateLabel}</h1>
<nav class="tabs"><a href="?view=today" class="${view === 'today' ? 'on' : ''}">Today</a><a href="?view=projects&sort=${esc(sort)}" class="${view === 'projects' ? 'on' : ''}">By project</a></nav></header>
${body}
</main></body></html>`;
}

const CSS = `
:root{color-scheme:light dark;--bg:#fafaf9;--fg:#1c1917;--mute:#78716c;--line:#e7e5e4;--card:#fff;--late:#dc2626;--now:#d97706;--accent:#4f46e5}
@media (prefers-color-scheme:dark){:root{--bg:#111110;--fg:#e7e5e4;--mute:#a8a29e;--line:#292524;--card:#1c1b1a;--late:#f87171;--now:#fbbf24;--accent:#818cf8}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:32px 16px 64px}
header{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:24px}
h1{font-size:22px;margin:0}h2{font-size:14px;margin:28px 0 8px;color:var(--mute);font-weight:600}
nav a{color:var(--mute);text-decoration:none;padding:4px 10px;border-radius:6px}nav a.on{background:var(--card);color:var(--fg);box-shadow:0 0 0 1px var(--line)}
nav a:focus-visible,li a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.sorts{font-size:13px;color:var(--mute);margin-bottom:12px}
ul{list-style:none;margin:0;padding:0;background:var(--card);border:1px solid var(--line);border-radius:10px}
li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;padding:10px 14px;border-top:1px solid var(--line);border-left:3px solid transparent}
li:first-child{border-top:0}li.p1{border-left-color:var(--late)}li.p2{border-left-color:var(--now)}
li a{color:inherit;text-decoration:none;flex:1 1 300px}li a:hover{text-decoration:underline}
.id{color:var(--mute);font-size:12px;font-variant-numeric:tabular-nums;margin-right:4px}
.meta{display:flex;gap:8px;align-items:center;font-size:12px;color:var(--mute)}
.tag{border:1px solid var(--line);border-radius:4px;padding:0 5px}
.state.started{color:var(--accent)}.due.late{color:var(--late);font-weight:600}.due.now{color:var(--now);font-weight:600}
.count{color:var(--mute);font-weight:400}.empty{color:var(--mute);font-size:13px;margin:0}
details{margin-bottom:12px}summary{cursor:pointer;font-weight:600;padding:6px 0}`;

module.exports = { todayISO, todaySections, groupByProject, render, esc };
