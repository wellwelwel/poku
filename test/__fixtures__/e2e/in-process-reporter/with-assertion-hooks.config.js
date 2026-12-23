import { defineConfig } from '../../../../src/modules/index.js';
import { withAssertionHooks } from './reporters.js';

export default defineConfig({ reporter: withAssertionHooks });
