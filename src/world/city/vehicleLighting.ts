// Headlamp emission follows the shared clock. Rain adds road reflections,
// but remains visually separate from the on/off switch for headlights.
export const vehicleHeadlights=(night:boolean,ambient:number)=>night?Math.max(.58,ambient):0;
