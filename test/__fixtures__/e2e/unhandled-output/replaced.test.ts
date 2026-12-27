import '../../../../src/modules/index.js';

console.error('uses the original stream');

Object.defineProperty(process, 'stderr', { value: { write: () => true } });

setTimeout(() => {
  throw new Error('boom');
});

setTimeout(() => {
  console.log('goes on after the error');
}, 50);
