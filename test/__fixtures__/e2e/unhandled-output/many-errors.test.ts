import '../../../../src/modules/index.js';

for (let index = 1; index <= 11; index++)
  setTimeout(() => {
    throw new Error(`boom ${index}`);
  });
