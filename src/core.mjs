// Pure project history; runtime inputs must remain outside this model.
const copy = value => structuredClone(value);
export class History {
  #entries; #cursor = 0; #snapshots = new Map(); #limit;
  constructor(initial, limit = 100) {
    if (!Number.isInteger(limit) || limit < 2) throw new RangeError('Invalid history limit');
    this.#limit = limit;
    this.#entries = [{label:'Initial', state:copy(initial)}];
  }
  get state() { return copy(this.#entries[this.#cursor].state); }
  get cursor() { return this.#cursor; }
  get entries() { return this.#entries.map(e=>e.label); }
  commit(label, edit) {
    const draft = this.state;
    edit(draft);
    const entry = {label:String(label), state:copy(draft)};
    this.#entries.splice(this.#cursor+1);
    this.#entries.push(entry);
    if(this.#entries.length > this.#limit) this.#entries.shift();
    this.#cursor=this.#entries.length-1;
    return this.state;
  }
  seek(index) {
    if(!Number.isInteger(index)||index<0||index>=this.#entries.length) throw new RangeError('Invalid history index');
    this.#cursor=index; return this.state;
  }
  undo(){ return this.seek(Math.max(0,this.#cursor-1)); }
  redo(){ return this.seek(Math.min(this.#entries.length-1,this.#cursor+1)); }
  snapshot(name){ this.#snapshots.set(String(name),this.state); }
  get snapshots(){ return [...this.#snapshots.keys()]; }
  restore(name){
    if(!this.#snapshots.has(name)) throw new Error('Unknown snapshot');
    const state=copy(this.#snapshots.get(name));
    this.#entries.splice(this.#cursor+1);
    this.#entries.push({label:'Restore '+name,state});
    if(this.#entries.length>this.#limit)this.#entries.shift();
    this.#cursor=this.#entries.length-1; return this.state;
  }
}
export function rgb565(r,g,b){return ((r>>3)<<11)|((g>>2)<<5)|(b>>3);}
export function delta(before,after){
  if(before.length!==after.length)throw new RangeError('Frame dimensions differ');
  return Array.from(after.entries()).filter(([i,v])=>before[i]!==v);
}
export function applyDelta(before,changes){const out=before.slice();for(const [i,v] of changes){if(!Number.isInteger(i)||i<0||i>=out.length)throw new RangeError('Invalid pixel');out[i]=v;}return out;}
export function tween(a,b,count,smooth=true){
  if(!Number.isInteger(count)||count<0||count>120)throw new RangeError('Invalid sample count');
  return Array.from({length:count},(_,i)=>{let t=(i+1)/(count+1);if(smooth)t=t*t*(3-2*t);return {x:Math.round(a.x+(b.x-a.x)*t),y:Math.round(a.y+(b.y-a.y)*t)};});
}
export function transferMs(pixels,mhz){if(!Number.isFinite(mhz)||mhz<=0||!Number.isFinite(pixels)||pixels<0)throw new RangeError('Invalid timing inputs');return pixels*16/(mhz*1000);}
