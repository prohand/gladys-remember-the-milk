// -----------------------------------------------------------------------------
// The Remember The Milk service: account link, periodic refresh, scene events
// and the task operations behind the scene actions and the widget.
//
// Everything that touches the task snapshot runs through one queue: a refresh
// and an action never interleave, so a task the integration just completed is
// never reported back as "completed elsewhere" by a refresh that started
// before it.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { RtmClient, RtmError, RTM_ERRORS } from './rtm/client.js';
import { flattenTasks, findTask, isDue, sortTasks, summarize } from './rtm/tasks.js';
import { buildDiscoveredDevices, accountIds, accountStates } from './devices/index.js';
import { hasCredentials } from './config.js';
import { STATUS } from './messages.js';
import { TaskIdStore } from './store.js';

const logger = createLogger({ name: 'rtm' });

// Scene trigger keys, as declared in the manifest `scene_triggers`.
export const SCENE_TRIGGERS = {
  TASK_ADDED: 'task_added',
  TASK_COMPLETED: 'task_completed',
  TASK_DUE: 'task_due',
};

// Values of the `priority` filter of the triggers.
export const PRIORITY_VALUES = { 0: 'none', 1: 'high', 2: 'medium', 3: 'low' };

// The incomplete tasks, plus the ones completed lately: a task that left the
// incomplete list is reported as completed only when RTM says so (a deleted
// task just disappears).
export const TASKS_FILTER = 'status:incomplete OR completedWithin:"1 day"';

// How long and how often the account link waits for the browser approval.
export const LINK_WATCH_INTERVAL_MS = 3000;
export const LINK_WATCH_TIMEOUT_MS = 10 * 60 * 1000;

const sameCredentials = (a, b) =>
  a.api_key === b.api_key && a.shared_secret === b.shared_secret && a.auth_token === b.auth_token;

export class RtmService {
  /**
   * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
   * @param {object} [options]
   * @param {typeof fetch} [options.fetch] injected in the tests
   * @param {TaskIdStore} [options.store]
   * @param {() => Date} [options.now]
   * @param {() => void} [options.onChange] called when the snapshot changed (widget nudge)
   */
  constructor(gladys, { fetch, store = new TaskIdStore(), now = () => new Date(), onChange } = {}) {
    this.gladys = gladys;
    this.fetch = fetch;
    this.store = store;
    this.now = now;
    this.onChange = onChange ?? (() => {});
    this.config = null;
    this.client = null;
    this.user = null;
    this.timezone = 'UTC';
    this.lists = new Map();
    // Lists a task cannot be added to (smart or archived ones).
    this.smartLists = new Set();
    this.tasks = [];
    this.summary = summarize([], now(), 'UTC');
    this.lastRefresh = null;
    // null until the first refresh: the first snapshot fires no event.
    this.knownIncomplete = null;
    this.dueNotified = new Set();
    this.refreshTimer = null;
    this.linkTimer = null;
    this.queue = Promise.resolve();
  }

