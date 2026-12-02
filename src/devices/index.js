// -----------------------------------------------------------------------------
// Device registry.
//
// The integration publishes one device: the linked Remember The Milk account
// (src/devices/account.js). Nothing is published before the account is linked:
// the device id is built from the RTM user id, unknown until then.
// -----------------------------------------------------------------------------

import { buildAccountDevice } from './account.js';

/**
 * Build the discovery payload for Gladys.
 * @param {object} gladys
 * @param {{ id: string, username?: string, fullname?: string } | null} user the linked RTM user
 */
export function buildDiscoveredDevices(gladys, user) {
  return user ? [buildAccountDevice(gladys, user)] : [];
}

export { accountIds, accountStates, buildAccountDevice } from './account.js';
