// Original motion posters. Build the terrain once and animate light, water and wind.
const W=720,H=1440, horizon=875, tau=Math.PI*2
const themes=[
 ['#030921','#123c7e','#32b1e6','#ffd4ac','#a8f4ff','#214786'],
 ['#0b0320','#582762','#ee6489','#ffe6a4','#ffdaae','#723864'],
 ['#010e1d','#044954','#21b09e','#b5ffee','#69ffc7','#075568']
]
function rng(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
function sheet(){const c=document.createElement('canvas');c.width=W;c.height=H;return c.getContext('2d')}
function fade(c,a,b,colors){
 const g=c.createLinearGradient(0,a,0,b)
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
 return g
}
function glow(c,x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function disk(c,x,y,r,fill){
 c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
function poly(c,points,color){
 c.fillStyle=color;c.beginPath()
 for(const [x,y] of points)c.lineTo(x,y)
 c.closePath();c.fill()
}
function line(c,x,y,u,v,color,width){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function terrain(c,rand,j,palette,variant){
 const edge=[]
 const mid=variant===1?440:335
 const terms=Array.from({length:9},(_,k)=>[rand()*tau,Math.pow(1.93,k)/93,46*Math.pow(.57,k)])
 for(let x=0;x<=W;x++){
   const side=Math.abs(x-mid)/360
   let y=698+j*55-side*(140+j*11)+Math.sin(x/123+j*4)*42
   for(const [phase,f,a] of terms)y+=a*Math.cos(phase+x*f)
   edge.push(Math.min(y,horizon+1))
 }
 const color=['#5473a3','#365584','#20395f','#112748','#08172f'][j]
 const fog=palette[2]+['ac','69','41','19','08'][j]
 function fillRidge(fill){poly(c,[[0,horizon],...edge.map((y,x)=>[x,y]),[W,horizon]],fill)}
 fillRidge(fade(c,520,horizon,[color,'#07142f']))
 if(j<3){
  for(let x=2;x<W;x+=2){
   let y=edge[x],slope=edge[x-2]-y
   if(slope*(mid-x)<0){
    poly(c,[[x-2,edge[x-2]],[x,y],[x+rand()*10-15,Math.min(horizon,y+rand()*95)]],'#dcefff28')
   }
  }
 }
 fillRidge(fade(c,590,horizon,['#ffffff00',fog]))
 if(j>=3)for(let x=0;x<W;x+=1+Math.floor(rand()*3)){
  const y=edge[x],h=rand()*(j===4?46:21)*Math.min(1,Math.abs(x-mid)/150)
  if(y>=horizon)continue
  for(let k=0;k<4;k++){
   const b=y-h+h*k*.2,w=h*(.052+k*.028)
   poly(c,[[x,b],[x-w,b+h*.41],[x+w,b+h*.41]],color)
  }
 }
}
export function scene(variant){
 const rand=rng(81+variant*57),c=sheet(),s=sheet(),front=sheet(),p=themes[variant]
 const mx=[372,432,302][variant],my=[488,551,415][variant],radius=[165,116,87][variant]
 s.fillStyle=fade(s,0,horizon,p.slice(0,4));s.fillRect(0,0,W,H)
 for(let i=0;i<9000;i++){
   const x=rand()*W,y=300-x*.38+(rand()+rand()+rand()-1.5)*142
   s.fillStyle=i%2?'#f0ffff12':'#77aaff12';s.fillRect(x,y,rand()*3,rand()*2)
 }
 for(let i=0;i<1550;i++){
  const x=rand()*W,y=rand()*720,r=rand()**4*1.7
  disk(s,x,y,r,'#e0faffaf')
  if(r>1.55)glow(s,x,y,r*6,'#b1e4ff88')
 }
 glow(s,mx,my,radius*2.18,p[4]+'d0')
 disk(s,mx,my,radius+2,'#e8ffff')
 disk(s,mx,my,radius,fade(s,my-radius,my+radius,['#e6fcff',p[4],p[3]]))
 s.save();s.clip()
 for(let i=0;i<2100;i++){
  const x=mx+(rand()-.5)*radius*2,y=my+(rand()-.5)*radius*2
  disk(s,x,y,rand()**7*23,rand()>.5?'#21588d09':'#ffffff22')
 }
 s.restore()
 if(variant===2)disk(s,mx+18,my-17,radius*.94,'#093448')
 for(let i=0;i<340;i++){
  const x=rand()*W,y=rand()*235+440
  s.fillStyle=rand()>.45?'#ffeed710':'#38578813'
  s.fillRect(x-90,y,rand()*220,rand()*6)
 }
 for(let j=0;j<5;j++)terrain(s,rand,j,p,variant)
 const base=sheet()
 base.fillStyle=fade(base,horizon,H,[p[2],'#07152e','#020718']);base.fillRect(0,horizon,W,H)
 base.save();base.translate(0,horizon*2);base.scale(1,-1);base.globalAlpha=.65;base.drawImage(s.canvas,0,0);base.restore()
 base.fillStyle=fade(base,horizon,H,['#00042011','#010614ba']);base.fillRect(0,horizon,W,H)
 // Shoreline and a tiny lighthouse
 const xx=variant===1?183:555
 poly(front,[[xx-70,876],[xx-30,868],[xx+9,861],[xx+55,869],[xx+71,876]],'#07152c')
 poly(front,[[xx-9,866],[xx-5,819],[xx+5,819],[xx+10,866]],'#0a1a34')
 front.fillStyle='#061027';front.fillRect(xx-9,817,18,4);front.fillRect(xx-5,809,10,8)
 poly(front,[[xx-9,809],[xx,802],[xx+9,809]],'#061027')
 front.fillStyle='#fff4bc';front.fillRect(xx-3,810,6,6)
 for(let i=0;i<200;i++){
  const x=rand()*W,y=1090+Math.sin(x/76)*30+rand()*110
  disk(front,x,y,rand()*39,'#051024')
 }
 front.fillStyle='#051024';front.fillRect(0,1170,W,H-1170)
 const stars=Array.from({length:64},()=>[rand()*W,rand()*420,rand()*8])
 const ripples=Array.from({length:1200},()=>[rand()*W,rand()**1.5*285,rand()*9,rand()])
 const spark=Array.from({length:49},()=>[rand()*W,rand()*H,rand()*9])
 return {canvas:c.canvas,color:p[1],draw(seconds){
  const t=seconds*tau/18
  c.drawImage(s.canvas,0,0)
  for(const [x,y,a] of stars){
   const r=1.4+Math.sin(t*3+a)
   glow(c,x,y,r*5,'#ffffff82');disk(c,x,y,r*.65,'#e8ffff')
  }
  if(variant===2){
    for(let i=0;i<360;i++){
      const x=i*2,y=280+90*Math.sin(i/84+t)+50*Math.cos(t*2+i/32)
      c.fillStyle=fade(c,y-230,y,['#00ffca00','#4dffc51e','#6effb954','#00ffba05'])
      c.fillRect(x,y-230,2,230)
    }
  }
  const meteor=(t*2/tau)%1
  if(meteor<.25){
   const x=630-1700*meteor,y=125+1120*meteor
   c.globalAlpha=Math.sin(meteor*4*Math.PI)
   const g=c.createLinearGradient(x,y,x+135,y-89)
   g.addColorStop(0,'white');g.addColorStop(1,'#b1edff00')
   line(c,x,y,x+135,y-89,g,2);glow(c,x,y,14,'#eaffffdd');c.globalAlpha=1
  }
  for(let i=0;i<7;i++){
    const x=(i*41+t/tau*1040)%1040-250,y=554+24*Math.sin(i*7+t)+i*7
    const h=Math.sin(33*t+i)*6
    line(c,x-10,y-h,x,y,'#14223e',2);line(c,x,y,x+10,y-h,'#14223e',2)
  }
  c.drawImage(base.canvas,0,horizon,W,H-horizon,0,horizon,W,H-horizon)
  for(let dy=1;dy<270;dy+=2){
   const dx=Math.sin(dy*1.76+t*6)*dy*.1+4*Math.cos(.3*dy+t*5)
   c.drawImage(base.canvas,0,horizon+dy,W,2,dx,horizon+dy,W,2)
  }
  c.fillStyle='#fffcd2'
  for(const [x,d,a,q] of ripples){
   const y=horizon+d,amp=(Math.sin(7*t+a)+1)/2
   const lit=Math.abs(x-mx)<16+78*q
   c.globalAlpha=amp*(lit?.74:.15)
   c.fillRect(x+amp*8,y,4+q*d*.15,lit?2:1)
  }
  c.globalAlpha=1
  c.drawImage(front.canvas,0,0)
  glow(c,xx,813,41+24*Math.cos(t*6),'#ffd992dd')
  // A traveller, with a wind-driven scarf.
  c.save();c.translate(282,1091)
  c.strokeStyle='#061021';c.lineWidth=10
  line(c,-6,-34,-11,0,'#061021',9);line(c,7,-33,11,0,'#061021',9)
  poly(c,[[-8,-83],[-16,-64],[-19,-28],[17,-28],[12,-69],[6,-84]],'#08112a')
  disk(c,0,-85,11,'#07112a')
  for(let i=0;i<52;i++)c.fillStyle='#f14651',c.fillRect(-i,-76+i*.17+i*.12*Math.sin(i/11+t*11),2,5-i/12)
  c.restore()
  for(const [x,y,a] of spark){
   const dx=x+Math.sin(t*2+a)*28,dy=y+45*Math.sin(t+a)
   if(dy<815)continue
   glow(c,dx,dy,10,p[4]+'55');disk(c,dx,dy,1.6,'#ffeeb9')
  }
 }}
}
