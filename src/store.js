// -----------------------------------------------------------------------------
// Persistent map of the scene identifiers to the Remember The Milk tasks.
//
// Like the Home Assistant integration, a scene can name the task it creates
// with its own identifier (`id` field of create_task), then rename or complete
// it later with the same identifier. The map survives restarts in /data, the
// only writable place of the container (the rootfs is read-only).
// -----------------------------------------------------------------------------

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'store' });

export const DEFAULT_DATA_DIR = process.env.DATA_DIR || '/data';

export class TaskIdStore {
  constructor(dataDir = DEFAULT_DATA_DIR) {
    this.dataDir = dataDir;
    this.file = join(dataDir, 'task-ids.json');
    this.ids = null;
  }

  async load() {
    if (this.ids) {
      return this.ids;
    }
    try {
      const parsed = JSON.parse(await readFile(this.file, 'utf8'));
      this.ids = parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
      if (err.code !== 'ENOENT') {
        logger.warn(`Unreadable ${this.file}, starting from an empty map`);
      }
      this.ids = {};
    }
    return this.ids;
  }

  async get(id) {
    return (await this.load())[id];
  }

  async set(id, taskKey) {
    await this.load();
    this.ids[id] = taskKey;
    await this.save();
  }

  async delete(id) {
    await this.load();
    if (id in this.ids) {
      delete this.ids[id];
      await this.save();
    }
  }

  async save() {
    await mkdir(this.dataDir, { recursive: true });
    // Write then rename: a crash mid-write never leaves a truncated file.
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, JSON.stringify(this.ids, null, 2));
    await rename(tmp, this.file);
  }
}
