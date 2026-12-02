import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RtmClient, RtmError, RTM_AUTH_URL, asArray, sign } from '../src/rtm/client.js';
import { API_KEY, SHARED_SECRET, TOKEN, USER, createFakeRtm } from './fake-rtm.js';

const client = (rtm, authToken = TOKEN) =>
  new RtmClient({ apiKey: API_KEY, sharedSecret: SHARED_SECRET, authToken, fetch: rtm.fetch });

test('sign follows the Remember The Milk documentation example', () => {
  assert.equal(
    sign('BANANAS', { yxz: 'foo', feg: 'bar', abc: 'baz' }),
    '82044aae4dd676094f23f1ec152159ba',
  );
});

test('asArray normalizes the shapes RTM returns', () => {
  assert.deepEqual(asArray(undefined), []);
  assert.deepEqual(asArray(''), []);
  assert.deepEqual(asArray({ id: 1 }), [{ id: 1 }]);
  assert.deepEqual(asArray([1, 2]), [1, 2]);
});

test('every call is signed, in JSON, with the token', async () => {
  const rtm = createFakeRtm();
  assert.deepEqual(await client(rtm).checkToken(), USER);
  const [call] = rtm.state.calls;
  assert.equal(call.format, 'json');
  assert.equal(call.auth_token, TOKEN);
  assert.ok(call.api_sig);
});

test('an RTM failure becomes an RtmError carrying the code', async () => {
  const rtm = createFakeRtm();
  await assert.rejects(client(rtm, 'wrong').getLists(), (err) => {
    assert.ok(err instanceof RtmError);
    assert.equal(err.code, '98');
    return true;
  });
});

test('an authenticated call without a token fails before any request', async () => {
  const rtm = createFakeRtm();
  await assert.rejects(client(rtm, null).getLists(), RtmError);
  assert.equal(rtm.state.calls.length, 0);
});

test('an HTTP error is reported', async () => {
  const failing = new RtmClient({
    apiKey: API_KEY,
    sharedSecret: SHARED_SECRET,
    authToken: TOKEN,
    fetch: async () => ({ ok: false, status: 503 }),
  });
  await assert.rejects(failing.getLists(), /HTTP 503/);
});

test('the authorization URL asks for write access, signed', () => {
  const url = new URL(client(createFakeRtm()).authUrl('frob-1'));
  assert.equal(`${url.origin}${url.pathname}`, RTM_AUTH_URL);
  const { api_sig: signature, ...params } = Object.fromEntries(url.searchParams);
  assert.deepEqual(params, { perms: 'write', frob: 'frob-1', api_key: API_KEY });
  assert.equal(signature, sign(SHARED_SECRET, params));
});

test('the write methods open a timeline first', async () => {
  const rtm = createFakeRtm();
  const list = await client(rtm).addTask({ name: 'Buy milk', listId: '2' });
  assert.equal(list.id, '2');
  assert.deepEqual(rtm.methods(), ['rtm.timelines.create', 'rtm.tasks.add']);
  assert.equal(rtm.state.calls[1].parse, '1', 'Smart Add is on');
  assert.equal(rtm.state.calls[1].timeline, '777');
});
