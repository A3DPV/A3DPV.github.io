(function start(){
  const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
  const shellUrl=new URL(location.href);
  shellUrl.hash='';
  const siteRoot=new URL('./',shellUrl);
  const cleanUrls=['http:','https:'].includes(siteRoot.protocol);
  if(cleanUrls){
    const base=document.createElement('base');
    base.href=siteRoot.href;
    document.head.prepend(base);
  }
  const canvas=$('#scene'),homeStage=$('#home-stage'),viewStage=$('#viewer-stage'),title=$('#page-title');
  const viewTools=$('#view-tools'),play=$('#play'),scrub=$('#scrub'),search=$('#search');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),darkQuery=matchMedia('(prefers-color-scheme: dark)');
  const appearance=document.documentElement;
  const themeButton=$('#theme'),themeSun=$('[data-sun]'),themeMoon=$('[data-moon]');
  const viewerTable=$('#viewer-table'),fullscreenButton=$('#viewer-fullscreen');
  const cameras=$('.camera-buttons'),manipulators=$('.controls'),placement=$('#placement-tools');
  let focusX=0,focusY=0;
  const expandIcon=$('[data-expand]'),contractIcon=$('[data-contract]');
  let fullscreenPending=false;
  const modelData=window.PADDLE_LAB_MODELS=Object.create(null);
  const scriptRequests=new Map();
  function loadScript(src){
    if(!scriptRequests.has(src)){
      const request=new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=src;
        script.onload=()=>{script.remove();resolve();};
        script.onerror=()=>{script.remove();reject(new Error('Could not load '+src));};
        document.head.append(script);
      });
      scriptRequests.set(src,request);
      request.catch(()=>scriptRequests.delete(src));
    }
    return scriptRequests.get(src);
  }
  async function loadModel(id){
    if(modelData[id]?.parts?.length)return;
    const version=catalog[id].modelVersion;
    const src='models/'+encodeURIComponent(id)+'.js'+(version?'?v='+encodeURIComponent(version):'');
    await loadScript(src);
    scriptRequests.delete(src);
    if(!modelData[id]?.parts?.length)throw new Error('Paddle geometry is unavailable.');
  }
  const catalog=window.PADDLE_LAB_CATALOG||JSON.parse($('#catalog-data').textContent);
  let viewerRequest=0;
  let heroId=null, selected=[], retained=[], position='side', opacity=1, spanY=.505;
  let comparePicker=false,shapeFilter='';
  const outlineChoices=new Map();
  const poster=$('#home-poster'),initialPoster=poster.dataset.fallbackSrc;
  const photoCanvas=document.createElement('canvas');
  photoCanvas.className='fallback';photoCanvas.hidden=true;photoCanvas.setAttribute('role','img');
  homeStage.insertBefore(photoCanvas,canvas);
  const connection=navigator.connection;
  const lowBandwidth=connection?.saveData||['slow-2g','2g','3g'].includes(connection?.effectiveType);
  const memory={screen:'home',paused:reduce.matches,ready:false,inView:true,dead:false,raf:0,last:0};
  const fresh=()=>({pitch:.11,yaw:-.53,zoom:1,panX:0,panY:0,mode:'rotate',angle:'angle'});
  let inspect=fresh(),scene=null;
  const contacts=new Map(),overlay=$('#measure');
  const presets={angle:[.11,-.53,1],front:[0,0,1],back:[0,Math.PI,1],edge:[0,-Math.PI/2,1],cap:[-1.46,.08,1.48],grip:[-.24,-.66,2.45],rail:[.0,-1.29,1.69]};
  const statusCopy={
    angle:'Drag to rotate. Pinch or scroll to zoom. Arrow keys rotate, Shift + arrows pan.',
    front:'Face view. Drag to rotate or scroll to zoom.',
    back:'Back view. Drag to inspect the rear face.',
    edge:'Edge view. Core thickness is measured separately from any outer guard.',
    grip:'Grip detail. Rotate to inspect the wrap, collar and molded flats.',
    rail:'Guard detail. Turn to see the lip and the sidewall separately.',
    cap:'Butt-cap view. Scroll or pinch to inspect the base of the grip.',
    free:'Free view. Drag to rotate, or select Pan to move the paddle.'
  };
  function appearanceIsDark(){
    return (appearance.dataset.theme||(darkQuery.matches?'dark':'light'))==='dark';
  }
  function syncTheme(){
    const dark=appearanceIsDark();
    const label=dark?'Switch to light mode':'Switch to dark mode';
    themeButton.setAttribute('aria-label',label);
    themeButton.title=label;
    themeSun.toggleAttribute('hidden',!dark);
    themeMoon.toggleAttribute('hidden',dark);
  }
  function viewerIsFullscreen(){
    return document.fullscreenElement===viewerTable||viewerTable.classList.contains('is-expanded');
  }
  function syncFullscreen(){
    const active=viewerIsFullscreen();
    const label=active?'Exit fullscreen':'Enter fullscreen';
    viewerTable.classList.toggle('is-fullscreen',active);
    fullscreenButton.setAttribute('aria-label',label);
    fullscreenButton.title=label;
    expandIcon.toggleAttribute('hidden',active);
    contractIcon.toggleAttribute('hidden',!active);
    schedule();
  }
  function expandViewer(expanded){
    viewerTable.classList.toggle('is-expanded',expanded);
    appearance.classList.toggle('viewer-expanded',expanded);
    syncFullscreen();
  }
  async function exitViewerFullscreen(){
    if(viewerTable.classList.contains('is-expanded'))expandViewer(false);
    if(document.fullscreenElement===viewerTable)await document.exitFullscreen();
  }
  function syncPlay(){
    const text=(memory.paused?'Play ':'Pause ')+(memory.dead||studioFallback?'slideshow':'shot');
    play.querySelector('span').textContent=play.title=text;
    const canScrub=memory.paused&&currentHero?.ready&&!memory.dead&&!studioFallback;
    $('#scrub-label').hidden=!canScrub;
    $('#shot-strip').hidden=!currentHero?.ready||memory.dead||studioFallback;
    if(canScrub)scrub.value=String(Math.round(heroElapsed/heroHoldMs*1000));
    play.querySelector('path').setAttribute('d',memory.paused?'M6 3l10 7-10 7z':'M5 3h3v14H5zm7 0h3v14h-3z');
  }
  function playState(paused){
    if(paused&&fading){fading=false;heroElapsed=heroHoldMs;}
    memory.paused=paused;memory.last=0;syncPlay();schedule();
  }
  function clearPointers(){for(const id of contacts.keys()){if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}contacts.clear();}
  function syncTools(){
    $('#rotate').setAttribute('aria-pressed',String(inspect.mode==='rotate'));$('#pan').setAttribute('aria-pressed',String(inspect.mode==='pan'));
    canvas.classList.toggle('pan',inspect.mode==='pan');
    $('#zoom-level').textContent=Math.round(inspect.zoom*100)+'%';
    $$('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.angle===inspect.angle)));
    $('#view-help').textContent=inspect.mode==='pan'?'Drag to pan. Use two fingers to pan and pinch on a touch screen.':statusCopy[inspect.angle];
  }
  function applyAngle(name){
    const p=presets[name];inspect.pitch=p[0];inspect.yaw=p[1];inspect.zoom=p[2];inspect.panX=0;inspect.panY=name==='cap'?.015:0;inspect.angle=name;
    if(name==='grip'&&selected.length===1)inspect.panY=renderSize(selected[0]).length*.0254*.33;
    if(name==='rail'&&selected.length===1){inspect.panY=-renderSize(selected[0]).length*.0254*.155;if(selected[0]==='unmarked')inspect.yaw=1.29;}
    if(name==='cap'&&selected.length===1){
      inspect.zoom=3.1;
      inspect.panY=renderSize(selected[0]).length*.0254*.5*Math.cos(inspect.pitch);
    }
    syncTools();schedule();
  }
  function resetCamera(){inspect=fresh();if(selected.length===2)setPosition(position,true);else{syncTools();schedule();}}
  function moveZoom(f,anchor){
    const zoom=clamp(inspect.zoom*f,.5,6);
    const ratio=inspect.zoom/zoom;
    // Keep the world point beneath the pointer or pinch midpoint in place.
    if(anchor){
      const rect=canvas.getBoundingClientRect();
      const dx=rect.left+rect.width/2+focusX-anchor[0],dy=rect.top+rect.height/2+focusY-anchor[1];
      panByPixels(dx*(1-ratio),dy*(1-ratio));
    }
    spanY*=ratio;
    inspect.zoom=zoom;
    $('#zoom-level').textContent=Math.round(zoom*100)+'%';
    schedule();
  }
  function make(tag,className,text){
    const el=document.createElement(tag);
    if(className)el.className=className;
    if(text!==undefined)el.textContent=text;
    return el;
  }
  function link(label,href){
    const a=make('a','source-link',label);
    a.href=href;a.target='_blank';a.rel='noopener';
    return a;
  }
  function short(id){return catalog[id].shortName||catalog[id].name;}
  function entry(id){return catalog[id];}
  // Rendering may use a single nominal width where the brand lists a range.
  function renderSize(id){return catalog[id].modelSize??catalog[id];}
  const unitOptions={in:'Inches / ounces',cm:'Centimeters / grams',mm:'Millimeters / grams'};
  const mmPerUnit={in:25.4,cm:10,mm:1};
  const unitKey='paddle-lab-measurement-unit';
  const gramsPerOunce=28.349523125;
  let measurementUnit='in';
  try {
    const saved=localStorage.getItem(unitKey);
    if(Object.hasOwn(unitOptions,saved))measurementUnit=saved;
  } catch {}
  const lengthFormats=Object.fromEntries(Object.entries({in:3,cm:2,mm:1}).map(
    ([unit,maximumFractionDigits])=>[unit,new Intl.NumberFormat('en-US',{maximumFractionDigits})]
  ));
  function lengthValue(value,sourceUnit){
    return lengthFormats[measurementUnit].format(value*mmPerUnit[sourceUnit]/mmPerUnit[measurementUnit]);
  }
  function lengthLabel(value,sourceUnit){
    if(typeof value==='string'){
      const bounds=value.split('–').map(n=>parseFloat(n));
      if(bounds.every(Number.isFinite))return bounds.map(n=>lengthValue(n,sourceUnit)).join('–')+' '+measurementUnit;
    }
    return Number.isFinite(value)?lengthValue(value,sourceUnit)+' '+measurementUnit:'';
  }
  function widthLabel(m){
    return (m.widthMin?lengthValue(m.widthMin,'in')+'–':'')+lengthLabel(m.width,'in');
  }
  function coreLabel(value){
    return Number.isFinite(value)?Number(value.toFixed(3))+' mm':'';
  }
  function weightLabel(value){
    if(!value)return '';
    const spec=value.split(' (')[0];
    const ounces=spec.endsWith(' oz'), imperial=measurementUnit==='in';
    if(ounces===imperial)return spec;
    const factor=imperial?1/gramsPerOunce:gramsPerOunce;
    const format=new Intl.NumberFormat('en-US',{maximumFractionDigits:imperial?2:1});
    return spec.replace(/ (?:oz|g)$/,'').replace(/\d+(?:\.\d+)?/g,n=>format.format(Number(n)*factor))+(imperial?' oz':' g');
  }
  function folded(text){
    return String(text).normalize('NFKD').replace(/[\u0300-\u036f°®™]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  }
  const heroPool=Object.keys(catalog).filter(id=>catalog[id].thumbnail||catalog[id].poster);
  $('#catalog-size').textContent=Object.keys(catalog).length+' paddles  /  '+new Set(Object.values(catalog).map(m=>m.brand)).size+' brands';
  function shuffled(ids){
    const bag=ids.slice();
    for(let i=bag.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
    return bag;
  }
  const pairsKey='paddle-lab-last-matchups';
  let lastPicks=new Set();
  try{lastPicks=new Set(JSON.parse(localStorage.getItem(pairsKey)||'[]'));}catch{}
  function matchupCard(ids){
    const button=make('button','matchup'),photos=make('span','duo'),names=make('span','duo-names');
    button.type='button';
    button.setAttribute('aria-label','Compare '+ids.map(id=>entry(id).name).join(' and '));
    button.title=ids.map(id=>entry(id).shape).join(' vs. ');
    for(const id of ids){
      const img=make('img');img.src=entry(id).thumbnail||entry(id).poster;img.alt='';img.loading='lazy';photos.append(img);
      names.append(make('span','',short(id)));
    }
    button.append(photos,names,$('#inspect-featured svg').cloneNode(true));
    button.addEventListener('click',()=>{navigate('viewer',ids);setPosition('overlay');});
    return button;
  }
  function shuffleMatchups(){
    const candidates=shuffled(heroPool.filter(id=>!lastPicks.has(id)));
    const picks=new Set(),pairings=new Set(),cards=[];
    // A flat-top hybrid still belongs to the hybrid family.
    const family=id=>entry(id).shape.split(' · ')[0];
    const pairing=(a,b)=>[family(a),family(b)].sort().join('/');
    for(const a of candidates){
      if(picks.has(a))continue;
      const b=candidates.find(id=>!picks.has(id)&&family(id)!==family(a)&&!pairings.has(pairing(a,id)));
      if(!b)continue;
      picks.add(a);picks.add(b);pairings.add(pairing(a,b));
      cards.push(matchupCard([a,b]));
      if(cards.length===3)break;
    }
    $('#pairs').replaceChildren(...cards);
    lastPicks=picks;
    try{localStorage.setItem(pairsKey,JSON.stringify([...picks]));}catch{}
  }
  $('#shuffle').addEventListener('click',shuffleMatchups);
  const poolSignature=heroPool.slice().sort().join(',');
  const studioBallId='franklin';
  const heroHoldMs=4700,heroFadeMs=420;
  let studioFallback=false,shotIndex=0;
  let bagMemory=null;
  let currentHero=null,incomingHero=null,heroElapsed=0,fading=false,captionId=null;
  const shotButtons=shots.names.map((name,i)=>{
    const button=make('button','');
    button.type='button';button.title=name;button.setAttribute('aria-label',name);
    button.addEventListener('click',()=>{
      fading=false;heroElapsed=memory.paused ? .48*heroHoldMs : 0;
      memory.last=0;selectShot(i);syncPlay();schedule();
    });
    $('#shot-picker').append(button);
    return button;
  });
  function selectShot(index){
    shotIndex=index%shots.names.length;
    shotButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===shotIndex)));
    $('#shot-title').textContent=shots.names[shotIndex];
    canvas.setAttribute('aria-label',shots.names[shotIndex]+' with '+entry(heroId).name);
  }
  function nextFeatured(advance=true){
    if(!heroPool.length)return null;
    let state=bagMemory;
    try{state=JSON.parse(localStorage.getItem('aaron-paddle-lab-featured-v1'))||state;}catch{}
    let bag=state?.pool===poolSignature&&Array.isArray(state.bag)?state.bag.filter(id=>heroPool.includes(id)):[];
    if(!bag.length){
      bag=shuffled(heroPool);
      if(bag.length>1&&bag[bag.length-1]===state?.previous)[bag[0],bag[bag.length-1]]=[bag[bag.length-1],bag[0]];
    }
    const id=bag[bag.length-1];
    if(advance)bag.pop();
    bagMemory={pool:poolSignature,bag,previous:advance?id:state?.previous};
    try{localStorage.setItem('aaron-paddle-lab-featured-v1',JSON.stringify(bagMemory));}catch{}
    return id;
  }
  function describeHero(id){
    if(captionId===id)return;
    captionId=id;
    const m=entry(id),label=$('.caption-model');
    label.replaceChildren(make('b','',m.name),make('span','',[m.shape,coreLabel(m.core)].filter(Boolean).join('  /  ')));
    $('#inspect-featured').setAttribute('aria-label','Inspect '+m.name);
    poster.src=m.poster||(id==='franklin'?initialPoster:m.thumbnail)||initialPoster;
    poster.alt=m.poster?'Studio render of '+m.name:m.name+' reference view';
    photoCanvas.setAttribute('aria-label',m.name+' reference view');
  }
  function prepareHeroPhoto(slot){
    const m=entry(slot.id),image=new Image();
    slot.image=image;
    image.src=m.thumbnail||m.poster||initialPoster;
    image.decode().catch(()=>{
      image.src=initialPoster;
      return image.decode();
    }).then(()=>{slot.ready=true;schedule();}).catch(()=>{slot.failed=true;schedule();});
  }
  function prepareHero(slot){
    if(memory.dead||studioFallback){prepareHeroPhoto(slot);return;}
    const request=viewerRequest;
    const active=()=>request===viewerRequest&&memory.screen==='home'&&(slot===currentHero||slot===incomingHero);
    const ids=slot.id===studioBallId?[slot.id]:[slot.id,studioBallId];
    Promise.all([loadScript('js/engine.js?v=impact'),...ids.map(loadModel)]).then(async()=>{
      if(!active())return;
      const renderer=ensureScene();
      await Promise.all(ids.map(id=>renderer.preloadModel(id)));
      if(active()){slot.ready=true;if(slot===currentHero)syncPlay();schedule();}
    }).catch(()=>{
      if(!active())return;
      if(slot===currentHero){
        studioFallback=true;
        canvas.hidden=true;
        syncPlay();
        prepareHeroPhoto(slot);
      }else slot.failed=true;
    }).finally(trimModelData);
  }
  function showNextHero(startId){
    studioFallback=false;
    const first=!heroId;
    heroId=startId??nextFeatured()??studioBallId;incomingHero=null;fading=false;captionId=null;
    heroElapsed=heroHoldMs*(memory.paused ? .355 : first ? .215 : 0);
    selectShot(first?0:shotIndex+1);
    currentHero={id:heroId};describeHero(heroId);prepareHero(currentHero);
    photoCanvas.hidden=true;poster.hidden=false;canvas.hidden=true;
  }
  function advanceHero(ms){
    if(!currentHero?.ready||heroPool.length<2)return;
    if(!fading){
      heroElapsed=Math.min(heroHoldMs,heroElapsed+ms);
      if(incomingHero?.failed){incomingHero=null;heroElapsed=0;}
      if(!incomingHero&&heroElapsed>=heroHoldMs-(lowBandwidth?0:1500)){
        let id=nextFeatured();
        if(id===heroId)id=nextFeatured();
        if(id&&id!==heroId){incomingHero={id};prepareHero(incomingHero);}
      }
      if(heroElapsed===heroHoldMs&&incomingHero?.ready){fading=true;heroElapsed=0;}
    }else{
      heroElapsed=Math.min(heroFadeMs,heroElapsed+ms);
      if(heroElapsed===heroFadeMs){
        currentHero=incomingHero;heroId=currentHero.id;incomingHero=null;fading=false;heroElapsed=0;
        selectShot(shotIndex+1);describeHero(heroId);syncPlay();
        trimModelData();
      }
    }
  }
  let lastPhotoFrame;
  function drawPhotos(mix){
    const ctx=photoCanvas.getContext('2d');
    if(!ctx||!currentHero?.image?.naturalWidth)return;
    photoCanvas.hidden=false;poster.hidden=true;
    const dpr=Math.min(devicePixelRatio||1,1.75);
    const w=Math.max(2,Math.round(homeStage.clientWidth*dpr)),h=Math.max(2,Math.round(homeStage.clientHeight*dpr));
    const frameKey=[currentHero.id,incomingHero?.id,mix,w,h].join(':');
    if(frameKey===lastPhotoFrame)return;
    lastPhotoFrame=frameKey;
    if(photoCanvas.width!==w||photoCanvas.height!==h){photoCanvas.width=w;photoCanvas.height=h;}
    ctx.clearRect(0,0,w,h);
    const scale=Math.min(h/18.5,w/9),base=h/2+8.35*scale;
    function draw(slot,alpha){
      const m=renderSize(slot.id),width=m.width*scale,height=m.length*scale;
      ctx.globalAlpha=alpha;ctx.drawImage(slot.image,(w-width)/2,base-height,width,height);
    }
    ctx.globalCompositeOperation='source-over';draw(currentHero,1-mix);
    if(mix>0){ctx.globalCompositeOperation='lighter';draw(incomingHero,mix);}
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  const sortBy = $('#catalog-sort');
  const order = $('#catalog-order');
  const fields = {name:'Paddle name', brand:'Brand', shape:'Shape', weight:'Weight', core:'Core thickness', length:'Length', width:'Width', handleToBandMm:'Butt to band', handle:'Handle length', circumference:'Grip circumference'};
  for (const [key,label] of Object.entries(fields)) sortBy.add(new Option(label,key));
  const alphabetical = new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
  const isTextSort = () => ['name','brand','shape'].includes(sortBy.value);
  function orderLabels(){
    order.options[0].textContent=isTextSort()?'A to Z':'Low to high';
    order.options[1].textContent=isTextSort()?'Z to A':'High to low';
  }
  function sortableNumber(value){
    const match=String(value??'').trim().match(/^[~≈]?(\d+(?:\.\d+)?)(?:\s*[–—-]\s*(\d+(?:\.\d+)?))?/);
    if(!match)return null;
    return match[2]?(Number(match[1])+Number(match[2]))/2:Number(match[1]);
  }
  function paddleCardName(paddle){
    const prefix=paddle.brand+' ';
    return paddle.name.toLowerCase().startsWith(prefix.toLowerCase())
      ? paddle.name.slice(prefix.length)
      : paddle.name;
  }
  function compareEntries([,a],[,b]){
    const key=sortBy.value, sign=order.value==='desc'?-1:1;
    const byModel=alphabetical.compare(paddleCardName(a),paddleCardName(b));
    const byName=byModel||alphabetical.compare(a.brand,b.brand);
    if(key==='name')return sign*byModel||byName;
    if(isTextSort())return sign*alphabetical.compare(a[key],b[key])||byName;
    const sortValue=p=>{
      const value=sortableNumber(p[key]);
      if(value===null || key!=='weight')return value;
      return / oz(?: |$)/.test(p.weight)?value*gramsPerOunce:value;
    };
    const x=sortValue(a), y=sortValue(b);
    if(x===null||y===null)return Number(x===null)-Number(y===null)||byName;
    return sign*(x-y)||byName;
  }
  const snapshots = new Map();
  let activeList = null;
  function rememberList(persist=false){
    if(!activeList)return;
    const state={query:search.value,sort:sortBy.value,order:order.value,shape:shapeFilter,y:window.scrollY,
      card:document.activeElement?.closest('.paddle-card')?.id||activeList.card||''};
    activeList.card=state.card;
    for(const key of [activeList.id,activeList.path]){
      snapshots.set(key,state);
      if(persist)try{sessionStorage.setItem('paddle-list:'+key,JSON.stringify(state));}catch{}
    }
  }
  function getSnapshot(key){
    if(snapshots.has(key))return snapshots.get(key);
    try{return JSON.parse(sessionStorage.getItem('paddle-list:'+key));}catch{return null;}
  }
  function openList(ids){
    const path=pathFor(comparePicker?'compare':'catalog',ids);
    let id=history.state?.paddleList;
    if(!id){
      id=Date.now().toString(36)+Math.random().toString(36).slice(2);
      try{history.replaceState({...history.state,paddleList:id},'');}catch{}
    }
    const saved=getSnapshot(id)||getSnapshot(path)||{};
    activeList={id,path,card:saved.card||''};
    search.value=saved.query||'';
    shapeFilter=saved.shape||'';
    sortBy.value=Object.hasOwn(fields,saved.sort)?saved.sort:'name';
    order.value=saved.order==='desc'?'desc':'asc';
    orderLabels();searchCatalog();
    return saved;
  }
  if('scrollRestoration' in history)history.scrollRestoration='manual';
  addEventListener('scroll',()=>rememberList(),{passive:true});
  addEventListener('pagehide',()=>rememberList(true));
  function searchCatalog(){
    const modelList=$('#model-list');
    $$('[data-shape]').forEach(button=>button.setAttribute('aria-pressed',String(shapeFilter===button.dataset.shape)));
    const terms=folded(search.value).split(' ').filter(Boolean);
    const matches=Object.entries(catalog).filter(([id,m])=>{
      const hay=folded([m.name,m.shortName,m.brand,m.shape,m.aliases||'',coreLabel(m.core),m.core?m.core+'mm':''].join(' '));
      return (!shapeFilter||m.shape.includes(shapeFilter))&&!retained.includes(id)&&terms.every(t=>hay.includes(t));
    }).sort(compareEntries);
    const cards=document.createDocumentFragment();
    for(const [id,m] of matches){
      const card=make('button','model-row paddle-card');
      card.type='button';card.id='select-'+id;
      const action=retained.length?'Compare':comparePicker?'Select':'Inspect';
      card.setAttribute('aria-label',action+' '+m.name);
      const photo=make('span','card-photo');
      const img=make('img');img.src=m.thumbnail||m.poster;img.alt='';img.loading='lazy';photo.append(img);
      const name=paddleCardName(m);
      if(m.core)photo.append(make('span','card-core',coreLabel(m.core)));
      const tags=make('span','card-tags',[m.shape,weightLabel(m.weight)].filter(Boolean).join(' · '));
      const footer=make('span','card-foot');
      const size=m.length&&m.width?lengthValue(m.length,'in')+' × '+widthLabel(m):'';
      footer.append(make('span','',size),make('b','',action+' ↗'));
      card.append(photo,make('span','card-brand',m.brand),make('strong','card-title',name),tags,footer);
      card.addEventListener('click',()=>{
        activeList.card=card.id;
        if(comparePicker)navigate('catalog',[id]);
        else navigate('viewer',[...retained,id]);
      });
      cards.append(card);
    }
    modelList.replaceChildren(cards);
    const count=matches.length;
    $('#result-status').textContent=count?count+' '+(count===1?'paddle':'paddles')+(retained.length?' available to add':''):'No matching paddles. Try a brand or a shorter model name.';
  }

  // Keep one row order across single and paired views. Product-specific marketing
  // fields in the catalog should never change the size of the comparison table.
  const measurements=[
    ['Length',m=>lengthLabel(m.length,'in')],
    ['Width',widthLabel],
    ['Butt to band (modeled)',m=>lengthLabel(m.handleToBandMm,'mm')],
    ['Handle length',m=>lengthLabel(m.handle,'in')],
    ['Grip circumference',m=>lengthLabel(m.circumference,'in')],
    ['Core thickness',m=>coreLabel(m.core)],
    ['Weight',m=>weightLabel(m.weight)],
    ['Balance point',m=>lengthLabel(m.balancePointMm,'mm')],
    ...['Core material','Face material','Swingweight','Twistweight'].map(key=>[key,m=>m.manufacturerSpecs?.[key]])
  ];
  function showStats(){
    const host=$('#spec-panel');
    const heading=make('div','spec-heading'),unitLabel=make('label','','Units'),units=make('select');
    for(const [value,label] of Object.entries(unitOptions))units.add(new Option(label,value));
    units.value=measurementUnit;
    units.addEventListener('change',()=>{
      measurementUnit=units.value;
      try { localStorage.setItem(unitKey,measurementUnit); } catch {}
      showStats().focus({preventScroll:true});
      schedule();
    });
    unitLabel.append(units);
    heading.append(make('h2','','Specs'),unitLabel);
    const note=make('p','measurement-note','We use manufacturers’ official measurements where available. The 3D outlines may differ slightly from the actual paddles.');
    host.replaceChildren(heading,note);
    const paddles=selected.map(entry);
    const table=make('table','spec-table');const head=table.createTHead().insertRow();
    const header=make('th','','Measurement');header.scope='col';head.append(header);
    selected.forEach(id=>{
      const label=selected.length===2?short(id):entry(id).brand;
      const th=make('th','',label);th.scope='col';th.title=entry(id).name;head.append(th);
    });
    const tbody=table.createTBody();
    for(const [label,format] of measurements){
      const row=tbody.insertRow(),name=make('th','',label);
      name.scope='row';
      row.append(name);
      if(label.endsWith(' material'))row.className='material-row';
      for(const m of paddles){
        const value=format(m),cell=row.insertCell();
        if(value==null||value===''){
          cell.textContent='—';cell.className='missing';cell.setAttribute('aria-label','Not listed');
        }else{
          cell.textContent=value;
          if(m.modeledDimensions&&(label==='Length'||label==='Width'))cell.append(make('small','modeled','Modeled'));
        }
      }
    }
    const sources=make('div','spec-links');
    const sameBrand=selected.length===2&&entry(selected[0]).brand===entry(selected[1]).brand;
    for(const m of paddles){
      if(m.manufacturerUrl)sources.append(link((sameBrand?m.shortName:m.brand)+' product page ↗',m.manufacturerUrl));
    }
    host.append(table);
    if(sources.childElementCount)host.append(sources);
    if(paddles.length===2&&paddles.every(m=>m.length&&m.width&&m.core)){
      const [a,b]=paddles;
      const diff=(value,unit,more,less)=>{const n=Math.abs(value);return Number(lengthValue(n,unit))?lengthLabel(n,unit)+' '+(value>0?more:less):null;};
      const ranged=a.widthMin||b.widthMin;
      const values=[diff(b.length-a.length,'in','longer','shorter'),diff(b.width-a.width,'in',ranged?'wider at the widest point':'wider',ranged?'narrower at the widest point':'narrower')].filter(Boolean);
      const coreDelta=Math.round((b.core-a.core)*1000)/1000;
      const thickness=coreDelta?coreLabel(Math.abs(coreDelta))+(coreDelta>0?' thicker':' thinner'):null;
      const first=short(selected[0]),second=short(selected[1]);
      const firstName=first===second?a.name:first,secondName=first===second?b.name:second;
      let text;
      if(values.length)text=secondName+' is '+values.join(' and ')+' than '+firstName+'.'+(thickness?' Its core is '+thickness+'.':'');
      else if(thickness)text=secondName+' has a core '+thickness+' than '+firstName+'’s.';
      else text=firstName+' and '+secondName+' have the same length, '+(ranged?'maximum width':'width')+', and core thickness.';
      const section=make('section','shape-differences');
      const heading=make('h3','','Shape differences');
      heading.id='shape-differences-title';section.setAttribute('aria-labelledby',heading.id);
      section.append(heading,make('p','comp-delta',text));host.append(section);
    }
    return units;
  }
  function selectionControls(){
    const pair=selected.length===2,row=$('#selection-row');
    row.replaceChildren();row.classList.toggle('pair',pair);row.hidden=!pair;
    if(pair)selected.forEach((id,i)=>{
      const tag=make('span','paddle-tag'),key=make('i','key-line'+(i?' second':''));key.setAttribute('aria-hidden','true');
      const remove=make('button','','×');remove.type='button';remove.dataset.remove=id;remove.setAttribute('aria-label','Remove '+entry(id).name);
      remove.title='Remove '+entry(id).name;remove.addEventListener('click',()=>navigate('viewer',selected.filter(x=>x!==id)));
      tag.append(key,make('small','',i?'B':'A'),make('strong','',short(id)),remove);row.append(tag);
    });
    $('#add-paddle').hidden=pair||Object.keys(catalog).length<2;
    $('#copy-paddle-link').hidden=pair;
    $('#share-feedback').textContent='';
    $('#placement-tools').hidden=!pair||!memory.ready;$('#blend-tools').hidden=!pair||!memory.ready;
    $('#position-select').value=position;for(const [i,control] of [$('#outline-a'),$('#outline-b')].entries()){
      control.checked=outlineChoices.get(selected[i])===true;
      const model=selected[i]?short(selected[i]):'Paddle',prefix=(i?'B':'A')+' · ';
      const label=prefix+model;
      control.parentElement.querySelector('span').replaceChildren(make('span','outline-prefix',prefix),model);
      control.parentElement.title=label;
      control.setAttribute('aria-label',(i?'Red':'Blue')+' outline for '+label);
    }$('#opacity').value=Math.round(opacity*100);$('#opacity-value').textContent=Math.round(opacity*100)+'%';
  }
  function syncFallback(){
    const host=$('#viewer-poster');host.replaceChildren();
    const tallest=Math.max(...selected.map(id=>renderSize(id).length));
    selected.forEach(id=>{
      const m=entry(id);if(!m.thumbnail)return;
      const img=make('img');img.src=m.thumbnail;img.alt=m.name+' reference view';img.width=320;img.height=680;img.style.height=(renderSize(id).length/tallest*100)+'%';host.append(img);
    });
  }
  function setPosition(value,resetCamera=true){
    if(!['side','face','overlay','edge'].includes(value))value='side';
    position=value;
    if(selected.length===2){
      const hash=pathFor('viewer',selected)+(position==='side'?'':'/'+position);
      if(location.hash!==hash)try{history.replaceState(history.state,'',hash);}catch{}
    }
    if(resetCamera){
      inspect.panX=inspect.panY=0;inspect.zoom=1;
      if(value==='edge')applyAngle('edge');
      else if(value==='face'){inspect.pitch=.12;inspect.yaw=1.0;inspect.angle='free';}
      else applyAngle('front');
      if(value==='overlay'){
        opacity=.50;
        selected.forEach(id=>{if(!outlineChoices.has(id))outlineChoices.set(id,true);});
      }
      else{opacity=1;}
    }
    selectionControls();syncTools();schedule();
  }

  let observed=null;
  const visibility='IntersectionObserver' in window?new IntersectionObserver(entries=>{
    const current=entries.find(e=>e.target===observed);if(!current)return;
    memory.inView=current.isIntersecting;memory.last=0;if(memory.inView)schedule();
  }):null;
  function observe(stage){
    if(observed===stage)return;if(observed)visibility?.unobserve(observed);observed=stage;memory.inView=true;
    if(stage)visibility?.observe(stage);
  }
  function pathFor(page,ids){
    if(page==='viewer')return '#viewer/'+ids.join('/');
    if(page==='catalog'&&ids.length)return '#catalog/add/'+ids[0];
    return '#'+page;
  }
  function paddlePath(id){return 'paddles/'+encodeURIComponent(id)+'/';}
  function addressFor(page,ids){
    return cleanUrls&&page==='viewer'&&ids.length===1
      ? new URL(paddlePath(ids[0]),siteRoot)
      : new URL(pathFor(page,ids),shellUrl);
  }
  function readAddress(){
    if(cleanUrls&&location.pathname.startsWith(siteRoot.pathname)){
      const relative=location.pathname.slice(siteRoot.pathname.length);
      const id=relative.match(/^paddles\/([a-z0-9-]+)\/?$/)?.[1];
      if(id&&Object.hasOwn(catalog,id))return {page:'viewer',ids:[id]};
    }
    const hash=location.hash.slice(1),[page,...bits]=hash.split('/');
    const valid=xs=>Array.from(new Set(xs.filter(id=>Object.hasOwn(catalog,id)))).slice(0,2);
    if(page==='viewer'){
      const ids=valid(bits);
      return {page,ids:ids.length?ids:[Object.keys(catalog)[0]].filter(Boolean),layout:bits[2]};
    }
    if(page==='home')return {page,ids:valid(bits.slice(0,1))};
    if(page==='catalog')return {page,ids:bits[0]==='add'?valid(bits.slice(1,2)):[]};
    if(page==='compare')return {page,ids:[]};
    return {page:'home',ids:[]};
  }
  function route(page,ids=[],focus=true,keepCamera=false){
    comparePicker=page==='compare';
    if(comparePicker)page='catalog';
    if(page==='viewer'&&!ids.length)page='catalog';
    if(page!=='viewer'&&viewerIsFullscreen())exitViewerFullscreen().catch(syncFullscreen);
    rememberList(true);
    activeList=null;
    let listState=null;
    clearPointers();viewerRequest++;memory.ready=false;memory.last=0;memory.screen=page;
    for(const id of ['home','catalog','viewer'])$('#'+id).hidden=id!==page;
    const comparing=comparePicker||page==='viewer'&&ids.length===2||page==='catalog'&&ids.length===1;
    const activeNav=comparing?'nav-compare':page==='home'?'nav-home':'nav-library';
    $$('.sitebar nav button').forEach(el=>{
      if(el.id===activeNav)el.setAttribute('aria-current','page');
      else el.removeAttribute('aria-current');
    });
    appearance.dataset.page=page;
    if(page!=='home'&&!$('#contact-card').hidden)$('#contact-toggle').click();
    $('#'+page+' .title-slot').append(title);
    if(page==='viewer'){
      selected=ids.slice(0,2);retained=[];
      title.textContent=selected.length===2?'Compare':entry(selected[0]).name;
      $('#viewer').classList.toggle('comparing',selected.length===2);
      viewStage.insertBefore(canvas,overlay);canvas.hidden=true;canvas.setAttribute('role','group');
      canvas.setAttribute('aria-label','Interactive paddle inspection. Arrow keys rotate, Shift + arrows pan, plus and minus zoom.');canvas.tabIndex=0;
      if(!keepCamera){
        inspect=fresh();position='side';opacity=1;
        if(selected.length===2){inspect.pitch=0;inspect.yaw=0;inspect.angle='front';}
      }
      syncTools();selectionControls();showStats();syncFallback();observe(viewStage);
    }else if(page==='home'){
      shuffleMatchups();
      title.replaceChildren(make('span','','Compare '),make('span','','paddles '),make('em','','in 3D.'));
      homeStage.append(canvas);canvas.setAttribute('role','img');canvas.removeAttribute('tabindex');
      showNextHero(ids[0]);syncPlay();
      observe(homeStage);
    }else{
      retained=ids.slice(0,1);
      title.textContent=retained.length?'Pick a second paddle':comparePicker?'Pick your first paddle':'Paddle library';
      $('#catalog .page-header p').textContent=retained.length?'Comparing with '+entry(retained[0]).name:comparePicker?'Choose two paddles to compare at the same scale.':'';
      $('#catalog-back').textContent=retained.length?'Back to paddle':'Home';
      listState=openList(ids);observe(null);
    }
    document.title="Aaron's 3D Paddle Lab | "+(page==='home'?'Home':page==='viewer'?ids.map(short).join(' vs. '):title.textContent);
    if(page==='catalog'){
      const card=document.getElementById(listState.card||'');
      if(focus)(card||search).focus({preventScroll:true});
      window.scrollTo({top:listState.y||0,behavior:'instant'});
    }else if(focus){window.scrollTo(0,0);title.focus({preventScroll:true});}
    if(page==='viewer')startModelScene();
    trimModelData();
    schedule();
  }
  function navigate(page,ids=[],keepCamera=false){
    const address=addressFor(page,ids);
    if(keepCamera&&ids.length===2&&position!=='side')address.hash+='/'+position;
    if(location.href===address.href&&memory.screen===page)return;
    try{history.pushState(null,'',address);}
    catch{location.href=new URL(pathFor(page,ids),shellUrl).href;return;}
    route(page,ids,true,keepCamera);
  }
  function readRoute(focus=true){
    const {page,ids,layout}=readAddress();
    if(cleanUrls&&page==='viewer'&&ids.length===1){
      const address=addressFor(page,ids);
      if(location.href!==address.href){
        try{history.replaceState(history.state,'',address);}catch{}
      }
    }
    route(page,ids,focus);
    if(page==='viewer'&&ids.length===2&&layout)setPosition(layout);
  }
  addEventListener('popstate',()=>readRoute());
  $('#go-home').addEventListener('click',()=>navigate('home'));
  $('#nav-home').addEventListener('click',()=>navigate('home'));
  $('#nav-library').addEventListener('click',()=>navigate('catalog'));
  $('#nav-compare').addEventListener('click',()=>{
    if(memory.screen==='viewer'&&selected.length===1)navigate('catalog',selected);
    else navigate('compare');
  });
  $('#inspect-featured').addEventListener('click',()=>navigate('viewer',[heroId]));
  $('#skip').addEventListener('click',()=>{showNextHero();syncPlay();schedule();});
  $('#next').addEventListener('click',()=>navigate('catalog'));
  $('#catalog-back').addEventListener('click',()=>retained.length?navigate('viewer',retained):navigate('home'));
  $('#browse').addEventListener('click',()=>navigate('catalog'));
  $('#copy-paddle-link').addEventListener('click',async()=>{
    const [id]=selected;
    if(selected.length!==1)return;
    const url=addressFor('viewer',[id]).href;
    try {
      await navigator.clipboard.writeText(url);
      if(memory.screen==='viewer'&&selected.length===1&&selected[0]===id){
        $('#share-feedback').textContent='Paddle link copied.';
        setTimeout(()=>{$('#share-feedback').textContent='';},2200);
      }
    } catch {
      window.prompt('Copy this paddle link',url);
    }
  });
  $('#footer-library').addEventListener('click',()=>navigate('catalog'));
  $('#add-paddle').addEventListener('click',()=>navigate('catalog',selected.slice(0,1)));
  $('#swap-order').addEventListener('click',()=>navigate('viewer',selected.slice().reverse(),true));
  $('#position-select').addEventListener('change',e=>setPosition(e.target.value));
  [$('#outline-a'),$('#outline-b')].forEach((control,i)=>{
    control.addEventListener('change',()=>{outlineChoices.set(selected[i],control.checked);schedule();});
  });
  $('#opacity').addEventListener('input',e=>{opacity=Number(e.target.value)/100;$('#opacity-value').textContent=e.target.value+'%';schedule();});
  function updateList(){
    activeList.card='';
    orderLabels();searchCatalog();rememberList(true);
  }
  search.addEventListener('input',updateList);
  $$('[data-shape]').forEach(button=>button.addEventListener('click',()=>{
    shapeFilter=button.dataset.shape;updateList();
  }));
  sortBy.addEventListener('change',updateList);
  order.addEventListener('change',updateList);

  play.addEventListener('click',()=>playState(!memory.paused));
  scrub.addEventListener('input',()=>{
    heroElapsed=heroHoldMs*Number(scrub.value)/1000;
    schedule();
  });
  syncTheme();
  themeButton.addEventListener('click',()=>{
    const next=appearanceIsDark()?'light':'dark';
    appearance.dataset.theme=next;
    try{localStorage.setItem('aaron-paddle-lab-theme',next);}catch{}
    syncTheme();
    schedule();
  });
  darkQuery.addEventListener('change',()=>{syncTheme();schedule();});
  document.addEventListener('fullscreenchange',syncFullscreen);
  fullscreenButton.addEventListener('click',async()=>{
    if(fullscreenPending)return;
    fullscreenPending=true;
    try{
      if(viewerIsFullscreen()){
        await exitViewerFullscreen();
      }else if(document.fullscreenEnabled&&viewerTable.requestFullscreen){
        await viewerTable.requestFullscreen();
      }else{
        expandViewer(true);
      }
    }catch{
      if(memory.screen==='viewer'&&!viewerIsFullscreen())expandViewer(true);
    }finally{
      fullscreenPending=false;
      if(memory.screen!=='viewer'&&viewerIsFullscreen())exitViewerFullscreen().catch(syncFullscreen);
      syncFullscreen();
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&viewerTable.classList.contains('is-expanded')){
      expandViewer(false);
      fullscreenButton.focus({preventScroll:true});
    }
  });
  reduce.addEventListener('change',e=>{if(e.matches)playState(true);});
  document.addEventListener('visibilitychange',()=>{memory.last=0;if(!document.hidden)schedule();});
  for(const mode of ['rotate','pan'])$('#'+mode).addEventListener('click',()=>{inspect.mode=mode;syncTools();});
  $('#plus').addEventListener('click',()=>moveZoom(1.15));$('#minus').addEventListener('click',()=>moveZoom(1/1.15));
  $('#reset').addEventListener('click',()=>{resetCamera();});
  $$('[data-angle]').forEach(b=>b.addEventListener('click',()=>applyAngle(b.dataset.angle)));
  function panByPixels(dx,dy){
    const h=canvas.clientHeight,span=spanY;
    inspect.panX=clamp(inspect.panX+dx*span/h,-.46,.46);inspect.panY=clamp(inspect.panY-dy*span/h,-.46,.46);
  }
  function dragRotate(dx,dy){inspect.yaw+=dx*.009;inspect.pitch=clamp(inspect.pitch+dy*.008,-Math.PI,Math.PI);inspect.angle='free';syncTools();}
  const midpoint=(a,b)=>[(a.x+b.x)/2,(a.y+b.y)/2],dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  canvas.addEventListener('pointerdown',e=>{
    if(memory.screen!=='viewer'||!memory.ready)return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});e.preventDefault();
  });
  canvas.addEventListener('pointermove',e=>{
    const old=contacts.get(e.pointerId);if(!old)return;
    const next={x:e.clientX,y:e.clientY},others=Array.from(contacts).filter(([id])=>id!==e.pointerId);
    if(others.length===1){
      const other=others[0][1],a=midpoint(old,other),b=midpoint(next,other),d0=dist(old,other),d1=dist(next,other);
      if(d0>2&&d1>2)moveZoom(d1/d0,a);
      panByPixels(b[0]-a[0],b[1]-a[1]);
    }else if(!others.length){
      if(inspect.mode==='pan'||e.shiftKey||(e.buttons&2))panByPixels(next.x-old.x,next.y-old.y);
      else dragRotate(next.x-old.x,next.y-old.y);
    }
    contacts.set(e.pointerId,next);schedule();
  });
  function endPointer(e){contacts.delete(e.pointerId);}
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,endPointer);
  canvas.addEventListener('contextmenu',e=>{if(memory.screen==='viewer')e.preventDefault();});
  canvas.addEventListener('wheel',e=>{
    if(memory.screen!=='viewer'||!memory.ready)return;
    e.preventDefault();
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    moveZoom(Math.exp(-clamp(pixels,-300,300)*.00155),[e.clientX,e.clientY]);
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    const moves={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]};
    if(moves[e.key]){e.preventDefault();const [dx,dy]=moves[e.key];if(e.shiftKey)panByPixels(dx,dy);else dragRotate(dx,dy);schedule();}
    else if(['+','=','-','_'].includes(e.key)){e.preventDefault();moveZoom(e.key==='-'||e.key==='_'?1/1.15:1.15);}
    else if(e.key==='Home'){e.preventDefault();resetCamera();}
  });
  const svgNS='http://www.w3.org/2000/svg';
  function appendSVG(tag,attrs,text){
    const node=document.createElementNS(svgNS,tag);for(const [key,val] of Object.entries(attrs))node.setAttribute(key,val);if(text)node.textContent=text;overlay.append(node);
  }
  function dimensions(frame){
    overlay.replaceChildren();
    
    const w=canvas.clientWidth,h=canvas.clientHeight,transform=M.mul(frame.vp,frame.models?.[0]||frame.paddle);
    spanY=frame.spanY||.505/inspect.zoom;
    overlay.setAttribute('viewBox','0 0 '+w+' '+h);
    const screen=p=>{const v=M.point(transform,p);return [(1+v[0])*w/2,(1-v[1])*h/2];};
    function ruler(a,b,text,align){
      if([...a,...b].some(v=>!Number.isFinite(v)))return;
      const [x0,y0]=a,[x1,y1]=b,horiz=align==='horizontal';
      appendSVG('line',{x1:x0,y1:y0,x2:x1,y2:y1});
      for(const [x,y] of [a,b])appendSVG('line',{x1:x-(horiz?0:4),x2:x+(horiz?0:4),y1:y-(horiz?4:0),y2:y+(horiz?4:0)});
      const x=horiz?(x0+x1)/2:x0-8,y=(y0+y1)/2-(horiz?7:0);
      if(x>12&&x<w-12&&y>9&&y<h-8)appendSVG('text',{x,y,'text-anchor':horiz?'middle':'end'},text);
    }
    const maxPixels=Math.min(95,w*.22);
    const increments=measurementUnit==='in'
      ? [.125,.25,.5,1,2,3,4,6,8].map(inches=>inches*.0254)
      : [.001,.002,.005,.01,.02,.05,.1,.2];
    const metres=increments.filter(m=>m*h/spanY<=maxPixels).pop()||increments[0];
    const lengthPx=metres*h/spanY;
    appendSVG('path',{d:'M16 '+(h-18)+'v5h'+lengthPx+'v-5'});
    appendSVG('text',{x:16+lengthPx/2,y:h-22,'text-anchor':'middle',class:'scale-text'},lengthLabel(metres*1000,'mm'));
    if(selected.length!==1||!['front','edge'].includes(inspect.angle))return;
    const current=entry(selected[0]);
    if(!current.length||!current.width)return;
    const physicalHeight=current.length*.0254,halfWidth=current.width*.0254/2;
    if(inspect.angle==='front'){
      const top=screen([0,physicalHeight,0]),bas=screen([0,0,0]),left=screen([-halfWidth,physicalHeight*.8,0]),right=screen([halfWidth,physicalHeight*.8,0]);
      const suffix=current.modeledDimensions?' (modeled)':'';
      ruler([left[0],top[1]-9],[right[0],top[1]-9],widthLabel(current)+suffix,'horizontal');
      const x=left[0]-12;
      if(x>63)ruler([x,top[1]],[x,bas[1]],lengthLabel(current.length,'in')+suffix,'vertical');
    }else if(current.core){
      const a=screen([0,physicalHeight,-current.core/2000]),b=screen([0,physicalHeight,current.core/2000]);
      ruler([a[0],a[1]-9],[b[0],b[1]-9],coreLabel(current.core)+' core','horizontal');
    }
  }
  // Fit at 100% inside the unobstructed area. Keep the full canvas available
  // for rotation and zoom, even where the glass tools sit over the scene.
  function cameraFrame(){
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
    const buttons=cameras.getBoundingClientRect(),tools=manipulators.getBoundingClientRect();
    const pair=selected.length===2;
    const bottom=Math.max(24,rect.bottom-buttons.top+13);
    const left=tools.top<rect.bottom && tools.height>tools.width ? tools.right-rect.left : 0;
    let top=pair?26:38;
    if(pair){
      const menu=placement.getBoundingClientRect();
      const width=(h-bottom-top)*(position==='side'||position==='edge'?1.13:.54);
      if((w-width)/2<menu.right-rect.left+10)top=menu.bottom-rect.top+10;
    }
    focusY=(top-bottom)/2;
    focusX=Math.min(left/2,Math.max(0,(h*(pair?1.1:.54)+2*left-w)/2));
    return {width:Math.max(.5,1-2*focusX/w),height:Math.max(.5,1-(top+bottom)/h),
      x:focusX/h,y:-focusY/h};
  }
  function schedule(){
    const canDraw=memory.screen==='home'||(memory.screen==='viewer'&&memory.ready);
    if(!memory.raf&&!document.hidden&&canDraw)memory.raf=requestAnimationFrame(frame);
  }
  function frame(now){
    memory.raf=0;
    if(document.hidden)return;
    if(memory.screen==='home'){
      if(!currentHero?.ready){memory.last=0;return;}
      const moving=!memory.paused&&memory.inView;
      const delta=moving&&memory.last?Math.min(now-memory.last,40):0;
      if(moving)advanceHero(delta);
      memory.last=moving?now:0;
      const progress=fading?heroElapsed/heroFadeMs:0;
      const mix=progress*progress*(3-2*progress);
      if(memory.dead||studioFallback)drawPhotos(mix);
      else {
        const poses=[shots.pose(fading?1:heroElapsed/heroHoldMs,renderSize(heroId).core,shotIndex)];
        if(fading)poses.push(shots.pose(0,renderSize(incomingHero.id).core,(shotIndex+1)%shots.names.length));
        canvas.hidden=false;
        scene.render({studio:true,poses,heroId,
          heroNextId:fading?incomingHero.id:null,heroMix:mix,preloadId:incomingHero?.id,
          studioBallId,inspect,dark:appearanceIsDark()});
        poster.hidden=true;
      }
      if(moving)schedule();
      return;
    }
    if(memory.screen==='viewer'&&memory.ready){
      const result=scene.render({studio:false,selected,position,opacity,frame:cameraFrame(),
        outlineMask:selected.map(id=>outlineChoices.get(id)===true),inspect,dark:appearanceIsDark()});
      dimensions(result);
    }
  }
  function setViewerReady(ready,message=''){
    memory.ready=ready;
    canvas.hidden=!ready;
    viewTools.hidden=!ready;
    $('#viewer-poster').hidden=ready;
    const status=$('#viewer-status');
    status.textContent=message;
    status.hidden=!message;
    if(!ready)overlay.replaceChildren();
    selectionControls();
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    memory.dead=true;
    viewerRequest++;
    if(memory.screen==='viewer')setViewerReady(false,'3D is unavailable. Showing reference photos.');
    if(memory.screen==='home'){showNextHero();syncPlay();}
  });
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  const resizeObserver=new ResizeObserver(schedule);
  resizeObserver.observe(homeStage);
  resizeObserver.observe(viewStage);
  for(const element of [cameras,manipulators,placement])resizeObserver.observe(element);
  function ensureScene(){
    if(!scene){
      try {scene=webglScene(canvas,modelData,schedule,{lazy:true});}
      catch(error){memory.dead=true;throw error;}
    }
    return scene;
  }
  function trimModelData(){
    const keep=memory.screen==='home'?[studioBallId,currentHero?.id,incomingHero?.id]
      :memory.screen==='viewer'?selected:[];
    for(const id of Object.keys(modelData))if(!keep.includes(id))delete modelData[id];
  }
  async function startModelScene(){
    const request=++viewerRequest,ids=selected.slice();
    setViewerReady(false,memory.dead?'3D is unavailable. Showing reference photos.':'Loading 3D models…');
    if(memory.dead)return;
    const isCurrent=()=>request===viewerRequest&&memory.screen==='viewer';
    try {
      await Promise.all([loadScript('js/engine.js?v=impact'),...ids.map(loadModel)]);
      if(!isCurrent())return;
      const renderer=ensureScene();
      await Promise.all(ids.map(id=>renderer.preloadModel(id)));
      if(!isCurrent())return;
      setViewerReady(true);
      schedule();
    } catch {
      if(!isCurrent())return;
      setViewerReady(false,'3D could not load. Showing reference photos.');
      if(!memory.dead){
        const retry=make('button','quiet','Retry 3D');
        retry.type='button';
        retry.addEventListener('click',startModelScene);
        $('#viewer-status').append(retry);
      }
    } finally {trimModelData();}
  }
  syncPlay();readRoute(false);
})();
