import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  LINK_WATCH_TIMEOUT_MS,
  PRIORITY_VALUES,
  RtmService,
  SCENE_TRIGGERS,
} from '../src/service.js';
import { accountIds } from '../src/devices/index.js';
import { ACCOUNT_FEATURES } from '../src/devices/account.js';
import { normalizeConfig } from '../src/config.js';
import { STATUS } from '../src/messages.js';
import {
  API_KEY,
  LINKED_CONFIG,
  SHARED_SECRET,
  TOKEN,
  USER,
  createFakeRtm,
  startLinkedService,
} from './fake-rtm.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);

const feature = (gladys, key) => accountIds(gladys, USER).feature(key);
const eventKeys = (gladys) => gladys.fake.sceneEvents.map((event) => event.key);

test('without credentials the status asks for them, and nothing is called', async () => {
  const gladys = createFakeGladys();
  const rtm = createFakeRtm();
  const service = new RtmService(gladys, { fetch: rtm.fetch });
  await service.start(normalizeConfig({}));
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.deepEqual(gladys.fake.connectionStatus.message, STATUS.NEED_CREDENTIALS);
  assert.equal(rtm.state.calls.length, 0);
});

test('with credentials but no token the status asks to click Connect', async () => {
  const gladys = createFakeGladys();
  const service = new RtmService(gladys, { fetch: createFakeRtm().fetch });
  await service.start(normalizeConfig({ api_key: API_KEY, shared_secret: SHARED_SECRET }));
  assert.deepEqual(gladys.fake.connectionStatus.message, STATUS.NEED_LINK);
  assert.equal(service.linked, false);
});

test('a linked account publishes its device, its counters and a connected status', async (t) => {
  const rtm = createFakeRtm();
  rtm.addTask({ name: 'Buy milk', list_id: '2', due: '2026-12-01T23:00:00Z' });
  rtm.addTask({ name: 'Pay rent', due: '2026-11-29T23:00:00Z', priority: '1' });
  rtm.addTask({ name: 'Someday' });
  const { gladys, service } = await startLinkedService(t, { rtm });
  assert.equal(service.linked, true);
  assert.equal(service.timezone, 'Europe/Paris');
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.equal(gladys.fake.lastState(feature(gladys, ACCOUNT_FEATURES.INCOMPLETE)), 3);
  assert.equal(gladys.fake.lastState(feature(gladys, ACCOUNT_FEATURES.DUE_TODAY)), 1);
  assert.equal(gladys.fake.lastState(feature(gladys, ACCOUNT_FEATURES.OVERDUE)), 1);
  assert.equal(service.tasks[0].name, 'Pay rent');
  assert.equal(service.tasks.find((task) => task.name === 'Buy milk').list_name, 'Shopping');
  assert.deepEqual(eventKeys(gladys), [], 'the first snapshot fires no event');
});

test('the refresh runs on the configured interval', async (t) => {
  const { rtm, service } = await startLinkedService(t);
  const before = rtm.state.calls.length;
  t.mock.timers.tick(299_000);
  assert.equal(rtm.state.calls.length, before);
  rtm.addTask({ name: 'New' });
  t.mock.timers.tick(1_000);
  await service.queue;
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(rtm.state.calls.length > before);
  assert.equal(service.summary.incomplete, 1);
});

test('a task added elsewhere fires task_added, with the declared keys only', async (t) => {
  const { gladys, rtm, service } = await startLinkedService(t);
  rtm.addTask({ name: 'Buy milk', list_id: '2', priority: '2' });
  await service.refresh();
  assert.deepEqual(eventKeys(gladys), [SCENE_TRIGGERS.TASK_ADDED]);
  const [{ data }] = gladys.fake.sceneEvents;
  assert.equal(data.name, 'Buy milk');
  assert.equal(data.list, 'Shopping');
  assert.equal(data.priority, 'medium');
  assert.equal(data.device, accountIds(gladys, USER).device);
  const trigger = manifest.scene_triggers.find((entry) => entry.key === SCENE_TRIGGERS.TASK_ADDED);
  const declared = [...trigger.fields, ...trigger.variables].map((entry) => entry.key);
  for (const [key, value] of Object.entries(data)) {
    assert.ok(declared.includes(key), `data.${key} is not declared, the core would drop it`);
    assert.ok(value === null || typeof value !== 'object', `data.${key} must be a primitive`);
  }
  const priorities = trigger.fields.find((field) => field.key === 'priority').options;
  for (const value of Object.values(PRIORITY_VALUES)) {
    assert.ok(
      priorities.some((option) => option.value === value),
      `${value} is a filter option`,
    );
  }
});

