// -----------------------------------------------------------------------------
// Remember The Milk REST API client (https://www.rememberthemilk.com/services/api/).
//
// Every call is signed: `api_sig` is the MD5 of the shared secret followed by
// the parameters sorted by name, each key glued to its value. The JSON format
// with API version 2 is requested; the arrays are still normalized with
// `asArray` because RTM collapses a one-element list into an object on some
// methods.
//
// `fetch` is injectable so the tests never touch the network.
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';

export const RTM_REST_URL = 'https://api.rememberthemilk.com/services/rest/';
export const RTM_AUTH_URL = 'https://www.rememberthemilk.com/services/auth/';

// Error codes the integration reacts to.
export const RTM_ERRORS = {
  // rtm.auth.getToken before the user approved the frob in the browser.
  INVALID_FROB: '101',
  // Revoked or expired token.
  INVALID_TOKEN: '98',
};

// The integration adds, renames and completes tasks: `write` is enough and
// never lets it delete anything.
export const RTM_PERMS = 'write';

const REQUEST_TIMEOUT_MS = 15_000;

export class RtmError extends Error {
  constructor(code, message) {
    super(`Remember The Milk error ${code}: ${message}`);
    this.name = 'RtmError';
    this.code = String(code);
  }
}

/** Wrap a value that RTM returns as an object, an array or nothing into an array. */
export function asArray(value) {
  if (value === undefined || value === null || value === '') {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

/** The `api_sig` of a set of parameters. */
export function sign(sharedSecret, params) {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}${params[key]}`)
    .join('');
  return createHash('md5').update(`${sharedSecret}${payload}`).digest('hex');
}

export class RtmClient {
  /**
   * @param {object} options
   * @param {string} options.apiKey
   * @param {string} options.sharedSecret
   * @param {string} [options.authToken]
   * @param {typeof fetch} [options.fetch]
   */
  constructor({ apiKey, sharedSecret, authToken, fetch: fetchImpl = globalThis.fetch }) {
    this.apiKey = apiKey;
    this.sharedSecret = sharedSecret;
    this.authToken = authToken || null;
    this.fetch = fetchImpl;
  }

  signedParams(params) {
    const all = { ...params, api_key: this.apiKey };
    for (const [key, value] of Object.entries(all)) {
      if (value === undefined || value === null) {
        delete all[key];
      } else {
        all[key] = String(value);
      }
    }
    return { ...all, api_sig: sign(this.sharedSecret, all) };
  }

  /** Call one API method, resolve the `rsp` object or throw an RtmError. */
  async call(method, params = {}, { authenticated = true } = {}) {
    const query = { method, format: 'json', v: '2', ...params };
    if (authenticated) {
      if (!this.authToken) {
        throw new RtmError(RTM_ERRORS.INVALID_TOKEN, 'no account linked');
      }
      query.auth_token = this.authToken;
    }
    const url = `${RTM_REST_URL}?${new URLSearchParams(this.signedParams(query))}`;
    const response = await this.fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) {
      throw new Error(`Remember The Milk answered HTTP ${response.status}`);
    }
    const { rsp } = await response.json();
    if (!rsp || rsp.stat !== 'ok') {
      throw new RtmError(rsp?.err?.code ?? 'unknown', rsp?.err?.msg ?? 'invalid response');
    }
    return rsp;
  }

  // --- Desktop authentication flow -----------------------------------------

  async getFrob() {
    const rsp = await this.call('rtm.auth.getFrob', {}, { authenticated: false });
    return rsp.frob;
  }

  /** The page where the user approves the access, for a frob. */
  authUrl(frob) {
    const params = this.signedParams({ perms: RTM_PERMS, frob });
    return `${RTM_AUTH_URL}?${new URLSearchParams(params)}`;
  }

  /** Exchange an approved frob: resolve `{ token, user }`. */
  async getToken(frob) {
    const { auth } = await this.call('rtm.auth.getToken', { frob }, { authenticated: false });
    return { token: auth.token, user: auth.user };
  }

  /** Check the stored token: resolve the user `{ id, username, fullname }`. */
  async checkToken() {
    const { auth } = await this.call('rtm.auth.checkToken');
    return auth.user;
  }

  // --- Reads ---------------------------------------------------------------

  /** The user's timezone (IANA name), used to tell what "today" is. */
  async getTimezone() {
    const { settings } = await this.call('rtm.settings.getList');
    return settings?.timezone || 'UTC';
  }

  async getLists() {
    const { lists } = await this.call('rtm.lists.getList');
    return asArray(lists?.list);
  }

  /** Raw `tasks.list` entries matching an RTM search filter. */
  async getTasks(filter) {
    const { tasks } = await this.call('rtm.tasks.getList', { filter });
    return asArray(tasks?.list);
  }

  // --- Writes (each one needs a timeline) ----------------------------------

  async createTimeline() {
    const { timeline } = await this.call('rtm.timelines.create');
    return timeline;
  }

  /** Add a task with Smart Add parsing; resolve the raw `list` entry. */
  async addTask({ name, listId }) {
    const timeline = await this.createTimeline();
    const { list } = await this.call('rtm.tasks.add', {
      timeline,
      name,
      parse: 1,
      list_id: listId,
    });
    return list;
  }

  /** Rename a task (`{ list_id, taskseries_id, task_id }`, see flattenTasks). */
  async setName({ list_id, taskseries_id, task_id }, name) {
    const timeline = await this.createTimeline();
    const { list } = await this.call('rtm.tasks.setName', {
      timeline,
      list_id,
      taskseries_id,
      task_id,
      name,
    });
    return list;
  }

  /** Complete a task (`{ list_id, taskseries_id, task_id }`, see flattenTasks). */
  async complete({ list_id, taskseries_id, task_id }) {
    const timeline = await this.createTimeline();
    const { list } = await this.call('rtm.tasks.complete', {
      timeline,
      list_id,
      taskseries_id,
      task_id,
    });
    return list;
  }
}
