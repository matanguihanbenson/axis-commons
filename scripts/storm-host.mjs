import * as modules from "node:module";
import {load} from "./storm.mjs";
if(modules.registerHooks) modules.registerHooks({load});
else modules.register("./storm.mjs",import.meta.url);
