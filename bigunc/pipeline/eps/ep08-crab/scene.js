function LN(g,x0,y0,x1,y1,w,col){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));for(let i=0;i<=n;i++){R(g,lerp(x0,x1,i/n)-w/2,lerp(y0,y1,i/n)-w/2,w,w,col)}}
function fish(b,x,y){R(b,x-4,y-3,7,3,'#7FB8D8');R(b,x+3,y-4,3,5,'#5E9EC0');R(b,x-3,y-3,1,1,OUT);R(b,x-4,y-1,7,1,'#4E88A8')}
function SCENE(TL){
  const BX=117,SX=133,HIDE=44;
  const bt=[L(1).e+.1,L(1).e+.5,L(1).e+.9], dropT=L(5).s+.45, grabT=L(5).s+.05, liftT=L(6).s+1.0, pinchT=L(9).s-.25;
  const pops=[{t:bt[0],w:'TOK!',sfx:'tok',x:760},{t:bt[1],w:'TOK!',sfx:'tok',x:360,y:1010},{t:bt[2],w:'TOK!',sfx:'tok',x:740,y:1060},
    {t:dropT,w:'THUD!',sfx:'bonk'},{t:liftT+.3,w:'EMPTY?!',sfx:'ding'},{t:pinchT,w:'PINCH!',sfx:'pinch'}];
  const sfx=[];for(let k=0;k<5;k++)sfx.push({t:L(3).s+k*.22,n:'step'});sfx.push({t:L(5).s+.1,n:'whoosh'});for(let k=0;k<4;k++)sfx.push({t:L(6).s+.1+k*.22,n:'step'});
  sfx.push({t:pinchT+.1,n:'squawk'});
  function crabPos(t){
    if(t<L(0).e)return {x:158,y:GY,snap:1,flip:true};
    if(t<L(0).e+1)return {x:lerp(158,240,P(t,L(0).e,L(0).e+1)),y:GY,walk:1};
    if(t<L(4).s)return null;
    if(t<grabT){const p=P(t,L(4).s,L(4).e+.9);return {x:lerp(236,BX+8,p),y:GY,flip:true}}
    if(t<dropT+.3){const p=P(t,grabT,dropT+.3);return {x:lerp(BX+8,158,E(p)),y:GY,fish:1}}
    if(t<L(8).s+.3)return {x:158,y:GY,fish:1,flip:true,snap:t>L(7).s};
    if(t<pinchT){const p=E(P(t,L(8).s+.3,pinchT));return {x:lerp(158,112,p),y:GY,flip:true}}
    return {x:112,y:GY,snap:1,flip:true};
  }
  return {pops,sfx,noFire:true,
    cam:t=>KF(t,[[0,118,300,1.5],[L(1).s,122,306,2.1],[L(2).s,110,300,1.7],[L(3).s,80,302,1.7],[L(4).s,110,300,1.45],[L(5).s,112,304,1.9],[L(6).s,118,306,2.1],[L(7).s,128,306,2.0],[L(8).s,118,304,1.9],[L(9).s,108,302,2.1]]),
    mike:t=>{
      let x=80,arms='down',y=GY,walk=false,face=1,rot=0;
      if(t<L(1).s)arms=t>L(0).s+1.5?'point':'down';
      else if(t<L(2).s)arms='hold';
      else if(t<L(3).s)arms='up';
      else if(t<L(5).s){const p=P(t,L(3).s,L(3).s+1.1);x=lerp(80,HIDE,p);walk=p>0&&p<1;face=p<1?-1:1;arms=p<1?'down':'pull';}
      else if(t<L(6).s){x=HIDE;arms='pull';}
      else if(t<L(7).s){const p=P(t,L(6).s,L(6).s+.9);x=lerp(HIDE,104,p);walk=p<1;arms=t>liftT?'up':'down'}
      else if(t<L(8).s){x=104;arms='shrug'}
      else if(t<pinchT){x=104;arms='point'}
      else{x=104;arms='up';y=GY-Math.abs(Math.sin((t-pinchT)*11))*6;rot=Math.sin((t-pinchT)*11)*.1}
      return {x,y,face,walk,arms,rot};
    },
    back:(g,t)=>{},
    mid:(g,t)=>{
      // trap
      const n=bt.filter(s=>t>=s).length;
      if(n>=3&&t<dropT)spr(g,BX+8,GY+1,b=>fish(b,0,0));
      if(n>=2&&t<dropT)LN(g,SX,GY,SX,GY-9,2,'#8A5A2B');
      if(n>=1){let r=t<dropT?-.55:0,yo=0;if(t>dropT&&t<dropT+.15)r=lerp(-.55,0,P(t,dropT-.0,dropT+.15));
        if(t>liftT&&t<L(8).s)yo=-Math.min(1,P(t,liftT,liftT+.25))*10;
        spr(g,BX,GY+yo,b=>{R(b,0,-14,17,14,'#A06C36');R(b,0,-14,17,2,'#C08A4A');R(b,0,-8,17,1,'#6E4420');R(b,2,-14,2,14,'#8A5A2B');R(b,13,-14,2,14,'#8A5A2B')},{rot:r})}
      // string from stick to Michael's hidden hand
      if(n>=2&&t>L(3).s+1.1&&t<dropT+.2){LN(g,SX,GY-3,HIDE+14,GY-17,1,'#F4ECD8')}
      const c=crabPos(t);if(c){crab(g,c.x,c.y,t,{snap:c.snap,flip:c.flip});if(c.fish)spr(g,c.x+(c.flip?-8:8),c.y-6,b=>fish(b,0,0))}
    },
    front:(g,t)=>{if(t>L(3).s+.9&&t<L(6).s+.3)bush(g,HIDE+2,t);
      if(t>L(0).s+.5&&t<L(0).e){ // anger marks
        const k=Math.floor(t*4)%2;R(g,90,GY-46-k,3,1,'#E23B3B');R(g,91,GY-47-k,1,3,'#E23B3B')}
      if(t>pinchT&&t<pinchT+1.6){for(let k=0;k<3;k++){const a=t*6+k*2.1;R(g,104+Math.cos(a)*9,GY-46+Math.sin(a)*3,2,2,'#FFD23F')}}
    }
  };
}