test('a task completed elsewhere fires task_completed, a deleted one nothing', async (t) => {
  const rtm = createFakeRtm();
  const done = rtm.addTask({ name: 'Done elsewhere' });
  const gone = rtm.addTask({ name: 'Deleted elsewhere' });
  const { gladys, service } = await startLinkedService(t, { rtm });
  done.completed = '2026-12-02T08:30:00Z';
  rtm.state.tasks = rtm.state.tasks.filter((task) => task !== gone);
  await service.refresh();
  assert.deepEqual(eventKeys(gladys), [SCENE_TRIGGERS.TASK_COMPLETED]);
  assert.equal(gladys.fake.sceneEvents[0].data.name, 'Done elsewhere');
  assert.equal(service.summary.incomplete, 0);
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1, 'reported once');
});

test('task_due fires once when the due time comes, again once postponed', async (t) => {
  const rtm = createFakeRtm();
  const task = rtm.addTask({ name: 'Call mom', due: '2026-12-02T15:00:00Z', has_due_time: true });
  const { gladys, service, clock } = await startLinkedService(t, { rtm });
  await service.refresh();
  assert.deepEqual(eventKeys(gladys), []);

  clock.now = new Date('2026-12-02T15:00:30Z');
  await service.refresh();
  assert.deepEqual(eventKeys(gladys), [SCENE_TRIGGERS.TASK_DUE]);
  assert.equal(gladys.fake.sceneEvents[0].data.due, '2026-12-02T15:00:00Z');
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1, 'once per due date');

  task.due = '2026-12-03T15:00:00Z';
  await service.refresh();
  clock.now = new Date('2026-12-03T15:00:30Z');
  await service.refresh();
  assert.deepEqual(eventKeys(gladys), [SCENE_TRIGGERS.TASK_DUE, SCENE_TRIGGERS.TASK_DUE]);
});

test('tasks already due at startup fire nothing', async (t) => {
  const rtm = createFakeRtm();
  rtm.addTask({ name: 'Old', due: '2026-11-20T23:00:00Z' });
  const { gladys, service } = await startLinkedService(t, { rtm });
  await service.refresh();
  assert.deepEqual(eventKeys(gladys), []);
});

test("the integration's own changes fire no scene event", async (t) => {
  const { gladys, rtm, service } = await startLinkedService(t);
  const { task, created } = await service.createTask({ name: 'Water the plants today' });
  assert.equal(created, true);
  await service.refresh();
  await service.completeTask({ id: task.key });
  await service.refresh();
  assert.deepEqual(eventKeys(gladys), []);
  assert.ok(rtm.state.tasks[0].completed);
});

test('a scene identifier renames, then completes, the same task across restarts', async (t) => {
  const { rtm, service, dataDir } = await startLinkedService(t);
  const first = await service.createTask({ name: 'Washing machine done', id: 'washer' });
  const stored = JSON.parse(await readFile(join(dataDir, 'task-ids.json'), 'utf8'));
  assert.deepEqual(stored, { washer: first.task.key });

  const second = await service.createTask({ name: 'Empty the washing machine', id: 'washer' });
  assert.equal(second.created, false);
  assert.equal(second.task.key, first.task.key);
  assert.equal(rtm.state.tasks.length, 1);
  assert.equal(rtm.state.tasks[0].name, 'Empty the washing machine');

  const done = await service.completeTask({ id: 'washer' });
  assert.equal(done.key, first.task.key);
  assert.deepEqual(JSON.parse(await readFile(join(dataDir, 'task-ids.json'), 'utf8')), {});
});

test('createTask honors the list, refuses an unknown list and an empty name', async (t) => {
  const { rtm, service } = await startLinkedService(t);
  const { task } = await service.createTask({ name: 'Eggs', list: 'shopping' });
  assert.equal(task.list_id, '2');
  assert.equal(rtm.state.tasks[0].list_id, '2');
  await assert.rejects(service.createTask({ name: 'X', list: 'Nope' }), /Unknown .* list/);
  await assert.rejects(service.createTask({ name: '  ' }), /empty/);
});

test('completeTask by name, and null when nothing matches', async (t) => {
  const rtm = createFakeRtm();
  rtm.addTask({ name: 'Buy milk' });
  const { gladys, service } = await startLinkedService(t, { rtm });
  assert.equal(await service.completeTask({ name: 'nothing like it' }), null);
  const done = await service.completeTask({ name: 'buy milk' });
  assert.equal(done.name, 'Buy milk');
  assert.equal(gladys.fake.lastState(feature(gladys, ACCOUNT_FEATURES.INCOMPLETE)), 0);
});

