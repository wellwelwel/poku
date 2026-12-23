import type { Code } from '../@types/code.js';
import type { Results } from '../@types/plugin.js';
import { peekAssertionCapture } from '../configs/assertion-capture.js';
import { timespan } from '../configs/poku.js';
import { results } from '../configs/results.js';

export const runTotals = (code: Code): Results =>
  peekAssertionCapture()
    ? { code, timespan: { ...timespan }, results: { ...results } }
    : { code, timespan, results };
