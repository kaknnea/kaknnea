import { test } from '@playwright/test';

const BACKEND_URL = 'http://localhost:8081';

export async function isBackendUp(): Promise<boolean> {
  try {
    const res = await fetch(`${BACKEND_URL}/actuator/health`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Skips the test with a clear message when Spring Boot is not reachable. */
export async function skipIfNoBackend() {
  const up = await isBackendUp();
  test.skip(!up, 'Spring Boot backend not reachable on port 8081 — start it first');
}
