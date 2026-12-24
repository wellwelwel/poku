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
};

export type RetryTracker = {
  storage: AsyncLocalStorage<RetryScope>;
  openScopes: Set<RetryScope>;
};
