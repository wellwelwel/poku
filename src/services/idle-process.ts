import { clearTimeout, setTimeout } from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';

const unevenPauses = [3, 5, 2, 7, 4];

let confirmedHolds = 0;
let holding = false;
let activityTimer: ReturnType<typeof setTimeout> | undefined;

const forgetHolds = (): void => {
  confirmedHolds = 0;
};

const holdProcess = async (pauses: number[]): Promise<void> => {
  holding = true;

  for (const pause of pauses) await sleep(pause);

  holding = false;
  activityTimer = setTimeout(forgetHolds, 1);
  activityTimer.unref();
};

export const confirmIdleProcess = (): boolean => {
  clearTimeout(activityTimer);

  if (holding) {
    forgetHolds();
    return false;
  }

  if (confirmedHolds === unevenPauses.length) {
    forgetHolds();
    return true;
  }

  confirmedHolds++;
  holdProcess(unevenPauses.slice(0, confirmedHolds));

  return false;
};
