let audio:AudioContext|undefined;
let ambience:GainNode|undefined;
let sound=0;
export function audioOn(volume:number) {
  if(!audio){
    const Audio=window.AudioContext;
    if(!Audio) return;
    audio=new Audio();
    ambience=audio.createGain();
    ambience.gain.value=0;ambience.connect(audio.destination);
    const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=155;filter.connect(ambience);
    for(const freq of [43.1,64.8,86.5]) {
      const voice=audio.createOscillator(),gain=audio.createGain();
      voice.frequency.value=freq;voice.type='triangle';gain.gain.value=.020;
      voice.connect(gain).connect(filter);voice.start();
    }
  }
  void audio.resume().catch(()=>{});
  audioVolume(volume);
}
export function audioVolume(volume:number){
  sound=volume;
  if(audio&&ambience) ambience.gain.setTargetAtTime(sound,audio.currentTime,.11);
}
export function cue(type:'select'|'notice'|'region'|'jump') {
  if(!audio||!sound||audio.state!=='running')return;
  const tones={select:[340],notice:[440,550],region:[261.6,392,523.3],jump:[170,220]}[type];
  tones.forEach((frequency,index)=>{
    const start=audio!.currentTime+index*.092;
    const oscillator=audio!.createOscillator(),envelope=audio!.createGain();
    oscillator.type=type==='region'?'sine':'triangle';oscillator.frequency.value=frequency;
    envelope.gain.setValueAtTime(.0001,start);envelope.gain.exponentialRampToValueAtTime(sound*.043,start+.02);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+.23);
    oscillator.connect(envelope).connect(audio!.destination);
    oscillator.start(start);oscillator.stop(start+.24);
  });
}
