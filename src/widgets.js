// -----------------------------------------------------------------------------
// Dashboard widgets (SDK v0.14+, Gladys 5.1+).
//
// The `tasks` widget shows the counters, the next tasks of the account (all
// lists, or the one named in the widget settings) and two buttons: add a task
// (a form behind the tap) and refresh. The content is DECLARATIVE: the core
// renders it with its own theme and translations.
//
// Each entry of WIDGETS is keyed by the widget `key` and exposes:
//   - get(service, { settings, language, units }): the content;
//   - action(service, { actionKey, params, settings, values }): a tapped button.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { dueDate } from './rtm/tasks.js';
import { NOT_LINKED, REFRESHED, shorten, taskAdded } from './messages.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const TASKS_WIDGET = 'tasks';

export const TASKS_WIDGET_ACTIONS = { ADD_TASK: 'add_task', REFRESH: 'refresh' };

// Content budget of a `list` card-list.
const MAX_ITEMS = 8;
// Options of the list select of the "Add a task" form.
const MAX_LIST_OPTIONS = 20;

const PRIORITY_BADGES = {
  1: { text: '!1', color: WIDGET_COLORS.DANGER },
  2: { text: '!2', color: WIDGET_COLORS.WARNING },
  3: { text: '!3', color: WIDGET_COLORS.INFO },
};

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The incomplete tasks the widget shows, filtered on the `list` setting. */
function visibleTasks(service, settings) {
  const list = typeof settings?.list === 'string' ? settings.list.trim() : '';
  return list ? service.tasks.filter((task) => sameName(task.list_name, list)) : service.tasks;
}

function taskItem(service, task) {
  const item = {
    title: shorten(task.name || '?', 60),
    // A task with a time keeps its instant; a task due on a date shows the
    // date of the user's day.
    ...(task.due ? { date: task.has_due_time ? task.due : dueDate(task, service.timezone) } : {}),
  };
  if (task.list_name) {
    item.subtitle = shorten(task.list_name, 60);
  }
  if (PRIORITY_BADGES[task.priority]) {
    item.badge = PRIORITY_BADGES[task.priority];
  }
  return item;
}

/** The lists a task can be added to: no smart list, no archived one. */
function writableLists(service) {
  return [...service.lists.entries()]
    .filter(([, name]) => Boolean(name))
    .filter(([id]) => !service.smartLists?.has(id))
    .slice(0, MAX_LIST_OPTIONS)
    .map(([, name]) => ({ value: name, label: { en: shorten(name, 40) } }));
}

function addTaskButton(service, settings) {
  const fields = [
    {
      key: 'name',
      type: 'string',
      required: true,
      label: { en: 'Task', fr: 'Tâche', de: 'Aufgabe', es: 'Tarea' },
      placeholder: {
        en: 'Buy milk tomorrow !1',
        fr: 'Acheter du lait demain !1',
        de: 'Milch kaufen morgen !1',
        es: 'Comprar leche mañana !1',
      },
    },
  ];
  const options = writableLists(service);
  if (options.length > 0) {
    const preferred = options.find((option) => sameName(option.value, settings?.list ?? ''));
    fields.push({
      key: 'list',
      type: 'select',
      required: false,
      label: { en: 'List', fr: 'Liste', de: 'Liste', es: 'Lista' },
      options,
      ...(preferred ? { default: preferred.value } : {}),
    });
  }
  return {
    type: 'button',
    label: {
      en: 'Add a task',
      fr: 'Ajouter une tâche',
      de: 'Aufgabe hinzufügen',
      es: 'Añadir tarea',
    },
    icon: 'plus',
    style: 'primary',
    action: { key: TASKS_WIDGET_ACTIONS.ADD_TASK, fields },
  };
}

export const WIDGETS = {
  [TASKS_WIDGET]: {
    async get(service, { settings }) {
      logger.debug(`onWidgetGet <- ${TASKS_WIDGET}`);
      if (!service.linked) {
        return {
          ttl_seconds: 60,
          components: [{ type: 'text', variant: 'body', text: NOT_LINKED }],
        };
      }
      const { incomplete, due_today, overdue } = service.summary;
      const tasks = visibleTasks(service, settings);
      const components = [
        {
          type: 'value',
          label: { en: 'To do', fr: 'À faire', de: 'Offen', es: 'Pendientes' },
          icon: 'check-square',
          value: incomplete,
        },
        {
          type: 'value',
          label: { en: 'Due today', fr: "Pour aujourd'hui", de: 'Heute fällig', es: 'Para hoy' },
          icon: 'calendar',
          value: due_today,
          color: due_today > 0 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
        },
        {
          type: 'value',
          label: { en: 'Overdue', fr: 'En retard', de: 'Überfällig', es: 'Atrasadas' },
          icon: 'alert-circle',
          value: overdue,
          color: overdue > 0 ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
        },
      ];
      if (tasks.length > 0) {
        components.push({
          type: 'card-list',
          display: 'list',
          items: tasks.slice(0, MAX_ITEMS).map((task) => taskItem(service, task)),
        });
      } else {
        components.push({
          type: 'text',
          variant: 'caption',
          text: {
            en: 'Nothing left to do.',
            fr: 'Plus rien à faire.',
            de: 'Nichts mehr zu tun.',
            es: 'No queda nada por hacer.',
          },
        });
      }
      components.push(addTaskButton(service, settings), {
        type: 'button',
        label: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: TASKS_WIDGET_ACTIONS.REFRESH },
      });
      // The service nudges the widget whenever the figures change: the TTL
      // only bounds how stale a "due today" can get across midnight.
      return { ttl_seconds: 300, components };
    },

    // Resolve an optional toast (≤ 200 characters). After a successful action
    // the core drops the cached content and every open dashboard refetches it.
    async action(service, { actionKey, values }) {
      logger.info(`onWidgetAction <- ${TASKS_WIDGET}.${actionKey}`);
      if (actionKey === TASKS_WIDGET_ACTIONS.ADD_TASK) {
        if (!values) {
          // An older core drops the form and relays the tap alone.
          throw new Error('This Gladys version does not support widget forms: update Gladys.');
        }
        const { task } = await service.createTask({ name: values.name, list: values.list });
        const toast = taskAdded(shorten(task.name, 120));
        return toast;
      }
      if (actionKey === TASKS_WIDGET_ACTIONS.REFRESH) {
        service.assertLinked();
        await service.refresh();
        return REFRESHED;
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Freshness nudge: ask the core to re-pull every widget now. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
