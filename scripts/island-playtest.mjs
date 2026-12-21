import {writeFileSync} from "node:fs";
import {setTimeout as wait} from "node:timers/promises";

export async function roundTrip(windows,until,results,label) {
  const players=["ana","ben"];
  const both=code=>Promise.all(windows.map(p=>p(code)));
  const read=()=>both("probe.read()");
  const save=()=>writeFileSync("dist/checks/fps-"+label+".json",JSON.stringify(results,null,2));
  const shots=new Set();
  const measure=async phase=>{
    const logs=await both("probe.take()");
    for(const [i,log] of logs.entries()) {
      const samples=new Map();
      for(let j=1;j<log.length;j++) {
        const r=log[j],last=log[j-1];
        if(!r.visible || !last.visible) continue;
        const key=[r.stage||"street",/Night.*Rain/.test(r.weather)?"rainy night":"other"].join(" / ");
        if(!samples.has(key)) samples.set(key,[]);
        samples.get(key).push(r.at-last.at);
      }
      for(const [stage,gaps] of samples) {
        const ms=gaps.reduce((s,t)=>s+t,0);
        gaps.sort((a,b)=>a-b);
        const row={phase,member:players[i],stage,seconds:+(ms/1000).toFixed(1),frames:gaps.length,
          fps:+(1000*gaps.length/ms).toFixed(1),p95ms:+gaps[Math.ceil(gaps.length*.95)-1].toFixed(1),
          worstMs:+gaps.at(-1).toFixed(1),over100ms:gaps.filter(g=>g>100).length};
        results.samples.push(row);
        console.log(JSON.stringify(row));
      }
    }
    save();
  };
  await both("probe.take().length");
  await wait(5000);
  await measure("plaza");
  // Keep measurements uncapped. On memory-constrained machines the two
  // windows may share the GPU at low cadence between measured intervals.
  const paced=process.argv.includes("--sampled");
  const speeds=async cap=>{if(paced) await both("probe.cap("+cap+")");};
  const samples=new Set();
  results.pacedBetweenSamples=paced;
  await speeds(5);
  const route=async(mode,to,target)=>{
    samples.clear();
    await both("probe.voyage("+JSON.stringify({kind:"voyage",mode,to,target})+")");
    const began=[false,false],crossed=[false,false],arrived=[false,false];
    let last="",next=0;
    try {
      await until(async()=>{
        const rows=await read();
        const stage=rows.map(r=>r.stage||r.place).join("/");
        if(last!==stage || Date.now()>next) {
          next=Date.now()+20000;last=stage;
          console.log(mode,stage,rows.map(r=>[r.clock,r.x.toFixed(1),r.y.toFixed(1),r.refusal]));
        }
        for(const [i,r] of rows.entries()) {
          if(r.stage) began[i]=true;
          if(r.stage==="Glass passage") crossed[i]=true;
          if(began[i] && !r.stage && r.place===to) arrived[i]=true;
          if(!began[i] && r.refusal) throw Error(r.refusal);
        }
        if(paced &&
          ["To the transit","Glass passage","To destination"].includes(rows[0].stage) && !samples.has(rows[0].stage)) {
          samples.add(rows[0].stage);
          await speeds(0);
          await wait(600);
          await both("probe.take().length");
          await wait(9000);
          await measure(mode);
          await speeds(5);
        }
        const r=rows[0];
        if(r.stage && (!r.stage.includes("passage") || r.u>.28 && r.u<.8)) {
          const name=mode+"-"+r.stage.replaceAll(" ","-");
          if(!shots.has(name)) {
            shots.add(name);
            await windows[0].capture("dist/checks/"+label+"-"+name+".png");
          }
        }
        return arrived.every(Boolean);
      },mode+" arrival",2400000);
      if(!crossed.every(Boolean)) throw Error("Missed passage on "+mode);
    } finally {
      if(!paced) await measure(mode);
      else await both("probe.take().length");
    }
  };
  await route("bus","isle/west",{x:214,y:74});
  // Pan the first test camera to a real unloading event. Do not move the
  // passenger, schedule the truck, or include screenshot time in FPS.
  const player=windows[0];
  const deadline=Date.now()+60000;
  while(Date.now()<deadline) {
    const bay=await player("probe.city.motors?.find(m=>m[4]==='truck' && m[7]!=null && m[7]<.7 && (m[1]===105 || m[1]===144))");
    if(bay) {
      console.log("Checking receiving bay",bay);
      await player("probe.inspect="+JSON.stringify({x:bay[1],y:bay[2]}));
      await wait(1100);
      await player.capture("dist/checks/"+label+"-unload.png");
      await player("probe.inspect=undefined");
      break;
    }
    await wait(500);
  }
  await route("taxi","town-square",{x:38,y:38});
  console.log("Two browser round trip complete",label);
}
