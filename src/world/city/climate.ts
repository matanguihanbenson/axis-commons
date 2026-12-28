// The live host supplies its UTC date. Isolated fixtures cycle the twelve
// monthly forecasts so tests can sample all seasons without changing the host.
const HOUR=60000;
export const DAY_MS=24*HOUR;
export const YEAR_MS=12*DAY_MS;
const months=["January","February","March","April","May","June","July","August","September","October","November","December"];
const means=[-5,-2,9,11,16,21,25,23,18,12,6,-3];
const seasons=["Winter","Spring","Summer","Autumn"] as const;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
// Each two-hour cell describes a passing front. Temperature determines
// whether its precipitation falls as snow or liquid.
const fronts=[
  "223331100232","110023110032","001002310010","010201003211",
  "110023213000","001100002331","100003210010","000111003300",
  "032110000231","001201003320","233210011230","011233322113"
];
function conditions(index:number) {
  const month=Math.floor(index/1440)%12,hour=index%1440/60;
  const strength=Number(fronts[month][Math.floor(hour/2)]);
  const temperature=means[month]+4*Math.cos((hour-14)*Math.PI/12)-strength*.6;
  const rate=[0,0,1.7,6.5][strength];
  const frozen=temperature<=0;
  const weather=rate ? frozen?"Snow":strength===2?"Drizzle":"Rain":strength?"Cloudy":"Clear";
  return {month,hour,weather,temperature,rain:frozen?0:rate,snowfall:frozen?rate:0};
}

// Millimetres of liquid water equivalent. Retain a thin film on asphalt,
// shed excess into drains and melt the snowpack before evaporating runoff.
// Street crews remove snow above 28 mm of retained water equivalent.
export function deposit(water:number,snow:number,air:ReturnType<typeof conditions>,hours:number) {
  const warmth=Math.max(0,air.temperature);
  const melt=Math.min(snow,warmth*.85*hours);
  const runoff=Math.max(0,water-.35)*1.6;
  const evaporation=.13+warmth*.038;
  return {snow:Math.min(28,Math.max(0,snow+air.snowfall*hours-melt)),
    water:Math.max(0,Math.min(5,water+(air.rain-runoff-evaporation)*hours+melt))};
}
const yearMinutes=12*1440;
// The reference year starts from a dry summer. Store hourly anchors
// lazily, never 17,280 minute records at isolate startup. The extra
// midnight preserves continuity at the December to January boundary.
const anchors:Surface[]=[];
let lastMinute=-1,lastGround:Surface;
function forecastGround(minute:number):Surface {
  if(minute===lastMinute) return lastGround;
  const end=minute || yearMinutes;
  const hour=Math.floor(end/60);
  if(!anchors.length) {
    let initial={water:0,snow:0};
    for(let m=6*1440;m<yearMinutes;m++)
      initial=deposit(initial.water,initial.snow,conditions(m),1/60);
    anchors.push(initial);
  }
  while(anchors.length<=hour) {
    let state=anchors.at(-1)!;
    for(let m=(anchors.length-1)*60;m<anchors.length*60;m++)
      state=deposit(state.water,state.snow,conditions(m),1/60);
    anchors.push(state);
  }
  let state=anchors[hour];
  for(let m=hour*60;m<end;m++) state=deposit(state.water,state.snow,conditions(m),1/60);
  lastMinute=minute;
  return lastGround=state;
}
const light=[
  [0,0x827985],[4.5,0x776f7c],[5.8,0xdf93a2],[7,0xffd3ac],[8.5,0xfff9ed],
  [12,0xffffff],[15.5,0xfff7eb],[17.6,0xffbc81],[18.5,0xe99782],[19.6,0x947c87],[24,0x827985]
];
// The live host supplies one UTC calendar date to every district. Keep
// the playable daylight cycle independent from the seasonal calendar.
// Local weather fixtures can still traverse a whole year with only a clock.
export type Surface={water:number;snow:number};
export function climateAt(ms:number,date?:string,surface?:Surface,elapsed=0) {
  const minute=date?(Number(date.slice(5,7))-1)*1440+(ms/1000+480)%1440:
    (ms%YEAR_MS/1000+2*1440+480)%yearMinutes;
  const index=Math.floor(minute);
  const air=conditions(minute);
  const {month,hour,weather}=air;
  const season=seasons[Math.floor(((month+1)%12)/3)];
  // Live streets retain accumulation across midnight and calendar changes.
  // Unseeded fixtures can still sample a forecast directly at any time.
  const startSurface=surface??forecastGround(index);
  const {water,snow}=surface && !elapsed?surface:deposit(startSurface.water,startSurface.snow,
    surface?air:conditions(index),surface?elapsed/HOUR:(minute-index)/60);
  const wet=clamp(water/2.2),cover=clamp(snow/18);
  // Approximate treated traffic lanes. Snow remains deepest at the edges.
  const grip=(1-.24*wet)*(1-.46*cover);
  // Automatic lighting overlaps twilight so lamps are already on at dusk.
  const lights=hour<12?clamp((7-hour)/1.2):clamp((hour-17.2)/1.3);
  const phase=hour<5 || hour>=19.5?"Night":hour<7.5?"Sunrise":hour<12?"Morning":
    hour<16.5?"Afternoon":"Sunset";
  let tint:number|undefined,time:string|undefined;
  return {season,weather,hour,phase,month:months[month],temperature:air.temperature,
    water,snow,cover,wet,grip,lights,night:lights>0,
    get tint(){return tint??=skyTint(hour,weather);},
    get time(){return time??=displayTime(Math.floor(minute%1440));}};
}

// UI-only values never need to be evaluated by traffic physics.
function skyTint(hour:number,weather:string) {
  const right=light.findIndex(([h])=>h>hour);
  const [start,c]=light[right-1],[end,d]=light[right];
  const f=(hour-start)/(end-start);
  const cloud=weather==="Clear" || weather==="Snow"?1:weather==="Cloudy"?.94:.87;
  let tint=0;
  for(const shift of [16,8,0]) tint|=Math.round((((c>>shift)&255)*(1-f)+((d>>shift)&255)*f)*cloud)<<shift;
  return tint;
}

function displayTime(minutes:number) {
  const pad=(n:number)=>String(n).padStart(2,"0");
  return pad(Math.floor(minutes/60))+":"+pad(minutes%60);
}
