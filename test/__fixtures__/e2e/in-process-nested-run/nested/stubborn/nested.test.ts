import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { connect } from 'node:net';
import { extname } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { sleep } from '../../../../../../src/modules/index.js';
import { runner } from '../../../../../../src/parsers/get-runner.js';

const lingering = fileURLToPath(
  new URL(`lingering${extname(import.meta.url)}`, import.meta.url)
);
const [command, ...options] = runner(lingering);
const { PORT } = process.env;
const socket = PORT ? connect(Number(PORT), '127.0.0.1') : undefined;

process.on('SIGTERM', () => {});
spawn(command, [...options, lingering], { stdio: 'inherit' });

if (socket) await once(socket, 'connect');

console.log('ready');

await sleep(5000);
socket?.end('left behind');
