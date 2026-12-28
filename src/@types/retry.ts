import type { AsyncLocalStorage } from 'node:async_hooks';

export type RetryConfig = {
  attempts: number;
  delay?: number;
};

export type RetryAttempt = {
  failed: boolean;
  hoisted: boolean;
  failures: number;
};

export type RetryScope = {
  parent: RetryScope | undefined;
  attempt: RetryAttempt | undefined;
  adoption: RetryAdoption | undefined;
  unrecovered: boolean;
};

export type RetryAttempts = Map<RetryScope, RetryAttempt | undefined>;

export type RetryAdoption = {
  retry: RetryScope;
  signature: string;
  failures: number;
  rerunOf: RetryAttempts | undefined;
};

export type RetryTracker = {
  storage: AsyncLocalStorage<RetryScope>;
  openScopes: Set<RetryScope>;
  pendingReruns: Map<string, RetryAttempts>;
  onExit: () => void;
};
