import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { RtmService } from '../src/service.js';
import { TASKS_WIDGET, TASKS_WIDGET_ACTIONS, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { createFakeRtm, startLinkedService } from './fake-rtm.js';

const widget = WIDGETS[TASKS_WIDGET];
const request = (settings = {}) => ({ settings, language: 'en', units: 'metric' });
const ofType = (content, type) => content.components.filter((c) => c.type === type);

async function linkedWithTasks(t, count = 3) {
  const rtm = createFakeRtm();
  for (let i = 0; i < count; i += 1) {
    rtm.addTask({
      name: `Task ${i}`,
      list_id: i % 2 ? '2' : '1',
      due: i === 0 ? '2026-12-01T23:00:00Z' : null,
      priority: i === 1 ? '1' : 'N',
    });
  }
  return startLinkedService(t, { rtm });
}

test('the content is rendered exactly as sent', async (t) => {
  const { service } = await linkedWithTasks(t, 12);
  const content = await widget.get(service, request());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(ofType(content, 'value').length, 3);
  assert.equal(ofType(content, 'card-list')[0].items.length, 8, 'capped to the list budget');
});

test('the tiles carry the counters', async (t) => {
  const { service } = await linkedWithTasks(t);
  const [todo, today, overdue] = ofType(await widget.get(service, request()), 'value');
  assert.deepEqual([todo.value, today.value, overdue.value], [3, 1, 0]);
});

test('a task due on a date shows that date, and its priority badge', async (t) => {
  const { service } = await linkedWithTasks(t);
  const [list] = ofType(await widget.get(service, request()), 'card-list');
  const dated = list.items.find((item) => item.title === 'Task 0');
  assert.equal(dated.date, '2026-12-02');
  assert.equal(list.items.find((item) => item.title === 'Task 1').badge.text, '!1');
});

test('the list setting narrows the tasks shown', async (t) => {
  const { service } = await linkedWithTasks(t, 4);
  const [list] = ofType(await widget.get(service, request({ list: 'shopping' })), 'card-list');
  assert.ok(list.items.every((item) => item.subtitle === 'Shopping'));
  assert.equal(list.items.length, 2);
});

test('the add form offers the writable lists only, the setting list first', async (t) => {
  const { service } = await linkedWithTasks(t);
  const content = await widget.get(service, request({ list: 'Shopping' }));
  const add = ofType(content, 'button').find((b) => b.action.key === TASKS_WIDGET_ACTIONS.ADD_TASK);
  const listField = add.action.fields.find((field) => field.key === 'list');
  assert.deepEqual(
    listField.options.map((option) => option.value),
    ['Inbox', 'Shopping'],
    'no smart list',
  );
  assert.equal(listField.default, 'Shopping');
});

test('an empty account and an unlinked one render valid contents', async (t) => {
  const { service } = await startLinkedService(t);
  const empty = await widget.get(service, request());
  assert.deepEqual(validateWidgetContent(empty), []);
  assert.equal(ofType(empty, 'card-list').length, 0);

  const unlinked = new RtmService(createFakeGladys(), { fetch: createFakeRtm().fetch });
  const content = await widget.get(unlinked, request());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the add button creates the task typed in the form', async (t) => {
  const { rtm, service } = await startLinkedService(t);
  const toast = await widget.action(service, {
    actionKey: TASKS_WIDGET_ACTIONS.ADD_TASK,
    params: {},
    settings: {},
    values: { name: 'Buy bread', list: 'Shopping' },
  });
  assert.equal(toast.en, 'Task added: Buy bread');
  for (const text of Object.values(toast)) assert.ok(text.length <= 200);
  assert.equal(rtm.state.tasks[0].list_id, '2');
});

test('the add button refuses a tap without the form values (older core)', async (t) => {
  const { service } = await startLinkedService(t);
  await assert.rejects(
    widget.action(service, { actionKey: TASKS_WIDGET_ACTIONS.ADD_TASK, params: {}, settings: {} }),
    /update Gladys/,
  );
});

test('the refresh button reads the tasks again', async (t) => {
  const { rtm, service } = await startLinkedService(t);
  rtm.addTask({ name: 'New' });
  const toast = await widget.action(service, {
    actionKey: TASKS_WIDGET_ACTIONS.REFRESH,
    params: {},
    settings: {},
  });
  assert.ok(toast.en);
  assert.equal(service.summary.incomplete, 1);
});

test('an unknown widget action fails, so the user sees the error', async (t) => {
  const { service } = await startLinkedService(t);
  await assert.rejects(
    widget.action(service, { actionKey: 'unknown', params: {}, settings: {} }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
