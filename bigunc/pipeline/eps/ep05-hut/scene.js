function LN(g,x0,y0,x1,y1,w,col){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));for(let i=0;i<=n;i++){R(g,lerp(x0,x1,i/n)-w/2,lerp(y0,y1,i/n)-w/2,w,w,col)}}
function SCENE(TL){
  const HX=112;
  const stickT=[L(1).e+.1,L(1).e+.5,L(1).e+.9], leafT=[L(2).e+.1,L(2).e+.5,L(2).e+.9];
  const windT=L(5).s+.9, blowT=L(5).e+.15, crashT=L(6).e+.35, lieT=L(8).s, rainT=L(9).s-.3;
  const pops=[
    {t:stickT[0],w:'TOK!',sfx:'tok',x:760,y:1150},{t:stickT[1],w:'TOK!',sfx:'tok',x:380,y:1100},{t:stickT[2],w:'TOK!',sfx:'tok',x:720,y:1050},
    {t:L(3).s+.5,w:'TA-DA!',sfx:'tada'},
    {t:blowT+.1,w:'WHOOSH!',sfx:'whoosh'},{t:crashT,w:'CRASH!',sfx:'crash'},
    {t:L(9).e+.15,w:'SPLASH!',sfx:'splash'}];
  const sfx=[{t:leafT[0],n:'pop'},{t:leafT[1],n:'pop'},{t:leafT[2],n:'pop'},{t:windT,n:'wind'},{t:rainT,n:'rain'},{t:rainT+2.5,n:'rain'},
    {t:L(0).e+.05,n:'step'},{t:L(0).e+.3,n:'step'},{t:L(0).e+.55,n:'step'}];
  return {pops,sfx,
    sky:(g,t)=>sky(g,t,t>rainT),
    palmOpt:t=>({wind:t>windT&&t<crashT+1.5?Math.sin(t*9)*3+3:0}),
    noFire:false,
    cam:t=>KF(t,[[0,100,300,1.45],[L(0).e,100,300,1.45],[L(1).s,108,305,2.0],[L(3).s,104,300,1.55],[L(5).s,120,290,1.35],[L(6).s,108,302,2.1],[L(7).s,90,305,2.2],[L(9).s,100,295,1.4]]),
    mike:t=>{
      let x=lerp(56,78,E(P(t,L(0).e,L(0).e+.8)));const walk=t>L(0).e&&t<L(0).e+.8;
      let arms='down',rot=0,y=GY,face=1;
      if(t>L(0).s+1.6&&t<L(0).e+0)arms='up';
      if(t>L(1).s&&t<L(3).s)arms='hold';
      if(t>L(3).s&&t<L(4).s)arms='point';
      if(t>L(4).s&&t<L(5).s)arms='up';
      if(t>L(5).s&&t<crashT){arms='hold';x+=Math.sin(t*20)*.6*(t>windT)}
      if(t>crashT&&t<L(7).s){arms='up';y-=Math.abs(Math.sin((t-crashT)*12))*3*(t<crashT+.6)}
      if(t>L(7).s&&t<lieT)arms='shrug';
      if(t>lieT){const p=E(P(t,lieT,lieT+.5));rot=-p*Math.PI/2;y=GY-p*2;x=78}
      if(t>L(9).e+.1){rot=0;y=GY-Math.max(0,Math.sin((t-L(9).e-.1)*8))*4*(t<L(9).e+.6);arms='up'}
      return {x,y,face,walk,arms,rot};
    },
    mid:(g,t)=>{
      // hut frame
      const n=stickT.filter(s=>t>=s).length; const cp=E(P(t,crashT,crashT+.35));
      const ax=HX,ay=GY-30;
      const col='#8A5A2B';
      if(cp<1){
        if(n>=1)LN(g,HX-16,GY,lerp(ax,HX-18,cp),lerp(ay,GY-2,cp),2,col);
        if(n>=2)LN(g,HX+16,GY,lerp(ax,HX+20,cp),lerp(ay,GY-2,cp),2,col);
        if(n>=3)LN(g,HX-10,lerp(GY-12,GY-2,cp),HX+10,lerp(GY-12,GY-1,cp),2,'#6E4420');
      }else{LN(g,HX-18,GY,HX+4,GY-1,2,col);LN(g,HX-2,GY-2,HX+20,GY,2,col);LN(g,HX-8,GY-1,HX+12,GY+1,2,'#6E4420')}
      // leaves (roof)
      const nl=leafT.filter(s=>t>=s).length;
      for(let k=0;k<nl;k++){
        let ox=0,oy=0,r=0;if(t>blowT){const q=t-blowT-k*.12;if(q>0){ox=q*90;oy=-q*35+Math.sin(q*6)*6}}
        if(ox>260)continue;
        const lx=HX+ox,ly=GY-27+k*7+oy,w=6+k*7;
        spr(g,lx,ly,b=>{R(b,-w,-3,w*2,5,k%2?'#3FA24C':'#2F8A3C');R(b,-w+2,-4,w*2-4,1,'#66C96E');for(let i=-w;i<w;i+=4)R(b,i,1,2,1,'#256E30')});
      }
    },
    front:(g,t)=>{
      if(t>windT&&t<crashT+1.2){for(let i=0;i<10;i++){const x=((t*220+i*53)%260)-30,y=210+(i*29)%110;R(g,x,y,14,1,'#FFFFFF')}}
      if(t>rainT){g.globalAlpha=.85;for(let i=0;i<120;i++){const x=(i*41+t*30)%WW,y=(i*67+t*260)%WH;R(g,x,y,1,4,'#CFE6FF')}g.globalAlpha=1}
      if(t>lieT&&t<rainT){ // tiny Zz
        const z=Math.floor((t-lieT)*2)%3;for(let k=0;k<=z;k++)R(g,92+k*4,GY-20-k*6,3,1,'#FFFFFF')}
    }
  };
}
