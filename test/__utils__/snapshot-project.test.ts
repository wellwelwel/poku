import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, normalize } from 'node:path';
import process from 'node:process';
import { GLOBAL } from '../../src/configs/poku.js';
import { escapeRegExp } from '../../src/parsers/escape-regexp.js';
import { runner } from '../../src/parsers/get-runner.js';
import { ext, inspectCLI, inspectPoku, stripAnsi } from './capture-cli.test.js';

const imports = `import {
  assert,
  describe,
  it,
  poku,
  retry,
  strict,
} from '../../../../src/modules/index.js';
import {
  captureAssertions,
  registerSerializer,
} from '../../../../src/modules/plugins.js';
`;

const header =
  '// Poku Snapshot v1, https://poku.io/docs/documentation/assert/snapshot\n';

const readIfPresent = async (path: string): Promise<string | undefined> => {
  try {
    return await readFile(path, 'utf8');
  } catch {
    return;
  }
};

export const createEnv = (env: Record<string, string> = {}) => ({
  ...process.env,
  CI: '',
  FILTER: '',
  POKU_UPDATE_SNAPSHOT: '',
  ...env,
});

export const contentOf = (entries: Record<string, string>): string =>
  Object.entries(entries).reduce(
    (content, [name, value]) =>
      `${content}\nexports[\`${name}\`] = \`${value}\`;\n`,
    header
  );

export const createSnapshotProject = async (
  name: string,
  { isDenoAllowedToWrite = true } = {}
) => {
  const directory = `test/__fixtures__/.temp/snapshot-${name}`;
  const locate = (file: string) => `__snapshots__/${file}.test.${ext}.snap`;
  const patternOf = (path: string) =>
    escapeRegExp(normalize(`${directory}/${path}`));
  const read = (path: string) => readIfPresent(`${directory}/${path}`);

  const write = async (path: string, content: string) => {
    const target = `${directory}/${path}`;

    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content, 'utf8');
  };

  if (isDenoAllowedToWrite) GLOBAL.configs.deno = { allow: ['all'] };

  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });

  return {
    directory,
    patternOf,
    patternOfSnapshot: (file: string) => patternOf(locate(file)),
    write,
    read,
    writeTest: (file: string, body: string) =>
      write(`${file}.test.${ext}`, `${imports}\n${body}`),
    writeSnapshot: (file: string, content: string) =>
      write(locate(file), content),
    readSnapshot: (file: string) => read(locate(file)),
    run: async (options = '', env: Record<string, string> = {}) => {
      const { exitCode, stdout, stderr } = await inspectPoku(
        `${directory} --debug ${isDenoAllowedToWrite ? '--denoAllow=all' : ''} ${options}`,
        { env: createEnv(env) }
      );

      return { exitCode, output: stripAnsi(stdout + stderr) };
    },
    runDirectly: async (file: string, options = '') => {
      const { exitCode, stdout, stderr } = await inspectCLI(
        [...runner(`_.${ext}`), `${directory}/${file}.${ext}`, options]
          .join(' ')
          .trim(),
        { env: createEnv() }
      );

      return { exitCode, output: stripAnsi(stdout + stderr) };
    },
    remove: () => rm(directory, { recursive: true, force: true }),
  };
};
