// Normalized regions on the cropped sprite. Blue paint, signage, pools,
// roof panels and awnings are outside the glazing regions.
export function glazing(name:string,u:number,v:number) {
  if(v>.935) return false;
  switch(name) {
    case "clinic":
      return (v>.31 && v<.54 && (u>.11 && u<.22 || u>.64 && u<.9)) ||
        v>.695 && u>.27 && u<.53 || v>.57 && u>.65 && u<.9;
    case "books":
      return v>.32 && v<.54 && (u>.16 && u<.29 || u>.39 && u<.57 || u>.73 && u<.84) ||
        v>.65 && u>.21 && u<.64;
    case "post":return v>.6 && (u>.48 && u<.65 || u>.825 && u<.93);
    case "mart":return v>.3 && v<.52 || v>.69;
    case "arcade":return v>.61 && u<.65;
    case "dessert":case "kape":return v>.65;
    case "office":case "hospital":return v>.17+(.5-Math.abs(u-.5))*.25;
    case "museum":return v>.47 && (u>.69 || u<.15);
    case "mall":return v>.32;
    case "hotel":return v>.245+Math.min(.13,Math.min(u,1-u)*.24);
    case "tower":return v>.2 && v<.37 || v>.77;
    case "station":return v>.48;
    case "gate":return false;
    default:return v>.26;
  }
}

// A connected pane always gets a single light source, independent of
// camera position or clock. Mullions and painted reflections stay visible.
export function windowLight(source:ImageData,name:string,out:Uint8ClampedArray) {
  const {data,width:w,height:h}=source;
  const panes=new Uint8Array(w*h),queue=new Int32Array(w*h);
  const neutral=name==="clinic" || name==="hospital";
  for(let p=0;p<panes.length;p++) {
    const i=4*p;
    if(!data[i+3]) continue;
    const r=data[i],g=data[i+1],b=data[i+2];
    const v=Math.floor(p/w)/h;
    if(b>=r+14 && g>=r+9 && g>=80 && b>=90 && g>b*.62 && glazing(name,p%w/w,v))
      panes[p]=1;
    else if(r>=219 && g>=140 && r-b>85 && v>.4) panes[p]=2;
  }
  // A reflection can leave a one-pixel hole. Bridge only pixels enclosed
  // by the same material, preserving dark mullions between adjacent panes.
  for(let p=w+1;p<panes.length-w-1;p++) {
    if(panes[p] || !data[p*4+3] || data[p*4+1]<75) continue;
    const kind=panes[p-1];
    if(kind && panes[p+1]===kind && panes[p-w]===kind && panes[p+w]===kind) panes[p]=kind;
  }
  let n=0,material=0;
  function visit(p:number) {
    if(panes[p]!==material) return;
    panes[p]=0;
    queue[n++]=p;
  }
  for(let p=0;p<panes.length;p++) {
    if(!panes[p]) continue;
    material=panes[p];
    n=0;
    visit(p);
    for(let j=0;j<n;j++) {
      const q=queue[j];
      if(q%w) visit(q-1);
      if(q%w!==w-1) visit(q+1);
      visit(q-w);visit(q+w);
    }
    if(n<Math.max(4,w*h/11000)) continue;
    if(material===2) {
      for(let j=0;j<n;j++) {
        const i=4*queue[j];
        out[i]=255;out[i+1]=data[i+1]+32;out[i+2]=data[i+2]+12;out[i+3]=116;
      }
      continue;
    }
    const shade=(p*17+n*7)%11;
    if((name==="office" || name==="hotel") && shade<3) continue;
    for(let j=0;j<n;j++) {
      const i=4*queue[j],luma=data[i+1];
      out[i]=219+luma*.2;
      out[i+1]=(neutral?186:137+shade*4)+luma*.24;
      out[i+2]=(neutral?119:49+shade*5)+luma*.27;
      out[i+3]=144+luma*.34;
    }
  }
}
