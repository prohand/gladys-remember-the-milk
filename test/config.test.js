import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, hasCredentials } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and trims the credentials', () => {
  const config = normalizeConfig({ api_key: ' key ', shared_secret: 'secret\n', auth_token: 't' });
  assert.equal(config.api_key, 'key');
  assert.equal(config.shared_secret, 'secret');
  assert.equal(config.auth_token, 't');
});

test('normalizeConfig coerces and clamps the refresh interval', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 5 }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: 99999 }).poll_frequency, 3600);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});

test('normalizeConfig turns non-string credentials into empty strings', () => {
  const config = normalizeConfig({ api_key: null, shared_secret: 42 });
  assert.equal(config.api_key, '');
  assert.equal(config.shared_secret, '');
});

test('hasCredentials needs both the API key and the shared secret', () => {
  assert.equal(hasCredentials(normalizeConfig({ api_key: 'k' })), false);
  assert.equal(hasCredentials(normalizeConfig({ shared_secret: 's' })), false);
  assert.equal(hasCredentials(normalizeConfig({ api_key: 'k', shared_secret: 's' })), true);
});
