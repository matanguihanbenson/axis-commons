// Never advance signals or service clocks independently of the traffic
// they control. Repay late host callbacks over successive small batches.
// Long machine sleeps pause the simulation instead of replaying hours.
export function streetClock(start:number,batchMs=1200) {
  let last=start;
  return (now:number)=>{
    if(now<=last) return 0;
    last=Math.max(last,now-30000);
    const elapsed=Math.min(now-last,batchMs);
    last+=elapsed;
    return elapsed;
  };
}

// The Worker clock only advances at I/O boundaries. Arm the next wake
// before running physics and keep its phase anchored to the original epoch.
// Otherwise a slightly late 101 ms tick pays for a third collision step,
// and another full interval gets added after the work finishes.
export function streetSchedule(start:number) {
  const interval=100;
  let cursor=start;
  return (now:number)=>{
    if(now-cursor>30000) cursor=now-30000;
    const steps=Math.max(0,Math.min(2,Math.floor((now-cursor)/interval)));
    const elapsed=steps*interval;
    cursor+=elapsed;
    return {elapsed,delay:Math.max(1,Math.min(interval,cursor+interval-now))};
  };
}
