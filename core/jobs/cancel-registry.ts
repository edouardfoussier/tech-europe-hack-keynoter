// In-memory map of jobId → AbortController for jobs currently running on
// this process. Lost on restart (acceptable for v0.1; matches the broader
// "in-process orchestrator" model).

const controllers = new Map<string, AbortController>();

export const registerJob = (jobId: string): AbortController => {
  const ac = new AbortController();
  controllers.set(jobId, ac);
  return ac;
};

export const unregisterJob = (jobId: string): void => {
  controllers.delete(jobId);
};

export const abortJob = (jobId: string): boolean => {
  const ac = controllers.get(jobId);
  if (!ac) return false;
  ac.abort();
  return true;
};
