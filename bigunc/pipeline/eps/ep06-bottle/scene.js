function bottle(b,x,y,rot,note){b.save();b.translate(x,y);b.rotate(rot||0);R(b,-2,-8,5,9,'#3FAE6A');R(b,-1,-11,3,3,'#3FAE6A');R(b,-1,-13,3,2,'#A06C36');R(b,-1,-7,1,5,'#9BE8B8');if(note)R(b,0,-6,2,4,'#FFF4D6');b.restore()}
function SCENE(TL){
  const MX=84;
  const corkT=L(3).e+.2, throwT=L(4).e+.15, landT=throwT+.9, laterT=L(5).e+.1, backT=L(6).s, tossT=L(6).e+.35, bonkT=tossT+.75, stampT=L(8).s+.7, waveT=L(9).e+.15;
  const pops=[{t:L(0).s+.9,w:'SHINY!',sfx:'ding'},{t:corkT,w:'POP!',sfx:'pop'},{t:landT,w:'PLOP!',sfx:'splash',y:820},
    {t:bonkT,w:'BONK!',sfx:'bonk'},{t:waveT,w:'SPLASH!',sfx:'splash'}];
  const sfx=[{t:throwT,n:'whoosh'},{t:tossT,n:'whoosh'},{t:L(1).s+.3,n:'tok'},{t:L(1).s+.8,n:'tok'},{t:L(1).s+1.3,n:'tok'},{t:stampT,n:'bonk'},{t:waveT-.3,n:'whoosh'}];
  // bottle world position when not in hand
  function bpos(t){
    if(t<throwT)return null;
    if(t<landT){const p=P(t,throwT,landT);return {x:lerp(MX+10,150,p),y:lerp(GY-34,236,p)-Math.sin(p*Math.PI)*70,r:p*12}}
    if(t<laterT+1){const p=P(t,landT,laterT+1);return {x:lerp(150,214,p),y:lerp(236,212,p)+Math.sin(t*4)*1.5,r:Math.sin(t*3)*.3,sea:1}}
    if(t<backT)return null;
    if(t<tossT){const p=P(t,backT,tossT);return {x:lerp(214,120,p),y:lerp(212,266,p)+Math.sin(t*4)*1.5,r:Math.sin(t*3)*.3,sea:1}}
    if(t<bonkT){const p=P(t,tossT,bonkT);return {x:lerp(120,MX+1,p),y:lerp(266,GY-40,p)-Math.sin(p*Math.PI)*50,r:p*14}}
    if(t<bonkT+.5){const p=P(t,bonkT,bonkT+.5);return {x:MX+1+p*10,y:GY-40+p*38-Math.sin(p*Math.PI)*14,r:p*5}}
    return null;
  }
  return {pops,sfx,
    cam:t=>KF(t,[[0,90,300,1.5],[L(1).s,86,305,2.1],[L(4).s,100,300,1.6],[throwT,120,280,1.3],[laterT+1.2,140,280,1.3],[backT,130,285,1.35],[tossT,100,295,1.5],[bonkT,86,305,2.2],[L(8).s,86,305,2.1],[L(9).s,95,300,1.6]]),
    mike:t=>{
      let arms='down',rot=0,y=GY,item=null;
      const hand=(f)=>b=>f(b);
      if(t<L(1).s){arms=t>L(0).s+.6?'hold':'down';if(t>L(0).s+.6)item=b=>bottle(b,14,-17,0)}
      else if(t<L(3).s){arms='hold';item=b=>{R(b,11,-24,8,9,'#FFF4D6');R(b,12,-22,6,1,'#7A6A5A');R(b,12,-19,5,1,'#7A6A5A');if(t>L(2).s){R(b,13,-18,3,3,'#D93A3A');R(b,13,-16,3,1,'#F4F4F4')}}}
      else if(t<throwT){arms='hold';item=b=>bottle(b,14,-17,0,1)}
      else if(t<throwT+.5){arms='throw'}
      else if(t<L(5).e){arms='up'}
      else if(t<bonkT){arms='down'}
      else if(t<bonkT+.8){arms='up';y=GY;rot=Math.sin((t-bonkT)*30)*.12}
      else if(t<L(9).s){arms='hold';item=b=>t<L(8).s?bottle(b,14,-17,0,1):(R(b,11,-24,8,9,'#FFF4D6'),R(b,12,-21,6,2,'#E23B3B'))}
      else arms='shrug';
      if(t>waveT&&t<waveT+.7){y=GY-Math.sin(P(t,waveT,waveT+.7)*Math.PI)*6}
      return {x:MX,y,face:1,arms,rot,item};
    },
    mid:(g,t)=>{const b=bpos(t);if(b)spr(g,b.x,b.y,bb=>bottle(bb,0,0,b.r,1))},
    front:(g,t)=>{
      if(t>bonkT&&t<bonkT+1.4){for(let k=0;k<3;k++){const a=t*6+k*2.1;R(g,MX+Math.cos(a)*9-1,GY-44+Math.sin(a)*3,3,3,'#FFD23F')}}
      if(t>waveT-.35&&t<waveT+.8){const p=P(t,waveT-.35,waveT+.8),h=Math.sin(p*Math.PI)*34;
        for(let x=MX-40;x<MX+50;x+=2){const yy=GY+2-h*(0.6+0.4*Math.sin(x*.2+t*10));R(g,x,yy,2,GY+4-yy,'#2C86C9');R(g,x,yy,2,2,'#FFFFFF')}}
    },
    overlay:(X,t)=>{
      if(t>laterT&&t<laterT+1.4){const a=Math.min(1,P(t,laterT,laterT+.2))*(1-P(t,laterT+1.2,laterT+1.4));X.save();X.globalAlpha=a;X.fillStyle='rgba(29,18,32,.55)';X.fillRect(0,0,1080,1920);txt('3 HOURS LATER...',540,1000,100,'#FFD23F',OUT,22,'P9');X.restore()}
      if(t>stampT&&t<L(9).s+.4){const p=E(P(t,stampT,stampT+.2));X.save();X.translate(540,1010);X.rotate(-.06);X.scale(lerp(1.6,1,p),lerp(1.6,1,p));X.globalAlpha=p;
        X.fillStyle=OUT;X.fillRect(-300,-170,600,340);X.fillStyle='#FFF4D6';X.fillRect(-290,-160,580,320);
        X.strokeStyle='#E23B3B';X.lineWidth=12;X.strokeRect(-250,-100,500,200);txt('RETURN',0,-38,66,'#E23B3B','#E23B3B',0,'P9');txt('TO SENDER',0,40,66,'#E23B3B','#E23B3B',0,'P9');X.restore()}
    }
  };
}
