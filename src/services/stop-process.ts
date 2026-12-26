import type { ChildProcess } from 'node:child_process';
import { setTimeout } from 'node:timers';
import { ensureListener } from './process-listener.js';

const reactionTime = 1000;
const stoppedProcesses = new Set<ChildProcess>();

const endProcess = (child: ChildProcess): void => {
  child.kill('SIGKILL');
  child.stdout?.destroy();
  child.stderr?.destroy();
};

const endStoppedProcesses = (): void => {
  stoppedProcesses.forEach(endProcess);
};

export const stopProcess = (child: ChildProcess): void => {
  stoppedProcesses.add(child);
  ensureListener('exit', endStoppedProcesses);
  child.once('close', () => stoppedProcesses.delete(child));
  child.kill();

  setTimeout(() => {
    endProcess(child);
  }, reactionTime).unref();
};
