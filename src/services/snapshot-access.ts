import type { InProcessFile } from '../@types/in-process-file.js';
import { dirname } from 'node:path';
import { getRuntime } from '../parsers/get-runtime.js';

const denoRefusals = ['NotCapable', 'PermissionDenied'];

const denoAdvice = (
  access: 'read' | 'write',
  owner: InProcessFile | undefined
): string =>
  `Deno has no permission to ${access} it. ${
    owner
      ? `Without isolation, allow it in the command that runs Poku, with --allow-${access}`
      : `Allow it with --denoAllow=read,write,env,run,net, or with --allow-${access} when Deno runs the file directly`
  }`;

const hasCode = (error: unknown, code: string): boolean =>
  error instanceof Error && 'code' in error && error.code === code;

export const isMissing = (error: unknown): boolean => hasCode(error, 'ENOENT');

export const isAlreadyThere = (error: unknown): boolean =>
  hasCode(error, 'EEXIST');

export const explainRefusal = (
  error: unknown,
  access: 'read' | 'write',
  owner: InProcessFile | undefined
): string => {
  if (!(error instanceof Error)) return String(error);

  return denoRefusals.includes(error.name)
    ? denoAdvice(access, owner)
    : error.message;
};

export const findWriteRefusal = (
  path: string,
  owner: InProcessFile | undefined
): string | undefined => {
  if (getRuntime() !== 'deno') return;

  const { state } = Deno.permissions.querySync({
    name: 'write',
    path: dirname(path),
  });

  return state === 'granted' ? undefined : denoAdvice('write', owner);
};
