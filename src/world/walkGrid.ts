// Keep the public "x,y" lookup for doors, shops and travel intentions.
// Path searches can address the same cells directly without allocating keys.
export class WalkGrid {
  private readonly cells:Uint8Array;
  constructor(readonly width:number,readonly height:number,base?:WalkGrid) {
    this.cells=base?base.cells.slice():new Uint8Array(width*height).fill(1);
  }

  static from(width:number,height:number,open:(x:number,y:number)=>boolean) {
    const grid=new WalkGrid(width,height);
    for(let y=0;y<height;y++) for(let x=0;x<width;x++)
      if(!open(x,y)) grid.cells[y*width+x]=0;
    return grid;
  }

  index(key:string) {
    const comma=key.indexOf(",");
    if(comma<1) return -1;
    const x=Number(key.slice(0,comma)),y=Number(key.slice(comma+1));
    if(!Number.isInteger(x) || !Number.isInteger(y) || x<0 || y<0 ||
      x>=this.width || y>=this.height || key!==x+","+y) return -1;
    return y*this.width+x;
  }

  hasIndex(i:number) {return this.cells[i]===1;}
  has(key:string) {return this.hasIndex(this.index(key));}
  delete(key:string) {
    const i=this.index(key);
    if(!this.hasIndex(i)) return false;
    this.cells[i]=0;
    return true;
  }
}
