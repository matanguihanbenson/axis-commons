export type SavedSeat={seat:string;member:string;held_until:number|null};

// Release old assignments first. Two members can swap seats in one flush,
// and SQLite enforces unique seats and members after each statement.
export function seatChanges(before:Map<string,SavedSeat>,after:Map<string,SavedSeat>) {
  const release:string[]=[],add:SavedSeat[]=[],update:SavedSeat[]=[];
  for(const [seat,row] of before)
    if(after.get(seat)?.member!==row.member) release.push(seat);
  for(const [seat,row] of after) {
    const old=before.get(seat);
    if(old?.member!==row.member) add.push(row);
    else if(old.held_until!==row.held_until) update.push(row);
  }
  return {release,add,update};
}
