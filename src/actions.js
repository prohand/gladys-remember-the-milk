// -----------------------------------------------------------------------------
// Manifest actions: buttons of the Configuration screen (manifest `actions`).
// The resolved message is shown under the button; throwing shows the error.
// -----------------------------------------------------------------------------

import { connectedAs, NOT_LINKED } from './messages.js';

export const MANIFEST_ACTIONS = {
  // Check the link end to end: token, then a fresh read of the tasks.
  async test_connection(service) {
    if (!service.client) {
      return NOT_LINKED;
    }
    await service.tick();
    return connectedAs(service.user, service.summary);
  },
};
