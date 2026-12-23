import { defineConfig } from '../../../../src/modules/index.js';
import { withoutAssertionHooks } from './reporters.js';

export default defineConfig({ reporter: withoutAssertionHooks });
