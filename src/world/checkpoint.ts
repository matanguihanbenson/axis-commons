import type {Point} from "../protocol.js";
import type {Surface} from "./city/climate.js";

// One recovery point per member, never a trail of movement or a client
// supplied destination. Live trips, messages and seat claims are ephemeral.
export interface Checkpoint {
  version:1;
  clock:number;
  surface?:Surface;
  members:Array<{id:string;place:string;position:Point}>;
}

export function readCheckpoint(data:unknown):Checkpoint {
  const v=data as Checkpoint;
  const valid=(x:number,max:number)=>Number.isFinite(x) && x>=0 && x<=max;
  if(!v || v.version!==1 || !Number.isSafeInteger(v.clock) || v.clock<0 ||
    v.surface!==undefined && (!v.surface || !valid(v.surface.water,5) || !valid(v.surface.snow,28)) ||
    !Array.isArray(v.members) || !v.members.every(row=>row && typeof row.id==="string" &&
      typeof row.place==="string" && Number.isSafeInteger(row.position?.x) && Number.isSafeInteger(row.position?.y)))
    throw Error("Invalid world save. The original file was left in place. Restore a valid version 1 checkpoint.");
  return v;
}
