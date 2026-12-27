// -----------------------------------------------------------------------------
// Pure helpers over the Remember The Milk tasks: flatten the API answer, sort,
// count, and tell what is due. No I/O here, so every rule is unit-tested.
//
// "Today" is the user's day in their RTM timezone (rtm.settings.getList), not
// the container's: a task without a time is due on a calendar date, which RTM
// sends as the midnight of that date in the user's timezone, converted to UTC.
// -----------------------------------------------------------------------------

import { asArray } from './client.js';
import { dateFormatter } from '../dateFormatter.js';

/** RTM priorities: 1 (high) to 3 (low), 0 for none ('N' in the API). */
export const PRIORITIES = { NONE: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

/**
 * Stable identifier of a task: `<taskseries id>/<task id>`. The list id is
 * left out on purpose: moving a task to another list keeps its identity.
 */
export function taskKey(taskseriesId, taskId) {
  return `${taskseriesId}/${taskId}`;
}

function parsePriority(raw) {
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 && value <= 3 ? value : PRIORITIES.NONE;
}

/**
 * Flatten the `tasks.list` entries of rtm.tasks.getList (or the `list` of a
 * write method) into one object per task.
 * @param {object[]} rawLists
 * @param {Map<string, string>} [listNames] list id -> list name
 */
export function flattenTasks(rawLists, listNames = new Map()) {
  const tasks = [];
  for (const list of asArray(rawLists)) {
    for (const series of asArray(list.taskseries)) {
      for (const task of asArray(series.task)) {
        if (task.deleted) {
          continue;
        }
        tasks.push({
          key: taskKey(series.id, task.id),
          list_id: String(list.id),
          taskseries_id: String(series.id),
          task_id: String(task.id),
          name: series.name ?? '',
          list_name: listNames.get(String(list.id)) ?? '',
          due: task.due || null,
          has_due_time: task.has_due_time === '1' || task.has_due_time === 1,
          priority: parsePriority(task.priority),
          completed: task.completed || null,
        });
      }
    }
  }
  return tasks;
}

/** A Date as `YYYY-MM-DD` in a timezone (UTC when the name is unknown). */
export function localDate(date, timeZone) {
  const instant = date instanceof Date ? date : new Date(date);
  let format;
  try {
    format = dateFormatter('en-CA', { timeZone, dateStyle: 'short' });
  } catch {
    format = dateFormatter('en-CA', { timeZone: 'UTC', dateStyle: 'short' });
  }
  return format.format(instant);
}

/** Due date of a task in the user's day (`YYYY-MM-DD`), or null. */
export function dueDate(task, timeZone) {
  return task.due ? localDate(task.due, timeZone) : null;
}

/** The due moment has come: the time passed, or the date is today or before. */
export function isDue(task, now, timeZone) {
  if (!task.due || task.completed) {
    return false;
  }
  if (task.has_due_time) {
    return new Date(task.due).getTime() <= now.getTime();
  }
  return dueDate(task, timeZone) <= localDate(now, timeZone);
}

/** Late: the time passed, or the date is before today. */
export function isOverdue(task, now, timeZone) {
  if (!task.due || task.completed) {
    return false;
  }
  if (task.has_due_time) {
    return new Date(task.due).getTime() < now.getTime();
  }
  return dueDate(task, timeZone) < localDate(now, timeZone);
}

export function isDueToday(task, now, timeZone) {
  return (
    Boolean(task.due) && !task.completed && dueDate(task, timeZone) === localDate(now, timeZone)
  );
}

/** Due first (earliest first), then by priority (high first), then by name. */
export function sortTasks(tasks) {
  const rank = (priority) => (priority === PRIORITIES.NONE ? 4 : priority);
  return [...tasks].sort((a, b) => {
    if (a.due !== b.due) {
      if (!a.due) return 1;
      if (!b.due) return -1;
      const diff = new Date(a.due).getTime() - new Date(b.due).getTime();
      if (diff !== 0) return diff;
    }
    if (a.priority !== b.priority) {
      return rank(a.priority) - rank(b.priority);
    }
    return a.name.localeCompare(b.name);
  });
}

/**
 * The figures the device publishes and the widget shows, over the incomplete
 * tasks.
 */
export function summarize(tasks, now, timeZone) {
  const incomplete = sortTasks(tasks.filter((task) => !task.completed));
  return {
    incomplete: incomplete.length,
    due_today: incomplete.filter((task) => isDueToday(task, now, timeZone)).length,
    overdue: incomplete.filter((task) => isOverdue(task, now, timeZone)).length,
    next: incomplete[0] ?? null,
  };
}

/** Find a task by its key (`<taskseries>/<task>`) or, case-insensitively, by name. */
export function findTask(tasks, { id, name }) {
  if (id) {
    const byKey = tasks.find((task) => task.key === id);
    if (byKey) return byKey;
  }
  if (name) {
    const wanted = name.trim().toLowerCase();
    return sortTasks(tasks).find((task) => task.name.trim().toLowerCase() === wanted);
  }
  return undefined;
}
