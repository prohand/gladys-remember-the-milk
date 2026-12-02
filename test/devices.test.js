import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_FEATURE_CATEGORIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, accountIds, accountStates } from '../src/devices/index.js';
import { ACCOUNT_FEATURES, NO_TASK_TEXT } from '../src/devices/account.js';
import { USER } from './fake-rtm.js';

const gladys = createFakeGladys();
const summary = { incomplete: 4, due_today: 2, overdue: 1, next: { name: 'Buy milk' } };

test('nothing is published before an account is linked', () => {
  assert.deepEqual(buildDiscoveredDevices(gladys, null), []);
});

test('the account device id comes from the RTM user id, never from a label', () => {
  const [device] = buildDiscoveredDevices(gladys, USER);
  assert.equal(device.external_id, gladys.externalIds('account', USER.id).device);
  const renamed = buildDiscoveredDevices(gladys, { ...USER, username: 'other', fullname: 'X' });
  assert.equal(renamed[0].external_id, device.external_id);
});

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, USER));
  assert.equal(fresh.fake.discoveredDevices.length, 1);
});

test('every feature carries the columns Gladys needs to create it', () => {
  // Gladys stores these columns NOT NULL, without a default: a missing one
  // fails only when the user clicks "Add" (HTTP 422).
  for (const device of buildDiscoveredDevices(gladys, USER)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name ?? feature.external_id}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min must be a finite number`);
      assert.ok(Number.isFinite(feature.max), `${where}: max must be a finite number`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the integration refreshes on its own timer: Gladys never polls the device', () => {
  const [device] = buildDiscoveredDevices(gladys, USER);
  assert.equal(device.should_poll, false);
  assert.equal(device.poll_frequency, undefined);
});

test('the feature keys are stable', () => {
  const [device] = buildDiscoveredDevices(gladys, USER);
  const ids = accountIds(gladys, USER);
  assert.deepEqual(
    device.features.map((feature) => feature.external_id),
    Object.values(ACCOUNT_FEATURES).map((key) => ids.feature(key)),
  );
  const text = device.features.find((f) => f.category === DEVICE_FEATURE_CATEGORIES.TEXT);
  assert.deepEqual([text.min, text.max], [0, 0]);
});

test('Gladys accepts the states of the account device', async () => {
  const fresh = createFakeGladys();
  await fresh.publishStates(accountStates(fresh, USER, summary));
  const ids = accountIds(fresh, USER);
  assert.equal(fresh.fake.lastState(ids.feature(ACCOUNT_FEATURES.INCOMPLETE)), 4);
  assert.equal(fresh.fake.lastState(ids.feature(ACCOUNT_FEATURES.DUE_TODAY)), 2);
  assert.equal(fresh.fake.lastState(ids.feature(ACCOUNT_FEATURES.OVERDUE)), 1);
});

test('the next task text never goes empty', () => {
  const states = accountStates(gladys, USER, { ...summary, next: null });
  assert.equal(states.at(-1).text, NO_TASK_TEXT);
});
