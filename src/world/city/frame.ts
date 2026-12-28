import type { Point } from "../../protocol.js";
import type { Mode } from "./transit.js";
import type { TrafficVehicle } from "./traffic.js";
import type { VehicleKind } from "./trafficRoutes.js";

export interface ActorPose extends Point {
  id: string;
  sprite: string;
  action: string;
  facing: number;
  phase: number;
  callId?:string;
  label?: string;
  home?:[number,number,number];
  vehicleModel?:number;
  opacity?: number;
  dy?: number;
}


export type Stage="incident"|"waiting"|"responding"|"helping"|"leaving"|"unloading"|"complete";
export interface CallView extends Point {
  id:string;
  kind:VehicleKind;
  road:string;
  at:number;
  curb:number;
  destination:number;
  destinationY?:number;
  stage:Stage;
  reason:string;
  vehicle?:string;
}

export interface RiderView {
  id:string;
  npc:boolean;
  line:string;
  pickup?:{from:Point;to:Point;call:string;driver?:number;path?:Point[]};
  mode:Mode;
  vehicle?:string;
  wait:number;
  platformSlot?:number;
  liftAt?:number;
  exitAt?:number;
}

export type MotorPose=[id:string,x:number,y:number,heading:number,kind:TrafficVehicle["kind"]|"cycle"|"motorbike",
  model:number,speed:number,unloading?:number,door?:number];
export interface CityFrame {
  place?:string;
  motors?:MotorPose[];
  journey?:import("./voyage.js").View;
  type:"city";
  date?:string;
  surface?:import("./climate.js").Surface;
  clock:number;
  serverNow:number;
  drivers?:Array<{index:number;id:string;model:number}>;
  cars:[number,number,TrafficVehicle["state"],string|undefined,1|-1,number,number?,string?,number?,number?,number?][];
  actors:ActorPose[];
  calls:CallView[];
  riders:RiderView[];
  vehicles?:import("./decks.js").GarageView["vehicles"];
  windows?:Record<string,number>;
  waves:string[];
}

export const purpose = {
  taxi: ["Shopping finished", "Taxi, please!", "Taxi on the way", "Getting in", "Ride complete"],
  police: ["Walking home", "Bag stolen!", "Patrol responding", "Taking a report", "Report filed"],
  ambulance: ["Out for a walk", "Bike accident!", "Medic on the way", "First aid", "To the hospital"],
  bus: ["Going to work", "Waiting for bus", "Bus approaching", "Boarding", "Trip complete"]
};
