import {pilot} from "./pilot.js";
// Account allowances, shared with all other applications. Values from
// https://developers.cloudflare.com/durable-objects/platform/pricing/
export const free={http:100_000,requests:100_000,reads:5_000_000,writes:100_000,gbSeconds:13_000};
export type Usage=typeof free;
const day=86_400_000;
const meters=Object.keys(free) as (keyof Usage)[];
export function quotaState(usage:Usage,databaseBytes=0,reserve=0) {
  const pressure=Math.max(databaseBytes/1_000_000_000,...meters.map(k=>usage[k]/free[k]+reserve));
  const exceeded=meters.filter(k=>usage[k]>free[k]);
  const status=pressure>=.85?"close":pressure>=.70?"pause growth":"below 70%";
  return {exceeded,status,pressure};
}

export function emptyUsage(now:number) {
  return {day:Math.floor(now/day),http:0,inbound:0,alarms:0,reads:0,writes:0,activeMs:0};
}
export type Daily=ReturnType<typeof emptyUsage>;

export class DailyMeter {
  private at:number;
  private running=true;
  counters:Daily;
  constructor(now:number,saved?:Daily) {
    this.at=now;
    this.counters=saved?.day===Math.floor(now/day)?{...saved}:emptyUsage(now);
  }
  runningAt(now:number,running:boolean) {
    this.advance(now);
    this.running=running;
  }
  advance(now:number) {
    if(now<=this.at) return;
    const today=Math.floor(now/day);
    if(this.counters.day!==today) this.counters=emptyUsage(now);
    if(this.running) this.counters.activeMs+=now-Math.max(this.at,today*day);
    this.at=now;
  }
  usage():Usage {
    const {http,inbound,alarms,reads,writes,activeMs}=this.counters;
    return {http,requests:http+alarms+Math.ceil(inbound/20),reads,writes,gbSeconds:activeMs*.000128};
  }
}

// Explicit operator choice only. Missing values retain the small pilot.
// Reject invalid settings rather than accidentally opening additional slots.
export function admissionSettings(slots?:string,reserve?:string) {
  const capacity=Number(slots??pilot.connections),percent=Number(reserve??0);
  if(!Number.isInteger(capacity) || capacity<1 || capacity>100 ||
     !Number.isFinite(percent) || percent<0 || percent>100) return;
  return {capacity,reserve:percent/100};
}
