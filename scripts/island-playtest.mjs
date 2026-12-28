import {writeFileSync} from "node:fs";
import {setTimeout as wait} from "node:timers/promises";

export async function roundTrip(windows,until,results,label) {
  const players=["ana","ben"];
  const both=code=>Promise.all(windows.map(p=>p(code)));
  const read=()=>both("probe.read()");
  const save=()=>writeFileSync("dist/checks/fps-"+label+".json",JSON.stringify(results,null,2));
  const shots=new Set();
  const paced=process.argv.includes("--sampled");
  const capture=paced || process.argv.includes("--screenshots");
  const tail=[],pending=[[],[]],totals=[[],[]];
  results.slowFrames=[];
  results.captured=capture;
  results.pacedBetweenSamples=paced;
  const drain=async()=>{
    const logs=await both("probe.take()");
    for(const [i,rows] of logs.entries()) {
      for(const r of rows) {
        if(!paced && (!r.visible || r.cap || results.continuousStorm && !/Night.*Rain/.test(r.weather)))
          throw Error("Invalid continuous sample "+players[i]+" "+JSON.stringify(r));
        if(tail[i] && r.visible && tail[i].visible) {
          const gap=r.at-tail[i].at;
          pending[i].push({gap,stage:r.stage,weather:r.weather});
          totals[i].push(gap);
          if(gap>=100) results.slowFrames.push({player:players[i],gap,...r});
        }
        tail[i]=r;
      }
    }
  };
  const measure=async phase=>{
    await drain();
    for(const [i,log] of pending.entries()) {
      const samples=new Map();
      for(const r of log) {
        const key=[r.stage||"street",/Night.*Rain/.test(r.weather)?"rainy night":"other"].join(" / ");
        if(!samples.has(key)) samples.set(key,[]);
        samples.get(key).push(r.gap);
      }
      log.length=0;
      if(paced) tail[i]=undefined;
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
  // Include ordinary play in the same continuous log as both road legs.
  // Walk to adjacent tiles so both bookings can use nearby pickups.
  if(!paced) {
    const curb=[{x:38,y:43},{x:39,y:43}];
    const before=await read();
    await Promise.all(windows.map((p,i)=>p("probe.walk("+JSON.stringify(curb[i])+")")));
    await until(async()=>(await read()).every((r,i)=>r.x===curb[i].x && r.y===curb[i].y),
      "both players walking to the park pavement",60000);
    results.walk=before.map((r,i)=>Math.hypot(r.x-curb[i].x,r.y-curb[i].y));
    if(results.walk.some(d=>d<1)) throw Error("Missing walk");
    await measure("walk");
    const scales=[[],[]];
    for(const sign of [1,1,1,-1,-1,-1,-1,-1,1,1]) {
      await both("probe.zoom("+sign+")");
      await wait(800);
      (await read()).forEach((r,i)=>scales[i].push(r.scale));
    }
    results.zoom=scales.map(s=>[Math.min(...s),Math.max(...s)]);
    if(results.zoom.some(([a,b])=>!(b/a>1.45))) throw Error("Missing zoom");
    await measure("zoom");
  }
  const speeds=async cap=>{if(paced) await both("probe.cap("+cap+")");};
  const samples=new Set();
  await speeds(5);
  const route=async(mode,to,target)=>{
    samples.clear();
    await both("probe.voyage("+JSON.stringify({kind:"voyage",mode,to,target})+")");
    const began=[false,false],crossed=[false,false],arrived=[false,false];
    let last="",next=0,flush=0;
    try {
      await until(async()=>{
        if(!paced && Date.now()>=flush) {await drain();flush=Date.now()+10000;}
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
        if(capture && r.stage && (!r.stage.includes("passage") || r.u>.28 && r.u<.8)) {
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
  while(capture && Date.now()<deadline) {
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
  if(!paced) {
    results.total=totals.map((gaps,i)=>{
      gaps.sort((a,b)=>a-b);
      const ms=gaps.reduce((s,t)=>s+t,0);
      return {member:players[i],seconds:ms/1000,frames:gaps.length,fps:gaps.length*1000/ms,
        p95ms:gaps[Math.ceil(gaps.length*.95)-1],p99ms:gaps[Math.ceil(gaps.length*.99)-1],
        worstMs:gaps.at(-1),over100ms:gaps.filter(g=>g>=100).length};
    });
    console.log(results.total);
    save();
  }
  console.log("Two browser round trip complete",label);
}
