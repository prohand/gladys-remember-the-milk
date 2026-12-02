import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRIORITIES,
  dueDate,
  findTask,
  flattenTasks,
  isDue,
  isDueToday,
  isOverdue,
  localDate,
  sortTasks,
  summarize,
} from '../src/rtm/tasks.js';

const TZ = 'Europe/Paris';
// A task due on 2026-12-02 (no time): RTM sends the Paris midnight in UTC.
const DATE_ONLY = '2026-12-01T23:00:00Z';

const task = (overrides) => ({
  key: 's/t',
  list_id: '1',
  taskseries_id: 's',
  task_id: 't',
  name: 'Task',
  list_name: 'Inbox',
  due: null,
  has_due_time: false,
  priority: PRIORITIES.NONE,
  completed: null,
  ...overrides,
});

test('flattenTasks reads the API shapes, one object per task', () => {
  const tasks = flattenTasks(
    [
      {
        id: '2',
        taskseries: {
          id: '10',
          name: 'Buy milk',
          task: { id: '11', due: DATE_ONLY, has_due_time: '0', priority: '1', completed: '' },
        },
      },
      {
        id: '1',
        taskseries: [
          { id: '20', name: 'Gone', task: [{ id: '21', deleted: '2026-12-01T10:00:00Z' }] },
          { id: '30', name: 'Call', task: [{ id: '31', due: '', priority: 'N' }] },
        ],
      },
    ],
    new Map([['2', 'Shopping']]),
  );
  assert.deepEqual(
    tasks.map((t) => [t.key, t.name, t.list_name, t.priority, t.due]),
    [
      ['10/11', 'Buy milk', 'Shopping', 1, DATE_ONLY],
      ['30/31', 'Call', '', 0, null],
    ],
  );
});

test('localDate tells the day in the user timezone, UTC for an unknown one', () => {
  assert.equal(localDate(DATE_ONLY, TZ), '2026-12-02');
  assert.equal(localDate(DATE_ONLY, 'UTC'), '2026-12-01');
  assert.equal(localDate(DATE_ONLY, 'Not/AZone'), '2026-12-01');
  assert.equal(dueDate(task({ due: DATE_ONLY }), TZ), '2026-12-02');
});

test('a task due on a date is due from the start of that day, late the next one', () => {
  const t = task({ due: DATE_ONLY });
  const eveBefore = new Date('2026-12-01T22:30:00Z'); // 23:30 in Paris, on the 1st
  const morning = new Date('2026-12-02T07:00:00Z');
  const nextDay = new Date('2026-12-02T23:30:00Z'); // 00:30 in Paris, on the 3rd
  assert.equal(isDue(t, eveBefore, TZ), false);
  assert.equal(isDue(t, morning, TZ), true);
  assert.equal(isDueToday(t, morning, TZ), true);
  assert.equal(isOverdue(t, morning, TZ), false);
  assert.equal(isOverdue(t, nextDay, TZ), true);
});

test('a task due at a time is due at that time', () => {
  const t = task({ due: '2026-12-02T15:00:00Z', has_due_time: true });
  assert.equal(isDue(t, new Date('2026-12-02T14:59:00Z'), TZ), false);
  assert.equal(isDue(t, new Date('2026-12-02T15:00:00Z'), TZ), true);
  assert.equal(isOverdue(t, new Date('2026-12-02T15:01:00Z'), TZ), true);
});

test('a task without due date or completed is never due', () => {
  const now = new Date('2026-12-05T00:00:00Z');
  assert.equal(isDue(task({}), now, TZ), false);
  assert.equal(isDue(task({ due: DATE_ONLY, completed: '2026-12-02T08:00:00Z' }), now, TZ), false);
  assert.equal(isOverdue(task({}), now, TZ), false);
});

test('sortTasks puts the earliest due first, then the highest priority, then the name', () => {
  const sorted = sortTasks([
    task({ key: 'a', name: 'No due, low', priority: 3 }),
    task({ key: 'b', name: 'No due, none' }),
    task({ key: 'c', name: 'Later', due: '2026-12-10T10:00:00Z' }),
    task({ key: 'd', name: 'Sooner', due: '2026-12-03T10:00:00Z' }),
    task({ key: 'e', name: 'No due, high', priority: 1 }),
  ]);
  assert.deepEqual(
    sorted.map((t) => t.key),
    ['d', 'c', 'e', 'a', 'b'],
  );
});

test('summarize counts the incomplete, due today and overdue tasks', () => {
  const now = new Date('2026-12-02T10:00:00Z');
  const summary = summarize(
    [
      task({ key: 'today', name: 'Today', due: DATE_ONLY }),
      task({ key: 'late', name: 'Late', due: '2026-11-30T23:00:00Z' }),
      task({ key: 'none', name: 'Someday' }),
      task({ key: 'done', name: 'Done', due: DATE_ONLY, completed: '2026-12-02T08:00:00Z' }),
    ],
    now,
    TZ,
  );
  assert.equal(summary.incomplete, 3);
  assert.equal(summary.due_today, 1);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.next.key, 'late');
});

test('findTask matches the key first, then the name without case', () => {
  const tasks = [task({ key: '1/1', name: 'Buy milk' }), task({ key: '2/2', name: 'Call mom' })];
  assert.equal(findTask(tasks, { id: '2/2' }).name, 'Call mom');
  assert.equal(findTask(tasks, { name: ' buy MILK ' }).key, '1/1');
  assert.equal(findTask(tasks, { id: 'nope', name: 'Call mom' }).key, '2/2');
  assert.equal(findTask(tasks, { id: 'nope' }), undefined);
  assert.equal(findTask(tasks, {}), undefined);
});
