// Slow-motion studio choreography, independent of catalog performance stats.
// Keyframes locate a point 215 mm up the paddle. Convert them to hand positions
// so the face swings around the grip instead of rotating about its own center.
const shots=(()=>{
  const sequences=[
    {
      title:'Topspin drive', side:1, impact:1, incoming:[.92,.36,.38], outgoing:[1.42,.65,.7], spin:1.85,
      poses:[
        [0,    -22,224,-32,  28, 11, 16],
        [.24,  -70,179,-69,  37,  1,  6],
        [.48,  -24,198, -8,  54,  6, -6],
        [.74,   39,254, 77,  43, 19, -7],
        [1,      0,225,  0,  23, 14, 13]
      ]
    },{
      title:'Backhand slice', side:-1, impact:.76, incoming:[.95,.26,.4], outgoing:[1.04,.36,.52], spin:-1.55,
      poses:[
        [0,    -16,224,-30,  26, 14, 10],
        [.25,  -47,228,-46,  40, 17, 15],
        [.48,  -21,210, -6,  54,  8, 23],
        [.74,   45,175, 48,  42, -4, 30],
        [1,      0,222,  0,  23, 14, 13]
      ]
    },{
      title:'Third-shot drop', side:1, impact:.56, incoming:[.93,.52,.44], outgoing:[.67,.78,.55], spin:.69,
      poses:[
        [0,    -21,222,  0,  25, 13, 16],
        [.28,  -52,165,-59,  37,-12, 28],
        [.48,  -31,172,-28,  43, -9, 36],
        [.73,   10,220, 57,  35,  6, 38],
        [1,      0,224,  0,  23, 14, 13]
      ]
    },{
      title:'Punch volley', side:-1, impact:.91, incoming:[1.22,.18,.54], outgoing:[1.49,.21,.68], spin:.48,
      poses:[
        [0,    -10,220,-12,  27, 13, 11],
        [.28,  -36,205,-44,  42, 17,  5],
        [.48,  -12,210,  3,  56, 16,  3],
        [.64,   42,218, 66,  48, 15,  3],
        [1,      0,222,  0,  23, 14, 13]
      ]
    }
  ];
  const start=.458,end=.502,grip=.055;
  const scaled=(v,n)=>v.map(x=>x*n);
  function axes(side,azimuth,lift,open){
    const a=azimuth*RAD,b=lift*RAD,c=open*RAD;
    const s=Math.sin(a),f=Math.cos(a),u=Math.sin(c),v=Math.cos(c);
    const z=[side*s*v,u,f*v];
    const y=V.add(scaled([side*f,0,-s],Math.cos(b)),scaled([-side*s*u,v,-f*u],Math.sin(b)));
    return [V.cross(y,z),y,z];
  }
  function prepare(shot){
    return shot.poses.map(([t,x,y,z,...rotation])=>{
      const longAxis=axes(shot.side,...rotation)[1];
      const hand=V.add([x*.001*shot.side,y*.001,z*.001],scaled(longAxis,grip-.215));
      return [t,...hand,...rotation];
    });
  }
  function swing(shot,t){
    const keys=shot.keys??=prepare(shot);
    let i=1;
    while(i<keys.length-1&&keys[i][0]<t)i++;
    const a=keys[i-1],b=keys[i],before=keys[Math.max(0,i-2)],after=keys[Math.min(keys.length-1,i+1)];
    const span=b[0]-a[0],x=(t-a[0])/span;
    const values=a.map((v,k)=>{
      const m0=before===a?0:(b[k]-before[k])*span/(b[0]-before[0]);
      const m1=after===b?0:(after[k]-a[k])*span/(after[0]-a[0]);
      return v+x*(m0+x*(3*(b[k]-v)-2*m0-m1+x*(2*(v-b[k])+m0+m1)));
    });
    const basis=axes(shot.side,...values.slice(4));
    return M.chain(M.translate(...values.slice(1,4)),M.axes(...basis),M.translate(0,-grip,0));
  }
  function pose(t,mm,index){
    const shot=sequences[index];
    const contact=[0,CONTACT_Y,mm*.0005+R];
    const flight=t<start?-1:t>end?1:0;
    const u=clamp((t-start)/(end-start),0,1);
    // Contact deforms the face and ball without interrupting the swing.
    const load=flight?0:shot.impact*Math.sin(Math.PI*u)**2;
    const flex=FLEX_DEPTH*load;
    const paddle=swing(shot,t);
    let centre,trace=null;
    if(flight){
      const launch=M.point(swing(shot,flight<0?start:end),contact);
      const velocity=flight<0?shot.incoming:shot.outgoing;
      // Ramped playback slows the approach and release. Gravity curves the
      // ball path in space, and the streak samples that same path behind it.
      const d=Math.abs(t-(flight<0?start:end));
      const travel=d*(.405+1.76*d);
      const point=s=>V.add(launch,[shot.side*velocity[0]*s,velocity[1]*s-.96*s*s,velocity[2]*s]);
      centre=point(travel);
      const tail=Math.min(.16,d*.55);
      if(centre[1]>.02&&tail>.03)trace=[centre,point(travel-flight*tail*.5),point(travel-flight*tail)];
    }else{
      // Keep the compressed pole seated against the moving face.
      centre=M.point(paddle,[0,CONTACT_Y,contact[2]-flex-R*BALL_INDENT*load]);
    }
    // Spin changes at impact. The rotation axis is perpendicular to the
    // horizontal flight direction, including on the two leftward strokes.
    const outgoing=shot.spin*1.9;
    const turns=(end-start)*u*(.9+.5*u*(outgoing-.9))
      +Math.min(0,t-start)*.9+Math.max(0,t-end)*outgoing;
    const angle=Math.atan2(shot.side*shot.outgoing[0],shot.outgoing[2]);
    const rotation=M.chain(M.ry(angle),M.rx(turns*2*Math.PI+.32),M.rz(.32));
    const ball=M.chain(M.translate(...centre),rotation,M.scale(BALL_SCALE));
    // Express the face normal in the spinning ball's frame. The shell, holes
    // and shadow all flatten against the same plane as the face turns.
    const normal=paddle.slice(8,11);
    const impact=load?[0,4,8].map(i=>V.dot(normal,rotation.slice(i,i+3))).concat(load):null;
    return {paddle,ball,centre,trace,flex,impact};
  }
  return {names:sequences.map(s=>s.title),pose};
})();
