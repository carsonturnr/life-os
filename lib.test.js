const test = require('node:test');
const assert = require('node:assert');
const { todayISO, todaySections, groupByProject, render } = require('./lib');

const issue = (id, o = {}) => ({
  identifier: id, title: id, url: 'https://linear.app/x', dueDate: null, priority: 0,
  updatedAt: '2026-12-01T00:00:00Z', state: { name: 'Todo', type: 'unstarted' },
  project: null, team: { name: 'Carson' }, labels: { nodes: [] }, ...o,
});

test('today uses New York time', () => {
  assert.strictEqual(todayISO(new Date('2026-12-05T03:00:00Z')), '2026-12-04');
});

test('today sections bucket each issue once', () => {
  const s = Object.fromEntries(todaySections([
    issue('late', { dueDate: '2026-12-01' }),
    issue('now', { dueDate: '2026-12-04' }),
    issue('wip', { state: { name: 'In Progress', type: 'started' } }),
    issue('soon', { dueDate: '2026-12-10' }),
    issue('far', { dueDate: '2027-03-15' }),
  ], '2026-12-04'));
  assert.deepStrictEqual(
    Object.values(s).map((l) => l.map((i) => i.identifier)),
    [['late'], ['now'], ['wip'], ['soon']],
  );
});

test('groups by project, falls back to team, sorts by priority with none last', () => {
  const g = groupByProject([
    issue('a', { project: { name: 'Prep' }, priority: 0 }),
    issue('b', { project: { name: 'Prep' }, priority: 1 }),
    issue('j', { team: { name: 'Job Search' } }),
  ], 'priority');
  const prep = g.find(([n]) => n === 'Prep')[1];
  assert.deepStrictEqual(prep.map((i) => i.identifier), ['b', 'a']);
  assert.ok(g.some(([n]) => n === 'Job Search'));
});

test('render escapes titles', () => {
  const html = render([issue('x', { title: '<script>', dueDate: '2026-12-04' })], { now: new Date('2026-12-04T15:00:00Z') });
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});
