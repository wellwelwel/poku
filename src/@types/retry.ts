export type RetryConfig = {
  attempts: number;
  delay?: number;
};

export type RetryContext = {
  failed: boolean;
  hoisted: boolean;
  failures: number;
};
