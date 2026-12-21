import {profiles,type VehicleKind} from "./trafficRoutes.js";

export type RoadVehicleKind=VehicleKind|"private"|"truck";

// Keep city traffic, island traffic, and passenger trips on one pixel scale.
export function vehiclePixelWidth(kind:RoadVehicleKind) {
  if(kind==="truck") return 282;
  const tall=kind==="bus"||kind==="ambulance";
  const sourceWidth=tall?144:80;
  const reference=tall?(kind==="bus"?44:31):23;
  return sourceWidth*profiles[kind].length*32/reference;
}
