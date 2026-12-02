// -----------------------------------------------------------------------------
// The Remember The Milk account device.
//
// One device per linked account, keyed on the RTM user id (never on the
// username, which the user can change): its features carry the figures that
// matter in a scene condition or on a dashboard — incomplete tasks, due today,
// overdue — and the name of the next task.
//
// Feature keys are forever: renaming one orphans its history.
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';

export const ACCOUNT_DEVICE_TYPE = 'account';

export const ACCOUNT_FEATURES = {
  INCOMPLETE: 'incomplete',
  DUE_TODAY: 'due-today',
  OVERDUE: 'overdue',
  NEXT_TASK: 'next-task',
};

// What the text feature reads when nothing is left to do: Gladys stores a
// state text, an empty one would look like a missing value.
export const NO_TASK_TEXT = '-';

// Upper bound of the counters: far above any real task list.
const MAX_TASKS = 100000;

/** The ids of the account device, from the RTM user id. */
export function accountIds(gladys, user) {
  return gladys.externalIds(ACCOUNT_DEVICE_TYPE, String(user.id));
}

function counter(ids, key, name) {
  return {
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
    min: 0,
    max: MAX_TASKS,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  };
}

/** Discovery payload of the account device. */
export function buildAccountDevice(gladys, user) {
  const ids = accountIds(gladys, user);
  const label = user.fullname || user.username || String(user.id);
  return {
    name: `Remember The Milk (${label})`,
    external_id: ids.device,
    // The integration refreshes the tasks on its own timer (several devices
    // or none may exist, the scene triggers must fire anyway): Gladys never
    // polls this device.
    should_poll: false,
    params: [{ name: 'username', value: user.username ?? '' }],
    features: [
      counter(ids, ACCOUNT_FEATURES.INCOMPLETE, 'Incomplete tasks'),
      counter(ids, ACCOUNT_FEATURES.DUE_TODAY, 'Tasks due today'),
      counter(ids, ACCOUNT_FEATURES.OVERDUE, 'Overdue tasks'),
      {
        name: 'Next task',
        external_id: ids.feature(ACCOUNT_FEATURES.NEXT_TASK),
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
        min: 0,
        max: 0,
        read_only: true,
        has_feedback: false,
        keep_history: false,
      },
    ],
  };
}

/** The states of the account device, in the publishStates format. */
export function accountStates(gladys, user, summary) {
  const ids = accountIds(gladys, user);
  return [
    {
      device_feature_external_id: ids.feature(ACCOUNT_FEATURES.INCOMPLETE),
      state: summary.incomplete,
    },
    {
      device_feature_external_id: ids.feature(ACCOUNT_FEATURES.DUE_TODAY),
      state: summary.due_today,
    },
    { device_feature_external_id: ids.feature(ACCOUNT_FEATURES.OVERDUE), state: summary.overdue },
    {
      device_feature_external_id: ids.feature(ACCOUNT_FEATURES.NEXT_TASK),
      text: summary.next ? summary.next.name : NO_TASK_TEXT,
    },
  ];
}
