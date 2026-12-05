function bowl(b,x,y,lvl,s){s=s||1;R(b,x-6*s,y-4*s,12*s,4*s,'#6E4420');R(b,x-5*s,y-1*s,10*s,2*s,'#5A3A1A');R(b,x-6*s,y-5*s,12*s,1*s,'#F4ECD8');if(lvl>0){R(b,x-5*s,y-4*s,10*s,Math.max(1,Math.round(lvl*2*s)),'#6CC8F0');R(b,x-3*s,y-4*s,3,1,'#FFFFFF')}}
function SCENE(TL){
  const BX=114,MX0=86;
  const spitT=L(1).s+.9, ideaT=L(2).s+.3, placeT=L(3).e+.15, cloudIn=[L(4).s,L(4).e], rainT=L(4).e+.3, rainEnd=L(6).s, gullIn=L(6).e+.05, gullLand=gullIn+.6, gullOut=L(8).e+.1;
  const pops=[{t:spitT,w:'BLEH!',sfx:'splash'},{t:ideaT,w:'IDEA!',sfx:'ding'},{t:placeT,w:'TOK!',sfx:'tok'},{t:L(5).s+.2,w:'YES!',sfx:'tada'},{t:gullLand,w:'SQUAWK!',sfx:'squawk'},{t:L(7).e+.3,w:'GULP!',sfx:'gulp'}];
  const sfx=[{t:L(1).s+.2,n:'gulp'},{t:rainT,n:'rain'},{t:gullIn,n:'whoosh'},{t:gullOut,n:'whoosh'},{t:L(8).e+.2,n:'squawk'}];
  function level(t){if(t<rainT)return 0;if(t<L(6).e+.6)return Math.min(1,P(t,rainT,L(5).e)*1.0);return 1-P(t,L(7).s,L(8).e)}
  return {pops,sfx,
    sky:(g,t)=>sky(g,t,t>rainT-.6&&t<rainEnd),
    cam:t=>KF(t,[[0,92,300,1.6],[L(1).s,88,305,2.2],[L(2).s,95,300,1.7],[L(3).s,104,306,2.1],[L(4).s,108,260,1.3],[L(5).s,104,300,1.8],[L(6).s,104,306,2.2],[gullIn,108,300,1.7],[L(8).s,104,302,1.9],[L(9).s,98,302,1.8]]),
    mike:t=>{
      let x=MX0,arms='down',y=GY,item=null,walk=false,rot=0;
      if(t<L(1).s){rot=Math.sin(t*3)*.05}
      else if(t<L(2).s){arms=t<spitT?'drink':'up';}
      else if(t<L(3).s){arms='point'}
      else if(t<placeT){arms='hold';item=b=>bowl(b,14,-16,0)}
      else if(t<L(5).s)arms='up';
      else if(t<L(6).s){arms='up';y=GY-Math.abs(Math.sin((t-L(5).s)*9))*4}
      else if(t<L(7).s){x=lerp(MX0,100,E(P(t,L(6).s,L(6).s+.8)));walk=t<L(6).s+.8;arms='hold'}
      else if(t<L(8).s){x=100;arms='point'}
      else if(t<L(9).s){x=100;arms='shrug'}
      else{x=100;arms='hold';item=b=>bowl(b,24,-15,0,2)}
      return {x,y,face:1,arms,item,walk,rot};
    },
    mid:(g,t)=>{
      if(t>=placeT&&t<L(9).s)spr(g,BX,GY+1,b=>bowl(b,0,0,level(t)));
      // gull
      if(t>gullIn&&t<gullOut+1.2){let gx,gy,fly=true;
        if(t<gullLand){const p=E(P(t,gullIn,gullLand));gx=lerp(230,BX+4,p);gy=lerp(150,GY-3,p)}
        else if(t<gullOut){gx=BX+4;gy=GY-3+(Math.floor(t*6)%2)*1;fly=false}
        else{const p=P(t,gullOut,gullOut+1.2);gx=lerp(BX+4,240,p);gy=lerp(GY-3,120,p)}
        gull(g,gx,gy,t,{fly,flip:t<gullOut})}
    },
    front:(g,t)=>{
      // drool/spit
      if(t>spitT&&t<spitT+.5){const p=P(t,spitT,spitT+.5);for(let k=0;k<5;k++)R(g,MX0+6+p*(14+k*3),GY-25+p*p*20+k,2,2,'#6CC8F0')}
      // cloud
      if(t>cloudIn[0]&&t<rainEnd+1.2){const p=E(P(t,cloudIn[0],cloudIn[1])),cx=lerp(-30,BX-14,p)+(t>rainEnd?(t-rainEnd)*60:0);
        spr(g,cx,190,b=>{R(b,0,-10,28,10,'#7A8796');R(b,4,-16,10,7,'#8C99A8');R(b,13,-19,10,9,'#8C99A8');R(b,0,-2,28,2,'#5E6A78')});
        if(t>rainT&&t<rainEnd){for(let i=0;i<26;i++){const x=cx+2+(i*7)%26,y=192+((i*31+t*240)%(GY-192));R(g,x,y,1,3,'#BFE6FF')}}}
      if(t>ideaT&&t<L(3).s){const x=(t<L(3).s?MX0:100);spr(g,x,GY-42,b=>{R(b,-3,-8,6,6,'#FFE680');R(b,-2,-2,4,2,'#B9C2CC');R(b,-1,-7,2,2,'#FFFFFF')})}
    }
  };
}
