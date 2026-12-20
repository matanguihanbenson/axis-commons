// One shared simulation clock drives the calendar, including after a reconnect.
export const DAY_MS=240000;
const seasons=["Spring","Summer","Autumn","Winter"] as const;
const forecasts=[
  ["Clear","Drizzle","Overcast","Clear","Rain","Clear"],
  ["Clear","Clear","Cloudy","Rain","Clear","Clear"],
  ["Overcast","Clear","Rain","Cloudy","Drizzle","Clear"],
  ["Snow","Overcast","Snow","Clear","Cloudy","Snow"]
] as const;
const light=[
  [0,0x7f84bd],[4.5,0x767fb7],[5.8,0xdf93a2],[7,0xffd3ac],[8.5,0xfff9ed],
  [12,0xffffff],[15.5,0xfff7eb],[17.6,0xffbc81],[18.5,0xea8791],[19.6,0x8588bd],[24,0x7f84bd]
];
export function climateAt(ms:number) {
  const days=ms/DAY_MS;
  const day=Math.floor(days),season=seasons[day%4];
  const hour=((days-day)*24+8)%24;
  const phase=hour<5 || hour>=19.5?"Night":hour<7.5?"Sunrise":hour<12?"Morning":
    hour<16.5?"Afternoon":"Sunset";
  const weather=forecasts[day%4][Math.floor((days-day)*6)];
  const right=light.findIndex(([h])=>h>hour);
  const [start,c]=light[right-1],[end,d]=light[right];
  const f=(hour-start)/(end-start);
  const cloud=weather==="Clear" || weather==="Snow"?1:weather==="Cloudy"?.94:.87;
  let tint=0;
  for(const shift of [16,8,0]) tint|=Math.round((((c>>shift)&255)*(1-f)+((d>>shift)&255)*f)*cloud)<<shift;
  const minutes=Math.floor(hour*60);
  const pad=(n:number)=>String(n).padStart(2,"0");
  return {season,weather,hour,phase,tint,night:hour<6.3 || hour>17.7,
    time:pad(Math.floor(minutes/60))+":"+pad(minutes%60)};
}
