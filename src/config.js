// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it for you
// (`gladys.getConfig()`) and notifies you of every change through
// `gladys.onConfigUpdated()`.
//
// `auth_token` is NOT in the config_schema: the integration stores it itself
// with `gladys.setConfig` once the user approved the access (see
// src/service.js). Never log it.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  api_key: '',
  shared_secret: '',
  // Token of the linked account (internal key, written by the integration).
  auth_token: '',
  // Seconds between two reads of the tasks. RTM asks for one request per
  // second on average: one refresh costs two requests.
  poll_frequency: 300,
};

export const MIN_POLL_FREQUENCY = 60;
export const MAX_POLL_FREQUENCY = 3600;

const asText = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    api_key: asText(raw.api_key),
    shared_secret: asText(raw.shared_secret),
    auth_token: asText(raw.auth_token),
    // Config may arrive as strings from a form; clamp to the manifest range.
    poll_frequency: Number.isFinite(frequency)
      ? Math.min(Math.max(frequency, MIN_POLL_FREQUENCY), MAX_POLL_FREQUENCY)
      : DEFAULT_CONFIG.poll_frequency,
  };
}

/** The API credentials are both filled in. */
export function hasCredentials(config) {
  return Boolean(config.api_key && config.shared_secret);
}
