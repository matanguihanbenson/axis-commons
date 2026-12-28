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
