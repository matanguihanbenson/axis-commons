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
const args=process.argv.slice(2).filter(s=>s!=="--regular");
if(args.length && args.length!==5) throw Error("Use players, hours each, active hours, peak players and actions per second each.");
console.log("Daily estimates for one shared object, five islands, pilot cap",pilot.connections);
console.log("Account allowances",free);
console.table((args.length?[args.map(Number)]:cases).map(([players,hours,activeHours,peak,actionsPerSecond])=>{
  const input={players,hours,activeHours,peak,actionsPerSecond};
  const {totals,status,capacity,exceeded}=estimate({...input,regular});
  return {...input,...totals,status,reason:[...capacity?["pilot cap"]:[],...exceeded].join(", ")};
}));
console.log(regular?"Regular cadence only. Gaps and bursts require additional reserves.":"Includes full idle heartbeat and sweep reserves.");
console.log("Assumed reserves and thresholds are in docs/worker-capacity.md. No live account data queried.");