test('the operations refuse to run without a linked account', async () => {
  const service = new RtmService(createFakeGladys(), { fetch: createFakeRtm().fetch });
  await assert.rejects(service.createTask({ name: 'X' }), /No Remember The Milk account/);
  await assert.rejects(service.completeTask({ name: 'X' }), /No Remember The Milk account/);
});

test('a revoked token stops the refresh and asks to connect again', async (t) => {
  const { gladys, rtm, service } = await startLinkedService(t);
  rtm.state.token = 'another';
  await assert.rejects(service.tick());
  assert.deepEqual(gladys.fake.connectionStatus.message, STATUS.REVOKED);
  assert.equal(service.refreshTimer, null);
});

test('a network failure reports the service unreachable, the next tick recovers', async (t) => {
  const { gladys, rtm, service } = await startLinkedService(t);
  rtm.state.failNext = 'network';
  await assert.rejects(service.tick());
  assert.deepEqual(gladys.fake.connectionStatus.message, STATUS.UNREACHABLE);
  await service.tick();
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('a failed first check is retried by the next tick', async (t) => {
  const rtm = createFakeRtm();
  rtm.state.failNext = 'network';
  const { gladys, service } = await startLinkedService(t, { rtm });
  assert.equal(service.linked, false);
  await service.tick();
  assert.equal(service.linked, true);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('linking: the authorization page, then the token stored once approved', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const rtm = createFakeRtm();
  const config = { api_key: API_KEY, shared_secret: SHARED_SECRET };
  const gladys = createFakeGladys({ config });
  const service = new RtmService(gladys, { fetch: rtm.fetch });
  t.after(() => service.stop());

  const url = new URL(await service.startLink(normalizeConfig(config)));
  assert.equal(url.searchParams.get('frob'), 'frob-1');
  assert.equal(url.searchParams.get('perms'), 'write');

  const client = service.newClient(null);
  assert.equal(await service.checkLink(client, 'frob-1', Date.now()), false, 'not approved yet');
  rtm.state.approvedFrobs.add('frob-1');
  assert.equal(await service.checkLink(client, 'frob-1', Date.now()), true);
  assert.equal(gladys.fake.config.auth_token, TOKEN);
  assert.equal(service.linked, true);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(service.linkTimer, null);
});

test('linking gives up after the watch timeout', async () => {
  const gladys = createFakeGladys();
  const service = new RtmService(gladys, { fetch: createFakeRtm().fetch });
  service.config = normalizeConfig(LINKED_CONFIG);
  const linked = await service.checkLink(
    service.newClient(null),
    'frob-1',
    Date.now() - LINK_WATCH_TIMEOUT_MS - 1,
  );
  assert.equal(linked, false);
  assert.deepEqual(gladys.fake.connectionStatus.message, STATUS.LINK_EXPIRED);
});

test('linking needs the credentials first', async () => {
  const service = new RtmService(createFakeGladys(), { fetch: createFakeRtm().fetch });
  await assert.rejects(service.startLink(normalizeConfig({})), /API key/);
});

test('a new refresh interval keeps the account; a form without the token keeps it too', async (t) => {
  const { gladys, service } = await startLinkedService(t);
  await service.updateConfig(normalizeConfig({ ...LINKED_CONFIG, poll_frequency: 600 }));
  assert.equal(service.linked, true, 'not restarted');
  assert.equal(service.config.poll_frequency, 600);
  await service.updateConfig(normalizeConfig({ api_key: API_KEY, shared_secret: SHARED_SECRET }));
  assert.equal(service.config.auth_token, TOKEN);
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('a new API key restarts the service', async (t) => {
  const { gladys, service } = await startLinkedService(t);
  await service
    .updateConfig(normalizeConfig({ ...LINKED_CONFIG, api_key: 'other-key' }))
    .catch(() => {});
  assert.equal(service.linked, false);
  assert.equal(gladys.fake.connectionStatus.connected, false);
});

test('the states are sent again once the user created the device', async (t) => {
  const { gladys, service } = await startLinkedService(t);
  const before = gladys.fake.states.length;
  await service.republishStates();
  assert.equal(gladys.fake.states.length, before + 4);
});

test('the widget is nudged when the figures change', async (t) => {
  const { rtm, service, changes } = await startLinkedService(t);
  const initial = changes.length;
  await service.refresh();
  assert.equal(changes.length, initial, 'nothing changed');
  rtm.addTask({ name: 'New' });
  await service.refresh();
  assert.equal(changes.length, initial + 1);
});
