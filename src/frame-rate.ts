export type FrameLimit=0|30|60;

/** Pace rendering independently of the 30 Hz physics clock. */
export class FrameClock {
  private next=0;
  private previous=0;
  private limit:FrameLimit|null=null;
  private count=0;
  private sampleStart=0;
  actual=0;

  reset() {this.next=0;this.previous=0;this.sampleStart=0;this.count=0;this.actual=0;}

  take(now:number,limit:FrameLimit):number|null {
    if(this.limit!==limit){this.reset();this.limit=limit;}
    const interval=limit?1000/limit:0;
    // A small tolerance avoids missing the next display refresh at 59.94 Hz.
    if(interval&&this.next&&now+.65<this.next)return null;
    this.next=this.next&&now-this.next<interval?this.next+interval:now+interval;
    const elapsed=this.previous?Math.min(.25,(now-this.previous)/1000):1/(limit||60);
    this.previous=now;
    if(!this.sampleStart)this.sampleStart=now;
    else if(now-this.sampleStart>=900){
      this.actual=Math.round(this.count*1000/(now-this.sampleStart));
      this.sampleStart=now;
      this.count=0;
    }
    this.count++;
    return elapsed;
  }
}
