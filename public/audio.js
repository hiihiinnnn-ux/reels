// Slow synthesized chords, explicitly unlocked by a user gesture.
let context,output,voices=[]
export function tone(theme,playing){
 if(!playing && !context)return
 if(!context){
   context=new AudioContext()
   output=context.createGain()
   output.gain.value=0
   output.connect(context.destination)
   for(let i=0;i<5;i++){
     const osc=context.createOscillator()
     const level=context.createGain()
     const lfo=context.createOscillator()
     const depth=context.createGain()
     lfo.frequency.value=.08+i*.033
     depth.gain.value=.035/(1+i)
     level.gain.value=.05/(1+i)
     lfo.connect(depth).connect(level.gain)
     osc.connect(level).connect(output)
     lfo.start();osc.start()
     voices.push(osc)
   }
 }
 if(playing){
  context.resume().catch(()=>{})
  const chords=[[110,164.81,220,277.18,329.63],[130.81,196,246.94,293.66,392],[98,146.83,220,293.66,369.99]]
  voices.forEach((osc,i)=>osc.frequency.setTargetAtTime(chords[theme][i],context.currentTime,.2))
 }
 output.gain.setTargetAtTime(playing?1:0,context.currentTime,.055)
}
