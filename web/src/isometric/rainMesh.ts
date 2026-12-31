// The shower texture repeats. Draw only cells containing a streak or its
// linear filtering fringe. Disjoint cells also preserve the alpha where
// streaks touch, including across the edges of a repeat.
export function rainCells(rgba:Uint8ClampedArray,side:number) {
  const cell=16,n=side/cell;
  const occupied=new Set<number>();
  for(let i=3;i<rgba.length;i+=4) {
    if(!rgba[i]) continue;
    const x=(i>>2)%side,y=Math.floor((i>>2)/side);
    for(const u of [x-1,x+1]) for(const v of [y-1,y+1]) {
      occupied.add(Math.floor((u+side)%side/cell)+n*Math.floor((v+side)%side/cell));
    }
  }
  return Array.from(occupied,k=>({x:k%n*cell,y:Math.floor(k/n)*cell,size:cell}));
}

export function rainGeometry(cells:ReturnType<typeof rainCells>,side:number,cols:number,rows:number) {
  // One extra row above and column to the right cover the falling offset.
  const total=cells.length*(cols+1)*(rows+1);
  const vertices=new Float32Array(8*total),uvs=new Float32Array(8*total),indices=new Uint32Array(6*total);
  let k=0;
  for(let j=-1;j<rows;j++) for(let i=0;i<=cols;i++) for(const {x,y,size} of cells) {
    const a=x+i*side,b=y+j*side,u=x/side,v=y/side,d=size/side;
    vertices.set([a,b,a+size,b,a+size,b+size,a,b+size],k*8);
    uvs.set([u,v,u+d,v,u+d,v+d,u,v+d],k*8);
    const p=k*4;
    indices.set([p,p+1,p+2,p,p+2,p+3],k*6);
    k++;
  }
  return {vertices,uvs,indices};
}
