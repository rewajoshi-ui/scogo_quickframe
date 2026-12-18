// Single producer slot. Frames are replaced, never enqueued. Metadata stays
// bounded even when capture runs much faster than planning.
export class FrameMailbox {
 #frame=null;
 #read=false;
 #overwritten=0;
 put(frame){
  if(!frame)return;
  if(this.#frame && !this.#read)this.#overwritten++;
  this.#frame=frame;
  this.#read=false;
 }
 peek(){return this.#frame;}
 takeFresh({layout,type,now,maxAgeMs=250}){
  const frame=this.#frame;
  if(!frame || frame.layout!==layout || frame.type!==type || now<frame.time || now-frame.time>=maxAgeMs)return null;
  this.#read=true;
  return frame;
 }
 clear(){this.#frame=null;this.#read=false;}
 get overwritten(){return this.#overwritten;}
 get size(){return this.#frame?1:0;}
}
