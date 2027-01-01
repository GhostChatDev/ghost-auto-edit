// Runs one job at a time: while one is still going, another is left out, so an older save can't finish last.
export function oneAtATime() {
  let busy = false;
  return async (job: () => Promise<void>): Promise<void> => {
    if (busy) return;
    busy = true;
    try { await job(); } finally { busy = false; }
  };
}
