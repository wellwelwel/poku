import { AssertionError } from 'node:assert';
import { it, poku } from '../../../../../../src/modules/index.js';
import { throwSharedFailure } from '../failure.js';

const failure = new AssertionError({ message: 'reason of the calling file' });

const throwOwnFailure = () => {
  throw failure;
};

it('test', throwOwnFailure);
it('test', throwSharedFailure);

await poku('shared-failure/failing', { noExit: true });

it('test', throwOwnFailure);
