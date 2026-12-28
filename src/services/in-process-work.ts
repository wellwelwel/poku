import type { InProcessFile } from '../@types/in-process-file.js';
import { setTimeout as sleep } from 'node:timers/promises';
import { watchProcessEnd } from './in-process-end.js';

const callingFileReactionTime = 10;
const reactionSteps = 25;

export const waitForReaction = async (): Promise<void> => {
  for (let step = 0; step < reactionSteps; step++) await undefined;
};

export const hasOpenWork = ({
  origin,
  openBlocks,
  nestedRuns,
}: InProcessFile): boolean =>
  nestedRuns > 0 || (openBlocks > 0 && !origin.callingFile);

const waitForChange = async (file: InProcessFile): Promise<void> => {
  const { nestedRuns } = file;

  await new Promise<void>((resolve) => {
    file.onWorkEnd = resolve;
  });

  if (file.nestedRuns < nestedRuns) await sleep(callingFileReactionTime);
  else await waitForReaction();
};

export const handOverBlocks = (file: InProcessFile): void => {
  if (file.openBlocks === 0) return;

  file.origin.callingFile?.trackBlock(
    new Promise((resolve) => {
      file.onWorkEnd = resolve;
    })
  );
};

export const waitForOpenWork = async (file: InProcessFile): Promise<void> => {
  watchProcessEnd();

  while (hasOpenWork(file)) await waitForChange(file);
};
