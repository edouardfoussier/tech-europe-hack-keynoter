import { AsyncLocalStorage } from "node:async_hooks";
import pino from "pino";

export type LogContext = {
  requestId?: string;
  jobId?: string;
  stage?: string;
};

const storage = new AsyncLocalStorage<LogContext>();

const isDev = process.env.NODE_ENV !== "production";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (isDev ? "debug" : "info"),
  transport: isDev
    ? { target: "pino-pretty", options: { colorize: true, singleLine: false } }
    : undefined,
  mixin() {
    return storage.getStore() ?? {};
  },
});

export const withLogContext = <T>(ctx: LogContext, fn: () => T): T => {
  const merged = { ...(storage.getStore() ?? {}), ...ctx };
  return storage.run(merged, fn);
};

export const getLogContext = (): LogContext => storage.getStore() ?? {};
