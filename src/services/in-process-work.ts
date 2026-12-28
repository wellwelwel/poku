import type { InProcessFile } from '../@types/in-process-file.js';
import { setTimeout as sleep } from 'node:timers/promises';
import { retries } from '../configs/retry.js';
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
  nestedRuns > 0 ||
  (!origin.callingFile && (openBlocks > 0 || retries.tracker !== undefined));

const waitForWorkOrIdle = async (file: InProcessFile): Promise<boolean> => {
  const { nestedRuns } = file;

  watchProcessEnd();

  const isIdle = await new Promise<boolean>((resolve) => {
    file.onWorkEnd = () => resolve(false);
    file.onProcessIdle = () => resolve(true);
  });

  file.onProcessIdle = undefined;

  if (file.nestedRuns < nestedRuns) await sleep(callingFileReactionTime);
  else await waitForReaction();

  return isIdle;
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
  let isIdle = false;

  while (!isIdle && hasOpenWork(file)) isIdle = await waitForWorkOrIdle(file);
};
