// The two isolated clients see the same clock and the full running city.
// Begin with a scheduled westbound bus already waiting at the curb, so that
// dispatch distance does not consume the entire two-minute storm.
import { City } from "../dist/src/world/city/simulation.js";
import {observeTraffic} from "./traffic-observer.mjs";
import { laneY } from "../dist/src/world/city/trafficRoutes.js";
import { plaza, routeById } from "../dist/src/world/city/transit.js";
const step=City.prototype.step;
let bus;
City.prototype.step=function(...args) {
  if(this.clock===0) {
    // Start the storm with both players present. All sampled phases
    // advance using the normal host budget, including waits for traffic.
    if(args[1].length<2) return;
    if(process.env.FPS_SKY==="rain") this.clock=5_011_000;
    if(process.env.FPS_ISLANDS) return step.apply(this,args);
    bus=this.fleet.find(v=>v.road.id==="plaza-avenue" && v.direction<0 && v.kind==="bus");
    Object.assign(bus,{x:plaza.x+1,stop:plaza.x+1,served:false,speed:0,state:"service",serviceTime:0});
    bus.y=laneY(bus,bus.x);
    if(process.env.FPS_ABOARD==="1") {
      // A separate rendering scenario starts with two booked passengers.
      // Run normal simulation ticks up to departure, before sampling frames.
      for(const id of ["ana","ben"]) this.book(id,routeById.get("bus/park/fair"));
      step.call(this,7300,args[1],args[2]);
    }
  }
  // Keep doors open between the two asynchronous browser requests. Once
  // both clients have booked, measure normal boarding and traffic movement.
  if(bus?.request && this.bookings.has("ana") && this.bookings.has("ben")) bus=undefined;
  if(bus) bus.serviceTime=0;
  const result=step.apply(this,args);
  if(process.env.FPS_ISLANDS) observeTraffic(args[4],this.clock,process.env.FPS_ISLANDS);
  return result;
};
