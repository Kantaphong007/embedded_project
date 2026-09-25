/** Legacy and current firmware identify simulated events in their persisted note. */
export const isTestIntake = (log: { note?: string | null }): boolean =>
  /\bdry[\s-]*run\b/i.test(log.note || '');
