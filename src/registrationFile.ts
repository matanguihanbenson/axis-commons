import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from "node:fs";
import type { ParkingFiles } from "./world/city/playerCars.js";

// The per-port game fixture never reads or writes the development world's cars.
export function registrationFile(folder:string):ParkingFiles {
  const name=folder+"/cars.json";
  return {
    load() { return existsSync(name)?JSON.parse(readFileSync(name,"utf8")):[]; },
    save(rows) {
      mkdirSync(folder,{recursive:true});
      writeFileSync(name+".tmp",JSON.stringify(rows));
      renameSync(name+".tmp",name);
    }
  };
}
