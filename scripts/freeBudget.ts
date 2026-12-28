import {pilot} from "../src/world/pilot.js";

// Daily allowances are shared with other applications in the account.
// https://developers.cloudflare.com/durable-objects/platform/pricing/
export const free={http:100_000,requests:100_000,reads:5_000_000,writes:100_000,gbSeconds:13_000};
type Usage=typeof free;
export type Scenario={
  players:number;hours:number;activeHours:number;peak:number;actionsPerSecond:number;
  // Extra usage beyond this scenario, including other applications.
  other?:Partial<Usage>;
};

export function estimate({players,hours,activeHours,peak,actionsPerSecond,other={}}:Scenario) {
  if(![players,peak].every(x=>Number.isSafeInteger(x) && x>0) ||
     ![hours,activeHours,actionsPerSecond,...Object.values(other)].every(x=>Number.isFinite(x) && x>=0) ||
     peak>players || activeHours>24 || hours>activeHours || players*hours>peak*activeHours || hours===0)
    throw Error("Use positive, feasible player counts and session hours within one day.");
  const seconds=hours*3600;
  const activeSeconds=activeHours*3600;
  const actions=Math.ceil(players*seconds*actionsPerSecond);
  // Allow the full idle heartbeat and idle revalidation rates even if
  // actions replace some or all of them. Include one resume per player.
  const idle=(interval:number)=>players*Math.ceil(seconds*1000/interval);
  const heartbeats=idle(pilot.heartbeatMs);
  const inbound=actions+players+heartbeats;
  const checkpoints=Math.ceil(activeSeconds*1000/pilot.checkpointMs);
  // Planning reserves, not per-user guarantees. Account separately for
  // heavier social activity, additional sessions and other applications.
  const http=4*players;
  const alarms=10*players;
  const totals={
    http:http+(other.http??0),
    requests:http+alarms+Math.ceil(inbound/20)+(other.requests??0),
    reads:4*(inbound+idle(pilot.sessionCheckMs))+500*players+(other.reads??0),
    writes:checkpoints+500*players+(other.writes??0),
    gbSeconds:activeSeconds*.128+(other.gbSeconds??0)
  };
  const keys=Object.keys(free) as Array<keyof Usage>;
  const exceeded=keys.filter(k=>totals[k]>free[k]);
  const pressure=Math.max(...keys.map(k=>totals[k]/free[k]));
  const capacity=peak>pilot.connections;
  const status=capacity || exceeded.length?"blocked":pressure>=.85?"close":pressure>=.70?"pause growth":"below 70%";
  return {actions,heartbeats,inbound,checkpoints,totals,exceeded,capacity,status};
}
