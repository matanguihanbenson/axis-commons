import {profiles,type VehicleKind} from "./trafficRoutes.js";

export type RoadVehicleKind=VehicleKind|"private"|"truck";

// The projecting canvas includes transparent space for turns. Keep the
// painted bumpers inside the host footprint, including when parked.
export const truckProjection={span:237,bumperLength:148,coverage:.89};

// Keep city traffic, island traffic, and passenger trips on one pixel scale.
export function vehiclePixelWidth(kind:RoadVehicleKind) {
  if(kind==="truck") return profiles.truck.length*64*truckProjection.coverage*
    truckProjection.span/truckProjection.bumperLength;
  const tall=kind==="bus"||kind==="ambulance";
  const sourceWidth=tall?144:80;
  const reference=tall?(kind==="bus"?44:31):23;
  return sourceWidth*profiles[kind].length*32/reference;
}
