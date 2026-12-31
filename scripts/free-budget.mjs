import {estimate,free} from "../dist/scripts/freeBudget.js";
import {pilot} from "../dist/src/world/pilot.js";
const cases=[
  [2,2,2,2,4],
  [100,1,12,10,1],
  [120,1,12,12,1],
  [100,1,12,10,4],
  [100,1,24,10,1],
  [100,24,24,100,0.1],
  [100,24,24,100,0.25],
  [100,24,24,100,4],
];
const regular=process.argv.includes("--regular");
const kape=process.argv.includes("--kape");
const args=process.argv.slice(2).filter(s=>s!=="--regular" && s!=="--kape");
if(args.length && args.length!==5) throw Error("Use players, hours each, active hours, peak players and actions per second each.");
console.log("Daily estimates for one shared object, five islands, pilot cap",pilot.connections);
console.log("Account allowances",free);
console.table((args.length?[args.map(Number)]:cases).map(([players,hours,activeHours,peak,actionsPerSecond])=>{
  const input={players,hours,activeHours,peak,actionsPerSecond};
  // The existing action rate includes work, purchases and decorating.
  // Stress one continuously staffed pair at two tickets per minute,
  // plus ten purchases or room changes per member-hour. Budget two
  // rows per account write even for later updates of an existing row.
  const other=kape?{writes:Math.ceil(activeHours*120*4+players*hours*10*2)}:{};
  const {totals,status,capacity,exceeded}=estimate({...input,regular,other});
  return {...input,...totals,status,reason:[...capacity?["pilot cap"]:[],...exceeded].join(", ")};
}));
console.log(regular?"Regular cadence only. Gaps and bursts require additional reserves.":"Includes full idle heartbeat and sweep reserves.");
if(kape) console.log("Includes 120 shared tickets per active hour and 10 furniture changes per player-hour. Include these actions in the selected input rate.");
console.log("Assumed reserves and thresholds are in docs/worker-capacity.md. No live account data queried.");
