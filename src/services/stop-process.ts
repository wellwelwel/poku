import type { ChildProcess } from 'node:child_process';
import process from 'node:process';
import { setTimeout } from 'node:timers';

const reactionTime = 1000;
const stoppedProcesses = new Set<ChildProcess>();

const endProcess = (child: ChildProcess): void => {
  child.kill('SIGKILL');
  child.stdout?.destroy();
  child.stderr?.destroy();
};

export const stopProcess = (child: ChildProcess): void => {
  stoppedProcesses.add(child);
  child.once('close', () => stoppedProcesses.delete(child));
  child.kill();

  setTimeout(() => {
    endProcess(child);
  }, reactionTime).unref();
};

process.on('exit', () => {
  stoppedProcesses.forEach(endProcess);
});
