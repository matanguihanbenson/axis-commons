// One hosted pilot across all places. Timing is shared with the local quota model.
export const pilot={
  connections:12,
  sessionCheckMs:15_000,
  heartbeatMs:60_000,
  replyTimeoutMs:90_000,
  staleMs:120_000,
  checkpointMs:30_000,
} as const;

export function heartbeat(now:number,lastReply:number,lastSend:number) {
  if(now-lastReply>pilot.replyTimeoutMs) return "close";
  return now-lastSend>=pilot.heartbeatMs?"ping":"wait";
}

export function sessionDue(now:number,checkedAt?:number) {
  return checkedAt===undefined || now-checkedAt>=pilot.sessionCheckMs;
}
