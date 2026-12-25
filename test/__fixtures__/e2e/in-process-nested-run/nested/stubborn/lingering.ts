import { setTimeout } from 'node:timers/promises';

await setTimeout(5000);
console.log('left behind');
console.error('left behind');
