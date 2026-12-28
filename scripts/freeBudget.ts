import {pilot} from "../src/world/pilot.js";

import {quotaState,type Usage} from "../src/world/freeQuota.js";
export {free} from "../src/world/freeQuota.js";
export type Scenario={
  players:number;hours:number;activeHours:number;peak:number;actionsPerSecond:number;
  // For a measured regular cadence only. Bursty inputs use idle reserves.
  regular?:boolean;
  // Extra usage beyond this scenario, including other applications.
  other?:Partial<Usage>;
};

export function estimate({players,hours,activeHours,peak,actionsPerSecond,regular=false,other={}}:Scenario) {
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
  const spacing=regular && actionsPerSecond>0?1000/actionsPerSecond:Infinity;
  const heartbeats=spacing<pilot.heartbeatMs?0:idle(pilot.heartbeatMs);
  const sweeps=spacing<pilot.sessionCheckMs?0:idle(pilot.sessionCheckMs);
  const inbound=actions+players+heartbeats;
  const checkpoints=Math.ceil(activeSeconds*1000/pilot.checkpointMs);
  // Planning reserves, not per-user guarantees. Account separately for
  // heavier social activity, additional sessions and other applications.
  const http=4*players;
  const meterWrites=Math.ceil(activeSeconds/60)+Math.floor((http+inbound)/2000)+players;
  const alarms=10*players;
  const totals={
    http:http+(other.http??0),
    requests:http+alarms+Math.ceil(inbound/20)+(other.requests??0),
    // One indexed session check per input and sweep. Reserve two extra
    // reads per action or resume, and keep the per-account reserve.
    reads:inbound+sweeps+2*(actions+players)+500*players+(other.reads??0),
    writes:checkpoints+meterWrites+500*players+(other.writes??0),
    gbSeconds:activeSeconds*.128+(other.gbSeconds??0)
  };
  const state=quotaState(totals);
  const {exceeded}=state;
  const capacity=peak>pilot.connections;
  const status=capacity || exceeded.length?"blocked":state.status;
  return {actions,heartbeats,inbound,checkpoints,meterWrites,totals,exceeded,capacity,status};
}
