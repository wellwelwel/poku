import { env } from 'node:process';
import { defineConfig } from '../../../../src/modules/index.js';
import { reporters } from './reporters.js';

export default defineConfig({ reporter: reporters[env.CAPTURE_REPORTER] });
