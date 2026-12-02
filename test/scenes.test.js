import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { RtmService } from '../src/service.js';
import { createFakeRtm, startLinkedService } from './fake-rtm.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);

const declaredOutputs = (key) =>
  manifest.scene_actions.find((entry) => entry.key === key).outputs.map((output) => output.key);

function assertDeclared(key, outputs) {
  const declared = declaredOutputs(key);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort(), `${key}: outputs`);
  for (const [name, value] of Object.entries(outputs)) {
    assert.ok(value === null || typeof value !== 'object', `${key}.${name} must be a scalar`);
  }
}

test('create_task adds a task and returns the declared outputs', async (t) => {
  const { gladys, rtm, service } = await startLinkedService(t);
  const outputs = await SCENE_ACTIONS.create_task(service, {
    fields: { name: 'Buy milk !1', list: 'Shopping' },
  });
  assertDeclared('create_task', outputs);
  assert.equal(outputs.created, true);
  assert.equal(outputs.task_name, 'Buy milk');
  assert.equal(rtm.state.tasks[0].priority, '1');
  assert.equal(gladys.fake.sceneEvents.length, 0, 'no event for our own change');
});

test('complete_task completes by identifier and reports a miss through its output', async (t) => {
  const { service } = await startLinkedService(t);
  await SCENE_ACTIONS.create_task(service, { fields: { name: 'Dishwasher', id: 'dishwasher' } });
  const done = await SCENE_ACTIONS.complete_task(service, { fields: { id: 'dishwasher' } });
  assertDeclared('complete_task', done);
  assert.equal(done.completed, true);
  assert.equal(done.task_name, 'Dishwasher');
  // A scene action is never a condition: no match is an output, not a failure.
  const miss = await SCENE_ACTIONS.complete_task(service, { fields: { id: 'dishwasher' } });
  assert.deepEqual(miss, { completed: false, task_id: '', task_name: '' });
});

test('refresh_tasks reads the tasks now and returns the counters', async (t) => {
  const rtm = createFakeRtm();
  rtm.addTask({ name: 'Late', due: '2026-11-30T23:00:00Z' });
  const { service } = await startLinkedService(t, { rtm });
  rtm.addTask({ name: 'Today', due: '2026-12-01T23:00:00Z' });
  const outputs = await SCENE_ACTIONS.refresh_tasks(service, { fields: {} });
  assertDeclared('refresh_tasks', outputs);
  assert.deepEqual(outputs, { incomplete: 2, due_today: 1, overdue: 1, next_task: 'Late' });
});

test('the scene actions fail clearly without a linked account', async () => {
  const service = new RtmService(createFakeGladys(), { fetch: createFakeRtm().fetch });
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    await assert.rejects(handler(service, { fields: { name: 'X' } }), /linked/, key);
  }
});

test('index.js wiring: the fake Gladys reaches the scene action through onSceneAction', async (t) => {
  const { gladys, service } = await startLinkedService(t);
  gladys.onSceneAction('create_task', (fields) => SCENE_ACTIONS.create_task(service, { fields }));
  const ack = await gladys.fake.sceneAction('create_task', { name: 'From a scene' });
  assert.equal(ack.success, true);
  assert.equal(ack.data.outputs.task_name, 'From a scene');
});