  /** Run `fn` after every queued operation (and before the next ones). */
  serialize(fn) {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => {});
    return run;
  }

  get linked() {
    return Boolean(this.user);
  }

  newClient(authToken) {
    return new RtmClient({
      apiKey: this.config.api_key,
      sharedSecret: this.config.shared_secret,
      authToken,
      fetch: this.fetch,
    });
  }

  // --- Lifecycle -----------------------------------------------------------

  /** (Re)start from a normalized config: check the account, then refresh on a timer. */
  async start(config) {
    this.stop();
    this.config = config;
    this.user = null;
    this.knownIncomplete = null;
    this.dueNotified = new Set();
    this.client = null;
    if (!hasCredentials(config)) {
      await this.gladys.setConnectionStatus(false, STATUS.NEED_CREDENTIALS);
      return;
    }
    if (!config.auth_token) {
      await this.gladys.setConnectionStatus(false, STATUS.NEED_LINK);
      return;
    }
    this.client = this.newClient(config.auth_token);
    this.refreshTimer = setInterval(() => {
      this.tick().catch(() => {});
    }, config.poll_frequency * 1000);
    await this.tick();
  }

  /**
   * Apply a new configuration: restart only when the account changed, so a
   * new refresh interval does not reset the scene events.
   */
  async updateConfig(incoming) {
    let config = incoming;
    // The form save may not carry the internal token: keep it while the API
    // key it was issued for stays the same.
    if (
      !config.auth_token &&
      this.config?.auth_token &&
      this.config.api_key === config.api_key &&
      this.config.shared_secret === config.shared_secret
    ) {
      config = { ...config, auth_token: this.config.auth_token };
    }
    if (this.config && sameCredentials(this.config, config) && this.client) {
      const intervalChanged = this.config.poll_frequency !== config.poll_frequency;
      this.config = config;
      if (intervalChanged) {
        clearInterval(this.refreshTimer);
        this.refreshTimer = setInterval(() => {
          this.tick().catch(() => {});
        }, config.poll_frequency * 1000);
      }
      return;
    }
    await this.start(config);
  }

  stop() {
    clearInterval(this.refreshTimer);
    this.refreshTimer = null;
    this.stopLinkWatch();
  }

  /** One refresh cycle, with the connection status it implies. */
  async tick() {
    try {
      if (!this.user) {
        await this.identify();
      }
      await this.refresh();
      await this.gladys.setConnectionStatus(true);
    } catch (err) {
      await this.reportError(err);
      throw err;
    }
  }

  /** Load the linked user and their timezone, then publish the device. */
  async identify() {
    const user = await this.client.checkToken();
    this.timezone = await this.client.getTimezone();
    this.user = user;
    logger.info(`Linked to the Remember The Milk account ${user.id}`);
    await this.publishDevices();
  }

  async reportError(err) {
    if (err instanceof RtmError && err.code === RTM_ERRORS.INVALID_TOKEN) {
      logger.warn('Remember The Milk refused the token: the account must be linked again');
      this.stop();
      await this.gladys.setConnectionStatus(false, STATUS.REVOKED).catch(() => {});
      return;
    }
    logger.error(`Remember The Milk refresh failed: ${err.message}`);
    await this.gladys.setConnectionStatus(false, STATUS.UNREACHABLE).catch(() => {});
  }

  async publishDevices() {
    await this.gladys.publishDiscoveredDevices(buildDiscoveredDevices(this.gladys, this.user));
  }

  // --- Account link (manifest `account_link` field) -------------------------

  /**
   * The user clicked "Connect": get a frob, resolve the page where they
   * approve the access, and watch for the approval in the background.
   */
  async startLink(config) {
    this.config = config;
    if (!hasCredentials(config)) {
      throw new Error('Enter the API key and the shared secret first, then save.');
    }
    this.stopLinkWatch();
    const client = this.newClient(null);
    const frob = await client.getFrob();
    const startedAt = Date.now();
    let checking = false;
    this.linkTimer = setInterval(() => {
      // A slow answer must not overlap the next look at the same frob.
      if (checking) return;
      checking = true;
      this.checkLink(client, frob, startedAt)
        .catch((err) => {
          logger.error(`Account link failed: ${err.message}`);
        })
        .finally(() => {
          checking = false;
        });
    }, LINK_WATCH_INTERVAL_MS);
    return client.authUrl(frob);
  }

  stopLinkWatch() {
    clearInterval(this.linkTimer);
    this.linkTimer = null;
  }

  /** One look at the frob: resolves true once the account is linked. */
  async checkLink(client, frob, startedAt) {
    if (Date.now() - startedAt > LINK_WATCH_TIMEOUT_MS) {
      this.stopLinkWatch();
      await this.gladys.setConnectionStatus(false, STATUS.LINK_EXPIRED);
      return false;
    }
    let token;
    try {
      ({ token } = await client.getToken(frob));
    } catch (err) {
      if (err instanceof RtmError && err.code === RTM_ERRORS.INVALID_FROB) {
        return false; // not approved yet
      }
      throw err;
    }
    this.stopLinkWatch();
    // Internal config key, outside the config_schema: never shown in the UI.
    await this.gladys.setConfig({ auth_token: token });
    await this.start({ ...this.config, auth_token: token });
    return true;
  }

  // --- Refresh and scene events ---------------------------------------------

  refresh() {
    return this.serialize(async () => {
      const lists = await this.client.getLists();
      this.lists = new Map(
        lists.filter((list) => list.deleted !== '1').map((list) => [String(list.id), list.name]),
      );
      this.smartLists = new Set(
        lists
          .filter((list) => list.smart === '1' || list.archived === '1')
          .map((list) => String(list.id)),
      );
      const raw = await this.client.getTasks(TASKS_FILTER);
      await this.applySnapshot(flattenTasks(raw, this.lists));
    });
  }

  /** Diff a fresh snapshot against the known one, then publish states and events. */
  async applySnapshot(tasks) {
    const now = this.now();
    const incomplete = tasks.filter((task) => !task.completed);
    const events = [];
    const firstSnapshot = this.knownIncomplete === null;
    if (!firstSnapshot) {
      for (const task of incomplete) {
        if (!this.knownIncomplete.has(task.key)) {
          events.push([SCENE_TRIGGERS.TASK_ADDED, task]);
        }
      }
      for (const task of tasks) {
        if (task.completed && this.knownIncomplete.has(task.key)) {
          events.push([SCENE_TRIGGERS.TASK_COMPLETED, task]);
        }
      }
    }
    // A task fires `task_due` once per due date: postponing it re-arms it.
    const dueNotified = new Set();
    for (const task of incomplete) {
      if (!isDue(task, now, this.timezone)) continue;
      const dueKey = `${task.key}@${task.due}`;
      if (!firstSnapshot && !this.dueNotified.has(dueKey)) {
        events.push([SCENE_TRIGGERS.TASK_DUE, task]);
      }
      dueNotified.add(dueKey);
    }
    this.dueNotified = dueNotified;
    this.knownIncomplete = new Set(incomplete.map((task) => task.key));
    this.tasks = sortTasks(incomplete);
    this.lastRefresh = now;
    await this.publishSummary();
    for (const [key, task] of events) {
      await this.fireEvent(key, task);
    }
  }

  /** The scene event payload: the declared filter fields and variables only. */
  eventData(task) {
    return {
      device: accountIds(this.gladys, this.user).device,
      list: task.list_name,
      priority: PRIORITY_VALUES[task.priority],
      name: task.name,
      due: task.due ?? '',
      task_id: task.key,
    };
  }

  async fireEvent(key, task) {
    try {
      await this.gladys.publishSceneEvent(key, this.eventData(task));
    } catch (err) {
      // One refused event must not stop the others.
      logger.error(`Scene event ${key} refused: ${err.message}`);
    }
  }

  /** Recount, publish the device states and nudge the widget on a change. */
  async publishSummary() {
    const previous = JSON.stringify(this.summary);
    this.summary = summarize(this.tasks, this.now(), this.timezone);
    if (this.user) {
      await this.gladys.publishChangedStates(accountStates(this.gladys, this.user, this.summary));
    }
    if (JSON.stringify(this.summary) !== previous) {
      this.onChange();
    }
  }

  /** Re-send the states: Gladys dropped them while the device did not exist. */
  async republishStates() {
    if (this.user) {
      this.gladys.forgetPublishedStates(accountIds(this.gladys, this.user).device);
      await this.gladys.publishChangedStates(accountStates(this.gladys, this.user, this.summary));
    }
  }

  // --- Task operations (scene actions, widget) ------------------------------

  assertLinked() {
    if (!this.client || !this.user) {
      throw new Error('No Remember The Milk account is linked');
    }
  }

  findListId(name) {
    if (!name) return undefined;
    const wanted = name.trim().toLowerCase();
    for (const [id, listName] of this.lists) {
      if (listName.trim().toLowerCase() === wanted) return id;
    }
    throw new Error(`Unknown Remember The Milk list: ${name}`);
  }

  /**
   * Add a task (Smart Add syntax: "Buy milk tomorrow !1 #Shopping"), or
   * rename the task created earlier with the same scene identifier `id`.
   * The integration's own changes fire no scene event: they enter the known
   * snapshot right away.
   */
  createTask({ name, id, list }) {
    return this.serialize(async () => {
      this.assertLinked();
      const text = String(name ?? '').trim();
      if (!text) {
        throw new Error('The task name is empty');
      }
      const sceneId = String(id ?? '').trim();
      if (sceneId) {
        const existing = findTask(this.tasks, { id: await this.store.get(sceneId) });
        if (existing) {
          const [renamed] = flattenTasks(await this.client.setName(existing, text), this.lists);
          Object.assign(existing, { name: renamed?.name ?? text });
          await this.publishSummary();
          return { task: existing, created: false };
        }
      }
      const [task] = flattenTasks(
        await this.client.addTask({ name: text, listId: this.findListId(list) }),
        this.lists,
      );
      this.tasks = sortTasks([...this.tasks, task]);
      this.knownIncomplete?.add(task.key);
      if (isDue(task, this.now(), this.timezone)) {
        this.dueNotified.add(`${task.key}@${task.due}`);
      }
      if (sceneId) {
        await this.store.set(sceneId, task.key);
      }
      await this.publishSummary();
      return { task, created: true };
    });
  }

  /**
   * Complete a task chosen by scene identifier, task id (`<series>/<task>`)
   * or name. Resolves null when no incomplete task matches.
   */
  completeTask({ id, name }) {
    return this.serialize(async () => {
      this.assertLinked();
      const ref = String(id ?? '').trim();
      const key = ref ? ((await this.store.get(ref)) ?? ref) : undefined;
      const task = findTask(this.tasks, { id: key, name: String(name ?? '').trim() });
      if (!task) {
        return null;
      }
      await this.client.complete(task);
      this.tasks = this.tasks.filter((other) => other.key !== task.key);
      this.knownIncomplete?.delete(task.key);
      if (ref) {
        await this.store.delete(ref);
      }
      await this.publishSummary();
      return task;
    });
  }
}
