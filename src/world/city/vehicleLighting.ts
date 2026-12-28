// Headlamp emission follows the shared clock. Rain adds road reflections,
// but remains visually separate from the on/off switch for headlights.
export const vehicleHeadlights=(night:boolean,ambient:number)=>night?Math.max(.58,ambient):0;

// Reflect a vertical street across the screen, then turn the vehicle
// within the nearest quarter of the atlas. A negative direction always
// exposes the tail, regardless of which street supplied the pose.
export function roadOrientation(heading:number) {
  const x=Math.cos(heading),y=Math.sin(heading),vertical=Math.abs(y)>Math.abs(x);
  const direction=(vertical?y:x)<0?-1:1;
  const step=Math.PI/48;
  const yaw=Math.round(Math.atan2(direction*(vertical?x:y),direction*(vertical?y:x))/step)*step;
  return {vertical,direction,yaw} as const;
}
