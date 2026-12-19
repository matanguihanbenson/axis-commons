export interface RateLimitState {
  messageCount: number;
  windowStart: number;
  violations: number;
}

export function allowMessage(
  state: RateLimitState,
  now: number,
  limit = 20,
  windowMs = 1000,
  maxViolations = 3
): { allowed: boolean; disconnect: boolean } {
  if (now - state.windowStart >= windowMs) {
    state.windowStart = now;
    state.messageCount = 0;
  }
  state.messageCount += 1;
  if (state.messageCount <= limit) {
    return { allowed: true, disconnect: false };
  }
  state.violations += 1;
  return { allowed: false, disconnect: state.violations >= maxViolations };
}
