import type { InProcessFile } from '../@types/in-process-file.js';
import type { FileSnapshotStore, SnapshotCore } from '../@types/snapshot.js';
import { dirname, relative, resolve } from 'node:path';
import { cwd } from '../configs/cwd.js';
import { releaseLargeBuffer } from './file-snapshot-text.js';
import { replaceFile } from './snapshot-file.js';
import {
  createStore,
  createStoreOpener,
  saveTo,
} from './snapshot-lifecycle.js';
import { findTestPath } from './snapshot-test-file.js';

const createFileStore = (
  core: SnapshotCore,
  owner: InProcessFile | undefined
): FileSnapshotStore | undefined => {
  const testPath = findTestPath(core, owner);

  if (!testPath) return;

  const store: FileSnapshotStore = {
    ...createStore(core, owner),
    directory: relative(cwd, dirname(testPath)),
    save: (changes) => {
      for (const change of changes) {
        const [location, text] = change;

        saveTo(location, store, [change], () =>
          replaceFile(resolve(cwd, location), text)
        );
      }
    },
    onClose: releaseLargeBuffer,
  };

  return store;
};

export const openFileStore = createStoreOpener(createFileStore);
