// -----------------------------------------------------------------------------
// In-memory Remember The Milk REST API for the tests: a `fetch` replacement
// that checks the signature of every call like the real service, keeps lists
// and tasks, and records the calls. No network.
// -----------------------------------------------------------------------------

import { RTM_REST_URL, sign } from '../src/rtm/client.js';

export const API_KEY = 'test-api-key';
export const SHARED_SECRET = 'test-shared-secret';
export const TOKEN = 'test-token';
export const USER = { id: '424242', username: 'jdoe', fullname: 'Jane Doe' };

export function createFakeRtm({ timezone = 'Europe/Paris' } = {}) {
  let nextId = 1000;
  const state = {
    timezone,
    token: TOKEN,
    approvedFrobs: new Set(),
    lists: [
      { id: '1', name: 'Inbox', deleted: '0', locked: '1', archived: '0', smart: '0' },
      { id: '2', name: 'Shopping', deleted: '0', locked: '0', archived: '0', smart: '0' },
      { id: '3', name: 'This week', deleted: '0', locked: '0', archived: '0', smart: '1' },
    ],
    // { list_id, taskseries_id, task_id, name, due, has_due_time, priority, completed }
    tasks: [],
    calls: [],
    failNext: null,
  };

  const reply = (body) => ({ ok: true, status: 200, json: async () => ({ rsp: body }) });
  const ok = (body = {}) => reply({ stat: 'ok', ...body });
  const fail = (code, msg) => reply({ stat: 'fail', err: { code, msg } });

  const seriesOf = (task) => ({
    id: task.taskseries_id,
    name: task.name,
    task: [
      {
        id: task.task_id,
        due: task.due ?? '',
        has_due_time: task.has_due_time ? '1' : '0',
        completed: task.completed ?? '',
        deleted: '',
        priority: task.priority ?? 'N',
      },
    ],
  });
  const listOf = (listId, tasks) => ({ id: listId, taskseries: tasks.map(seriesOf) });
  const find = (p) =>
    state.tasks.find(
      (t) =>
        t.list_id === p.list_id && t.taskseries_id === p.taskseries_id && t.task_id === p.task_id,
    );

  function addTask({ name, list_id = '1', due = null, has_due_time = false, priority = 'N' }) {
    const id = String(nextId++);
    const task = {
      list_id,
      taskseries_id: id,
      task_id: String(nextId++),
      name,
      due,
      has_due_time,
      priority,
      completed: null,
    };
    state.tasks.push(task);
    return task;
  }

  async function fetch(url) {
    const parsed = new URL(url);
    if (`${parsed.origin}${parsed.pathname}` !== RTM_REST_URL) {
      throw new Error(`unexpected URL ${url}`);
    }
    const params = Object.fromEntries(parsed.searchParams);
    const { api_sig: signature, ...signed } = params;
    state.calls.push(params);
    if (state.failNext) {
      const failure = state.failNext;
      state.failNext = null;
      return failure === 'network'
        ? Promise.reject(new TypeError('fetch failed'))
        : fail(failure.code, failure.msg);
    }
    if (params.api_key !== API_KEY) return fail('100', 'Invalid API Key');
    if (signature !== sign(SHARED_SECRET, signed)) return fail('96', 'Invalid signature');
    if (params.format !== 'json') return fail('111', 'Format not found');

    const method = params.method;
    if (!method.startsWith('rtm.auth.') && params.auth_token !== state.token) {
      return fail('98', 'Login failed / Invalid auth token');
    }
    switch (method) {
      case 'rtm.auth.getFrob':
        return ok({ frob: 'frob-1' });
      case 'rtm.auth.getToken':
        if (!state.approvedFrobs.has(params.frob)) {
          return fail('101', 'Invalid frob - did you authenticate?');
        }
        return ok({ auth: { token: state.token, perms: 'write', user: USER } });
      case 'rtm.auth.checkToken':
        if (params.auth_token !== state.token)
          return fail('98', 'Login failed / Invalid auth token');
        return ok({ auth: { token: state.token, perms: 'write', user: USER } });
      case 'rtm.settings.getList':
        return ok({ settings: { timezone: state.timezone } });
      case 'rtm.lists.getList':
        return ok({ lists: { list: state.lists } });
      case 'rtm.tasks.getList': {
        const byList = new Map();
        for (const task of state.tasks) {
          if (!byList.has(task.list_id)) byList.set(task.list_id, []);
          byList.get(task.list_id).push(task);
        }
        return ok({ tasks: { list: [...byList].map(([id, tasks]) => listOf(id, tasks)) } });
      }
      case 'rtm.timelines.create':
        return ok({ timeline: '777' });
      case 'rtm.tasks.add': {
        if (!params.timeline) return fail('300', 'Timeline invalid');
        // A tiny part of Smart Add: "!1".."!3" sets the priority.
        const match = params.name.match(/\s!([123])\b/);
        const task = addTask({
          name: params.name.replace(/\s![123]\b/, '').trim(),
          list_id: params.list_id ?? '1',
          priority: match ? match[1] : 'N',
        });
        return ok({ transaction: { id: '1' }, list: listOf(task.list_id, [task]) });
      }
      case 'rtm.tasks.setName': {
        const task = find(params);
        if (!task) return fail('340', 'Task not found');
        task.name = params.name;
        return ok({ transaction: { id: '2' }, list: listOf(task.list_id, [task]) });
      }
      case 'rtm.tasks.complete': {
        const task = find(params);
        if (!task) return fail('340', 'Task not found');
        task.completed = new Date().toISOString();
        return ok({ transaction: { id: '3' }, list: listOf(task.list_id, [task]) });
      }
      default:
        return fail('112', `Method "${method}" not found`);
    }
  }

  return { state, fetch, addTask, methods: () => state.calls.map((c) => c.method) };
}

/** A config with a linked account. */
export const LINKED_CONFIG = {
  api_key: API_KEY,
  shared_secret: SHARED_SECRET,
  auth_token: TOKEN,
  poll_frequency: 300,
};

/**
 * A started service on a linked account, over a fake Gladys and a fake RTM.
 * The refresh timer is mocked; the /data map lives in a temporary directory.
 */
export async function startLinkedService(t, { now, config = LINKED_CONFIG, rtm } = {}) {
  const { createFakeGladys } = await import('@gladysassistant/integration-sdk/testing');
  const { mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { RtmService } = await import('../src/service.js');
  const { TaskIdStore } = await import('../src/store.js');
  const { normalizeConfig } = await import('../src/config.js');

  t.mock.timers.enable({ apis: ['setInterval'] });
  const dataDir = await mkdtemp(join(tmpdir(), 'rtm-test-'));
  const fakeRtm = rtm ?? createFakeRtm();
  const gladys = createFakeGladys({ config });
  const clock = { now: now ?? new Date('2026-12-02T09:00:00Z') };
  const changes = [];
  const service = new RtmService(gladys, {
    fetch: fakeRtm.fetch,
    store: new TaskIdStore(dataDir),
    now: () => clock.now,
    onChange: () => changes.push(clock.now),
  });
  t.after(async () => {
    service.stop();
    await rm(dataDir, { recursive: true, force: true });
  });
  await service.start(normalizeConfig(config)).catch(() => {});
  return { gladys, rtm: fakeRtm, service, clock, changes, dataDir };
}
