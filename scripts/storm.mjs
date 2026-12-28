// Only loaded by the isolated two-client storm fixture. Sample the same
// wet evening on both sides without changing simulation or animation time.
export function storm(source) {
  const start=/function climateAt\([^)]*\)\s*\{/;
  if(!start.test(source)) throw Error("Missing climate function in storm fixture");
  return source.replace(start,"$&\n  ms=5_070_000; date=undefined;");
}

export function load(url,context,next) {
  const result=next(url,context);
  if(!url.endsWith("/src/world/city/climate.js")) return result;
  const apply=r=>({...r,source:storm(String(r.source))});
  return result.then?result.then(apply):apply(result);
}
