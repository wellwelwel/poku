import type { ErrorHoist } from '../@types/error-hoist.js';
import {
  assertionCapture,
  peekAssertionCapture,
  peekOriginCapture,
} from './assertion-capture.js';
import { getSharedState } from './shared-state.js';

export const createErrorHoist = (): ErrorHoist => ({
  depth: 0,
  failed: false,
  failures: 0,
});

export const errorHoist = getSharedState('errorHoist', createErrorHoist());

export const peekErrorHoist = (): ErrorHoist => {
  if (!assertionCapture.storage) return errorHoist;

  return peekAssertionCapture()?.errorHoist ?? errorHoist;
};

export const isInsideDescribe = (): boolean => {
  if (errorHoist.depth > 0) return true;

  let capture = peekOriginCapture();

  while (capture?.errorHoist.depth === 0) capture = capture.parent;

  return capture !== undefined;
};
