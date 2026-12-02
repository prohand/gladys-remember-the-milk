// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+).
//
// Each action declared in the manifest `scene_actions` field is handled here,
// keyed by that same `key`; index.js registers every entry with
// `gladys.onSceneAction(key, ...)`. The scene TRIGGERS are fired by the
// refresh (src/service.js).
//
// The rules that matter:
//   - `fields` arrive RESOLVED (scene variables substituted, defaults applied);
//   - resolve the declared `outputs` (scalars only);
//   - a task that matches nothing is not a failure: the output says so and the
//     scene author gates on it (a scene action is never a condition);
//   - the integration's own changes fire no scene event (no loop through a
//     scene bound to `task_added` that adds a task).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async create_task(service, { fields }) {
    logger.info('Scene action create_task');
    const { task, created } = await service.createTask(fields);
    return { task_id: task.key, task_name: task.name, created };
  },

  async complete_task(service, { fields }) {
    logger.info('Scene action complete_task');
    const task = await service.completeTask(fields);
    return { completed: Boolean(task), task_id: task?.key ?? '', task_name: task?.name ?? '' };
  },

  async refresh_tasks(service) {
    logger.info('Scene action refresh_tasks');
    service.assertLinked();
    await service.refresh();
    const { incomplete, due_today, overdue, next } = service.summary;
    return { incomplete, due_today, overdue, next_task: next?.name ?? '' };
  },
};
