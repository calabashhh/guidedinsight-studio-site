/* Ocean Surface Movement · static snapshots; NOAA collection runs separately. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const recentView=new URLSearchParams(location.search).get('view')==='recent';
  const state = {recent:recentView,health:null,data:null,index:28,selected:'7810121',zone:'America/New_York',theme:'observatory',analysis:null,playing:false,timer:null,overview:true};
  const palettes={observatory:{land:'#1c3e4e',shore:'#345d6c',grid:'#3b6276',other:'#79b6c9',future:'#567d90',net:'#a2c9ec'}};
  let map, landData, landLayer, pathLayer, markerLayer, gridLayer, geographicLabels, netLayer;
  const formatNumber = n => new Intl.NumberFormat('en',{maximumFractionDigits:n<10?1:0}).format(n);
  const zoneLabel = (t=state.data?.anchors[state.index]) => new Intl.DateTimeFormat('en-US',{timeZone:state.zone,timeZoneName:'short'}).formatToParts(new Date(t*1000)).find(p=>p.type==='timeZoneName').value;
  const formatter = options => new Intl.DateTimeFormat('en-GB',{timeZone:state.zone,...options});
  const shortDate = t => formatter({day:'numeric',month:'short'}).format(new Date(t*1000));
  const time = t => formatter({hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t*1000));
  const track = () => state.data.tracks.find(t => t.id===state.selected);
  const point = () => track().points[state.index];
  const validPoints = t => t.points.filter(Boolean);
  const trackColor = t => t.id==='5401606'?'#8dbdff':t.id==='7810121'?'#ffb373':'#7bd5c4';
  function applyMapTheme(){const c=palettes[state.theme];landLayer.setStyle({color:c.shore,fillColor:c.land});graticule();render();}
  function ageLabel(t) {
    const hours=Math.max(0,(Date.now()/1000-t)/3600);
    if(hours<1) return Math.floor(hours*60)+' min';
    if(hours<24) return Math.floor(hours)+'h '+Math.floor((hours%1)*60)+'m';
    return Math.floor(hours/24)+'d '+Math.floor(hours%24)+'h';
  }
  function say(message) {$('announcement').textContent=message;}
  function setPlaying(value) {
    clearTimeout(state.timer);state.playing=value;
    $('play').setAttribute('aria-label',value?'Pause replay':'Play replay');
    $('play-icon').innerHTML=value?'<path d="M7 5h4v14H7zm7 0h4v14h-4Z"/>':'<path d="m9 5 11 7-11 7Z"/>';
    if(value){if(state.index===28){state.index=0;render();}scheduleFrame();}
  }
  function scheduleFrame(){state.timer=setTimeout(()=>{if(state.index<28){state.index++;render();if(state.index===28)setPlaying(false);else scheduleFrame();}else setPlaying(false);},Number($('speed').value));}
  function moveTo(index){setPlaying(false);state.index=Math.max(0,Math.min(28,index));render();}
  function fitSelected(){state.overview=false;map.fitBounds(validPoints(track()).map(p=>[p.lat,p.lon]),{padding:[65,100],maxZoom:8.5,animate:false});updateMapStatus();}
  function fitAll(){state.overview=true;map.fitBounds([[24,-82],[46,-43]],{paddingTopLeft:[30,115],paddingBottomRight:[30,75],maxZoom:5,animate:false});updateMapStatus();}
  function selectTrack(id,focus=false){
    state.selected=id;render();if(focus)fitSelected();
    say('Selected WMO '+(track().code||id)+'. '+track().title+'.');
  }
  function updateMapStatus(){
    if(!state.data)return;
    const count=state.data.tracks.filter(t=>t.points[state.index]).length;
    $('map-status').textContent=count+' of '+state.data.tracks.length+' buoys have a report at this step · Drag to pan / scroll to zoom';
    updateLocator();
  }
  function graticule(){
    gridLayer.clearLayers();
    const b=map.getBounds(),span=b.getEast()-b.getWest();
    const step=span>40?10:span>15?5:span>6?2:span>2?1:.5;
    const w=Math.max(-180,b.getWest()),e=Math.min(180,b.getEast()),s=Math.max(-80,b.getSouth()),n=Math.min(80,b.getNorth());
    const style={color:palettes[state.theme].grid,weight:.6,opacity:.36,interactive:false};
    for(let lon=Math.ceil(w/step)*step;lon<e;lon+=step){
      L.polyline([[s,lon],[n,lon]],style).addTo(gridLayer);
      L.marker([n-(n-s)*.026,lon],{icon:L.divIcon({className:'map-label',html:Math.abs(lon)+'°'+(lon<0?'W':'E'),iconSize:[42,12],iconAnchor:[20,6]}),interactive:false,keyboard:false}).addTo(gridLayer);
    }
    for(let lat=Math.ceil(s/step)*step;lat<n;lat+=step){
      L.polyline([[lat,w],[lat,e]],style).addTo(gridLayer);
      L.marker([lat,w+(e-w)*.018],{icon:L.divIcon({className:'map-label',html:Math.abs(lat)+'°'+(lat<0?'S':'N'),iconSize:[36,12],iconAnchor:[0,6]}),interactive:false,keyboard:false}).addTo(gridLayer);
    }
    updateLocator();
  }
  function updateLocator(){
    if(!landData||!map||!state.data)return;
    document.querySelector('.locator').hidden=state.overview;
    const svg=$('locator-svg'),ns='http://www.w3.org/2000/svg';
    if(!svg.dataset.built){
      const pathFor=ring=>ring.map((p,i)=>(i?'L':'M')+((p[0]+100)/70*180).toFixed(1)+','+((55-p[1])/45*120).toFixed(1)).join(' ')+'Z';
      landData.features.forEach(f=>{
        const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
        const path=document.createElementNS(ns,'path');path.setAttribute('d',polys.map(poly=>poly.map(pathFor).join(' ')).join(' '));path.setAttribute('fill','#1c3e4e');path.setAttribute('stroke','#345d6c');path.setAttribute('stroke-width','.35');svg.append(path);
      });
      const box=document.createElementNS(ns,'rect');box.id='locator-view';box.setAttribute('fill','#cc613d0c');box.setAttribute('stroke','#8ea99a');box.setAttribute('stroke-width','.7');svg.append(box);
      const dot=document.createElementNS(ns,'circle');dot.id='locator-dot';dot.setAttribute('r','3');dot.setAttribute('stroke','#fffdf4');dot.setAttribute('stroke-width','1');svg.append(dot);svg.dataset.built='true';
    }
    const b=map.getBounds(),p=point();
    const rect=$('locator-view');rect.setAttribute('x',(b.getWest()+100)/70*180);rect.setAttribute('y',(55-b.getNorth())/45*120);rect.setAttribute('width',(b.getEast()-b.getWest())/70*180);rect.setAttribute('height',(b.getNorth()-b.getSouth())/45*120);
    const dot=$('locator-dot');dot.style.display=p?'':'none';if(p){dot.setAttribute('cx',(p.lon+100)/70*180);dot.setAttribute('cy',(55-p.lat)/45*120);dot.setAttribute('fill',trackColor(track()));}
  }
  function buildMap(){
    map=L.map('map',{zoomControl:false,attributionControl:true,preferCanvas:false,minZoom:3,maxZoom:11,zoomSnap:.25,scrollWheelZoom:true,worldCopyJump:false,maxBounds:[[-5,-120],[65,0]],maxBoundsViscosity:.8});
    map.attributionControl.setPrefix('<a href="https://leafletjs.com/" target="_blank" rel="noopener">Leaflet</a>');
    map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>');
    map.createPane('land');map.getPane('land').style.zIndex=210;map.getPane('land').style.pointerEvents='none';
    map.createPane('grid');map.getPane('grid').style.zIndex=220;map.getPane('grid').style.pointerEvents='none';
    landLayer=L.geoJSON(landData,{pane:'land',interactive:false,style:{color:palettes[state.theme].shore,weight:.7,fillColor:palettes[state.theme].land,fillOpacity:1}}).addTo(map);
    gridLayer=L.layerGroup().addTo(map);pathLayer=L.layerGroup().addTo(map);netLayer=L.layerGroup().addTo(map);markerLayer=L.layerGroup().addTo(map);
    geographicLabels=L.layerGroup().addTo(map);
    const labels=[{p:[41,-71.8],name:'NORTH AMERICA',c:'land-label'},{p:[30,-65],name:'Sargasso Sea',c:'ocean-label'},{p:[42,-54],name:'North Atlantic Ocean',c:'ocean-label'}];
    labels.forEach(l=>L.marker(l.p,{icon:L.divIcon({className:l.c,html:l.name,iconSize:[180,20],iconAnchor:[90,10]}),interactive:false,keyboard:false}).addTo(geographicLabels));
    L.control.zoom({position:'bottomright'}).addTo(map);
    L.control.scale({position:'bottomright',imperial:false,maxWidth:110}).addTo(map);
    map.on('moveend',graticule);map.on('zoomend',()=>{if(map.getZoom()>6)map.removeLayer(geographicLabels);else if(!map.hasLayer(geographicLabels))map.addLayer(geographicLabels);});
    fitAll();
    window.addEventListener('resize',()=>map.invalidateSize());
    // Exposed for reproducible UI checks, not used for remote data access.
    window.drifterExplorer={getState:()=>({index:state.index,selected:state.selected,playing:state.playing,zone:state.zone,theme:state.theme,overview:state.overview,tracks:state.data.tracks.length}),selectTrack,moveTo,fitAll,map};
  }
  function splitSegments(points){
    const result=[];let part=[];
    points.forEach((p,i)=>{if(!p){if(part.length)result.push(part);part=[];return;}if(i&&points[i-1]&&p.t-points[i-1].t>9*3600){if(part.length)result.push(part);part=[];}part.push([p.lat,p.lon]);});
    if(part.length)result.push(part);return result;
  }
  function drawTracks(){
    pathLayer.clearLayers();markerLayer.clearLayers();netLayer.clearLayers();
    const whole=$('show-whole').checked;
    // Selected path renders last so it stays legible over other observations.
    [...state.data.tracks].sort((a,b)=>(a.id===state.selected)-(b.id===state.selected)).forEach(t=>{
      const selected=t.id===state.selected,p=t.points[state.index],color=selected?trackColor(t):palettes[state.theme].other;
      if(whole&&state.index<28){splitSegments(t.points.slice(state.index)).forEach(part=>L.polyline(part,{color:selected?trackColor(t):palettes[state.theme].future,weight:selected?1.6:1.1,opacity:selected?.4:.23,dashArray:'4 6',interactive:false}).addTo(pathLayer));}
      const past=t.points.slice(0,state.index+1);
      splitSegments(past).forEach(part=>{
        L.polyline(part,{color,weight:selected?3:1.3,opacity:selected?1:.53,lineCap:'round',interactive:false}).addTo(pathLayer);
        if(part.length>1)L.polyline(part,{color:'transparent',weight:18,opacity:0,interactive:true,bubblingMouseEvents:false}).on('click',()=>selectTrack(t.id)).addTo(pathLayer);
      });
      if(selected){
        past.forEach((v,i)=>{if(v&&i!==state.index)L.circleMarker([v.lat,v.lon],{radius:i===past.findIndex(Boolean)?3.5:2,color:trackColor(t),weight:1.1,fillColor:state.theme==='observatory'?'#182e41':'#fff',fillOpacity:.95,interactive:false}).addTo(markerLayer);});
        if(p&&p.net>0&&p.direct)L.polyline(p.direct,{color:palettes[state.theme].net,weight:1.3,opacity:.8,dashArray:'2 5',interactive:false}).addTo(netLayer);
      }
      if(!p)return;
      const marker=L.marker([p.lat,p.lon],{icon:L.divIcon({className:'end-marker'+(selected?' selected':''),html:'',iconSize:[selected?14:11,selected?14:11],iconAnchor:[selected?7:5.5,selected?7:5.5]}),title:'WMO '+(t.code||t.id)+' · '+t.kind,keyboard:true,riseOnHover:true,zIndexOffset:selected?1000:0});
      marker.on('add',()=>{const element=marker.getElement();if(element){element.style.setProperty('--c',color);element.setAttribute('aria-label','Select drifter '+t.id+', '+t.kind);}});
      const tooltip=document.createElement('div'),tipTitle=document.createElement('strong'),tipDetail=document.createElement('small');
      tipTitle.textContent='Buoy '+(t.code||t.id);tipDetail.textContent=t.kind+' · '+shortDate(p.t)+' '+time(p.t)+' '+zoneLabel(p.t);tooltip.append(tipTitle,document.createElement('br'),tipDetail);
      marker.bindTooltip(tooltip,{direction:'top',offset:[0,-8]});
      marker.on('click',()=>selectTrack(t.id));marker.addTo(markerLayer);
    });
    $('future-legend').hidden=!(whole&&state.index<28);
    updateMapStatus();
  }
  function buildList(){
    const list=$('track-list');list.replaceChildren();const query=$('track-search').value.trim();
    state.data.tracks.forEach(t=>{
      if(query&&!t.id.includes(query))return;
      const button=document.createElement('button');button.className='track-row';button.dataset.id=t.id;button.style.setProperty('--c',trackColor(t));
      const swatch=document.createElement('span');swatch.className='swatch';
      const name=document.createElement('span');name.textContent=t.id;
      const kind=document.createElement('span');kind.className='row-kind';kind.textContent=t.complete?'Complete':'Partial · '+t.sampleCount+'/29';
      button.append(swatch,name,kind);button.setAttribute('aria-label','Select drifter '+t.id+', '+t.kind);button.addEventListener('click',()=>selectTrack(t.id));list.append(button);
    });
    if(!list.children.length){const empty=document.createElement('p');empty.className='selection-note';empty.textContent='No buoy ID matches this search.';list.append(empty);}
  }
  function updateTimes(){
    const t=state.data.anchors[state.index],p=point(),first=state.data.anchors[0],last=state.data.anchors[28];
    $('window-label').textContent=shortDate(first)+' — '+shortDate(last)+' '+formatter({year:'numeric'}).format(new Date(last*1000));
    $('replay-date').textContent=shortDate(t)+' · '+time(t)+' ';
    const zone=document.createElement('span');zone.textContent=zoneLabel();$('replay-date').append(zone);
    $('replay-label').textContent=state.index===28?'END OF OBSERVATION WINDOW':state.index===0?'START OF OBSERVATION WINDOW':'OBSERVATION REPLAY';
    $('report-time').textContent=p?shortDate(p.t)+' · '+time(p.t)+' '+zoneLabel(p.t):'No report for this sample';
    $('timezone-label').textContent='US Eastern · '+zoneLabel(t);
    $('timeline-ticks').replaceChildren(...[0,4,8,12,16,20,24,28].map(i=>{const el=document.createElement('span');el.textContent=shortDate(state.data.anchors[i]);return el;}));
    $('time-slider').setAttribute('aria-valuetext',shortDate(t)+' '+time(t)+' '+zoneLabel()+', sample '+(state.index+1)+' of 29');
    const saved=Date.parse(state.data.snapshotCompletedAt)/1000;
    $('snapshot-method').textContent='Source snapshot retrieved '+shortDate(saved)+' '+formatter({year:'numeric'}).format(new Date(saved*1000))+', '+time(saved)+' '+zoneLabel(saved)+(state.recent?'. This rolling snapshot updates only when the separate collection and publication jobs succeed.':'. The replay uses the fixed week shown on the map; it does not update automatically.');
    const c=state.data.coverage;
    $('method-coverage').textContent=c.displayed+' buoy tracks are shown from '+c.reportedCodes+' reporting platform codes in the region and saved window. '+c.complete+' have all 29 samples and '+c.partial+' are partial. '+c.genericCodes+' generic classifications and '+c.excludedSpeedCodes.length+' platforms with a speed-review flag in the '+(state.recent?'rolling source inventory':'wider two-week inventory')+' are excluded. The example buttons are shortcuts, not the extent of coverage. ';
    $('source-note').textContent=(state.recent?(state.data.sourceLabel||'NOAA AOML / OSMC'):'NOAA AOML / OSMC')+' · '+(state.recent?'Collected snapshot saved ':'Archived snapshot saved ')+shortDate(saved)+' '+formatter({year:'numeric'}).format(new Date(saved*1000))+' · '+zoneLabel(saved);
  }
  function render(){
    if(!state.data)return;
    const t=track(),p=point(),straight=p?.straightness??null;
    $('selected-id').textContent='WMO '+(t.code||t.id);$('selected-kind').textContent=t.kind;
    $('selected-title').textContent=t.title;$('selected-note').textContent=t.note;
    document.querySelector('.selected-card').style.setProperty('--track-color',trackColor(t));
    document.querySelector('.map-column').style.setProperty('--accent',trackColor(t));
    $('distance-value').textContent=p?(p.hasGap?'≥ ':'')+formatNumber(p.distance):'—';$('net-value').textContent=p?formatNumber(p.net):'—';
    $('straightness-value').textContent=straight===null?'—':straight.toFixed(2);
    $('straightness-bar').style.width=(straight===null?0:Math.min(100,straight*100))+'%';
    $('finding').textContent=!p?'No qualifying report at this step. The map leaves the position empty.':p.hasGap?'Missing intervals: travelled distance is a lower bound; straightness is withheld.':straight===null?'First available position. Movement totals start here.':'Distance from start is '+Math.round(straight*100)+'% of sampled path length at this step.';
    $('finding').classList.toggle('warning',!p||p.hasGap);
    $('report-position').textContent=p?Math.abs(p.lat).toFixed(3)+'°'+(p.lat>=0?'N':'S')+'  '+Math.abs(p.lon).toFixed(3)+'°'+(p.lon<0?'W':'E'):'—';
    $('report-age').textContent=p?ageLabel(p.t)+(state.recent?' since report':' · archived'):'—';
    $('track-coverage').textContent=t.sampleCount+' of 29 samples · '+(t.complete?'complete':'partial');
    $('measurement-period').textContent=p?'Measured from '+shortDate(t.firstTime)+' '+time(t.firstTime)+' to '+shortDate(p.t)+' '+time(p.t)+' '+zoneLabel(p.t)+'.':'No distances estimated across missing reports.';
    $('sample-note').textContent='Step '+(state.index+1)+' / 29 · Actual sampled reports';
    $('map-coverage').textContent=state.data.tracks.length+' buoy tracks · '+state.data.coverage.partial+' partial · 6-hour samples';
    $('time-slider').value=String(state.index);const root=getComputedStyle(document.body);$('time-slider').style.background='linear-gradient(to right, '+root.getPropertyValue('--ink')+' '+(state.index/28*100)+'%, '+root.getPropertyValue('--line')+' '+(state.index/28*100)+'%)';
    $('step-back').disabled=state.index===0;$('step-forward').disabled=state.index===28;
    document.querySelectorAll('[data-id]').forEach(el=>{const active=el.dataset.id===state.selected;el.classList.toggle('active',active);el.setAttribute('aria-pressed',String(active));});
    updateTimes();if(map)drawTracks();
  }
  function downloadTrack(){
    const t=track();
    const rows=[['wmo','observation_time_utc','sampling_anchor_utc','latitude','longitude','observed_path_distance_km','net_displacement_km','segment_speed_ms','segment_bearing_degrees','turn_degrees','straightness','gap_before','sample_status']];
    t.points.forEach((p,i)=>rows.push(p?[t.code||t.id,new Date(p.t*1000).toISOString(),new Date(p.anchor*1000).toISOString(),p.lat,p.lon,p.distance,p.net,p.speed??'',p.bearing??'',p.turn??'',p.straightness??'',p.hasGap,'observed']:[t.code||t.id,'',new Date(state.data.anchors[i]*1000).toISOString(),'','','','','','','','','','no_report']));
    const blob=new Blob([rows.map(r=>r.map(value=>{const v=String(value);return /[\",\r\n]/.test(v)?'\"'+v.replace(/\"/g,'\"\"')+'\"':v;}).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='drifter-'+t.id+'-'+new Date(state.data.anchors[0]*1000).toISOString().slice(0,10)+'_to_'+new Date(state.data.anchors[28]*1000).toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say('Downloaded sampled observations and movement metrics for '+t.id+'.');
  }
  function inspectAnalysisTrack(id){
    moveTo(28);selectTrack(id,true);
    $('workspace').scrollIntoView({block:'start'});
    $('focus-track').focus({preventScroll:true});
    say('Full-week endpoint selected for WMO '+id+'.');
  }
  function buildAnalysis(){
    const a=state.analysis,c=a.collection;
    $('analysis-count').textContent=a.completeTracks;
    $('analysis-partial').textContent=a.excludedPartialTracks;
    $('median-transport').textContent=Math.round(a.medianStraightness*100)+'%';
    $('collection-requests').textContent=c.successfulResponses+' successful requests out of '+c.attempts;
    $('collection-updates').textContent=c.batchesWithNewFixes+' of '+c.postBootstrapSuccesses;
    $('collection-median').textContent=c.firstSeenDelay.median.toFixed(1)+' hours';
    $('collection-p90').textContent=c.firstSeenDelay.p90.toFixed(1)+' hours';
    const body=$('comparison-rows');
    a.rows.forEach(r=>{
      const row=document.createElement('tr');
      [r.wmo,formatNumber(r.sampled_distance_km),formatNumber(r.net_displacement_km),r.straightness.toFixed(2)].forEach(value=>{const cell=document.createElement('td');cell.textContent=value;row.append(cell);});
      const cell=document.createElement('td'),button=document.createElement('button');button.className='text-button';button.textContent='Inspect';button.setAttribute('aria-label','Inspect full-week track '+r.wmo);button.addEventListener('click',()=>inspectAnalysisTrack(r.wmo));cell.append(button);row.append(cell);body.append(row);
    });
    document.querySelectorAll('[data-analysis-id]').forEach(button=>button.addEventListener('click',()=>inspectAnalysisTrack(button.dataset.analysisId)));
  }
  function bindControls(){
    $('play').addEventListener('click',()=>setPlaying(!state.playing));
    $('time-slider').addEventListener('input',e=>moveTo(Number(e.target.value)));
    $('step-back').addEventListener('click',()=>moveTo(state.index-1));$('step-forward').addEventListener('click',()=>moveTo(state.index+1));
    $('speed').addEventListener('change',()=>{if(state.playing){clearTimeout(state.timer);scheduleFrame();}});
    $('show-whole').addEventListener('change',drawTracks);
    $('overview').addEventListener('click',fitAll);$('overview-list').addEventListener('click',fitAll);
    $('focus-track').addEventListener('click',fitSelected);$('reset-view').addEventListener('click',fitSelected);
    $('download-track').addEventListener('click',downloadTrack);
    document.querySelectorAll('.story-tab').forEach(button=>button.addEventListener('click',()=>selectTrack(button.dataset.id,true)));
    $('track-search').addEventListener('input',()=>{buildList();document.querySelectorAll('.track-row').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===state.selected)));});
    const dialog=$('methods-dialog');
    ['methods-open','methods-footer'].forEach(id=>$(id).addEventListener('click',()=>{setPlaying(false);dialog.showModal();}));
    $('methods-close').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)setPlaying(false);});
    const instrument=$('instrument-dialog');$('instrument-open').addEventListener('click',()=>{setPlaying(false);instrument.showModal();});$('instrument-close').addEventListener('click',()=>instrument.close());
  }
  function fullTimestamp(value){
    if(!value||!Number.isFinite(Date.parse(value)))return 'Unavailable';
    const t=Date.parse(value)/1000;return shortDate(t)+' '+time(t)+' '+zoneLabel(t);
  }
  function updateFeedHealth(){
    if(!state.recent)return;
    const h=state.health,now=Date.now();
    const pollAge=h?.lastSuccessAt?(now-Date.parse(h.lastSuccessAt))/3600000:Infinity;
    const observationAge=(now-Date.parse(state.data.sourceLatestObservation))/3600000;
    const bad=!h||(h.sourceProvider&&state.data.sourceProvider&&h.sourceProvider!==state.data.sourceProvider)||h.state!=='current'||h.lastAttemptStatus!=='success'||!Number.isFinite(pollAge)||pollAge<0||pollAge>3||!Number.isFinite(observationAge)||observationAge<0||observationAge>12;
    $('feed-health').classList.toggle('warning',bad);
    $('feed-summary').textContent=bad?'Updates delayed or unverified · last valid snapshot shown':h.installation==='preview'?'Development snapshot · not linked to the Pi collector':'Hourly collection · published snapshot';
    $('feed-age').textContent=Number.isFinite(observationAge)&&observationAge>=0?'Newest observation: '+ageLabel(Date.parse(state.data.sourceLatestObservation)/1000)+' old':'Observation age is unverified';
    $('feed-collected').textContent=fullTimestamp(h?.lastSuccessAt);
    $('feed-observed').textContent=fullTimestamp(state.data.sourceLatestObservation);
    $('feed-exported').textContent=fullTimestamp(state.data.exportGeneratedAt);
    const p=point();$('report-age').textContent=p?ageLabel(p.t)+' since report':'—';
  }
  function configureRecentView(){
    document.body.dataset.view='recent';$('feed-health').hidden=false;$('analysis').hidden=true;
    $('case-view').removeAttribute('aria-current');$('recent-view').setAttribute('aria-current','page');
    $('header-state').textContent='Published observations';
    document.querySelector('.intro h1').textContent='Recent ocean surface movement';
    document.querySelector('.intro-copy').textContent='Explore the latest collected seven-day window. These are recorded buoy positions, with gaps left empty; they do not estimate where an instrument is now.';
    document.querySelector('.intro-analysis').href='./#analysis';document.querySelector('.intro-analysis').textContent='Read the October case study';
    $('view-note').textContent='Rolling seven-day replay · US Eastern time';
    $('report-age-label').textContent='Observation age now';
    $('mode-explanation').textContent='This is a published snapshot of recent collected observations. Collection and website publication are separate scheduled jobs. A failed update keeps the previous validated snapshot. Timestamps and age indicators show how old that snapshot has become; positions are not extrapolated to now.';
    $('screening-method').textContent='Tracks with apparent speeds above 3 m/s in the rolling source inventory are conservatively excluded. Conflicting same-code/timestamp positions are quarantined. Internal source-ID changes are kept as separate tracks rather than stitched. The export needs at least two qualifying samples per track; generic buoy classifications are excluded. These are heuristic screens, not scientific quality control. Gaps remain empty and travelled distance after a gap is a lower bound.';
    const sourceLink=document.querySelector('#methods-dialog a[href*="OSMC_RealTime.html"]');
    if(sourceLink&&state.data.sourceUrl){sourceLink.href=state.data.sourceUrl;sourceLink.textContent=(state.data.sourceLabel||'NOAA OSMC')+' real-time dataset';}
    if(state.data.identityBasis==='wmo-code-only'){
      $('mode-explanation').textContent+=' Source: NOAA OSMC / OSMC_30day. This source does not supply internal platform IDs. Tracks are grouped by WMO code within this source; reuse of a code or an instrument replacement cannot be independently verified. AOML and upstream records are stored separately and are not stitched into one track.';
      $('screening-method').textContent='Tracks with apparent speeds above 3 m/s in the rolling source inventory are conservatively excluded; conflicting same-code/timestamp positions are quarantined. Generic classifications are excluded, and at least two qualifying samples are needed. Internal platform IDs are unavailable in this source, so the map cannot detect instrument replacements through an ID change. These are heuristic screens, not scientific quality control. Gaps remain empty; travel after a gap is a lower bound.';
      document.querySelector('.intro-copy').textContent='Explore the latest collected seven-day window from NOAA OSMC. Tracks use WMO codes; internal instrument IDs are unavailable. Recorded positions are not estimates of where a buoy is now.';
    }
    const examples=state.data.featuredTracks||[];
    document.querySelectorAll('.story-tab').forEach((button,i)=>{const example=examples[i];button.disabled=!example;if(example){button.dataset.id=example.id;button.querySelector('span').textContent=example.label;}});
    document.querySelector('.examples .section-label span:last-child').textContent=examples.length+' examples';
    state.selected=examples[0]?.id||state.data.tracks[0].id;
  }
  async function init(){
    $('workspace').setAttribute('aria-busy','true');
    if(state.recent){
      $('analysis').hidden=true;$('header-state').textContent='Loading recent snapshot';
      document.querySelector('.intro h1').textContent='Recent ocean surface movement';
      document.querySelector('.intro-copy').textContent='Loading the latest published observation window…';
      $('view-note').textContent='Recorded positions · US Eastern time';
      $('window-label').textContent='Loading recent window…';$('selected-title').textContent='Loading a buoy…';
    }
    try{
      const responses=await Promise.all([fetch(state.recent?'./data/recent.json':'./data/tracks.json',{cache:'no-store'}),fetch('./data/land.geojson'),fetch('./data/analysis.json')]);
      if(responses.some(r=>!r.ok))throw Error('A saved map file could not be loaded');
      [state.data,landData,state.analysis]=await Promise.all(responses.map(r=>r.json()));
      if(!window.L)throw Error('Map library could not be loaded');
      if(state.recent){
        try{const healthResponse=await fetch('./data/recent-status.json',{cache:'no-store'});if(healthResponse.ok)state.health=await healthResponse.json();}catch(_){state.health=null;}
        configureRecentView();
      }
      document.body.dataset.theme=state.theme;buildAnalysis();buildList();bindControls();buildMap();applyMapTheme();
      $('track-count-label').textContent='REGIONAL BUOYS · '+state.data.tracks.length;
      const c=state.data.coverage;$('coverage-note').textContent=c.displayed+' of '+c.reportedCodes+' reporting codes shown. '+c.genericCodes+' generic labels and '+c.excludedSpeedCodes.length+' flagged platforms excluded.'+(state.recent?' '+c.noAnchorCodes.length+' additional codes lack two qualifying samples.':'')+' Missing samples are not filled.';
      $('workspace').setAttribute('aria-busy','false');
      if(state.recent){updateFeedHealth();setInterval(updateFeedHealth,60000);}
      say('Loaded '+state.data.tracks.length+(state.recent?' recent':' archived')+' buoy tracks. Regional overview shown.');
    }catch(error){
      $('workspace').setAttribute('aria-busy','false');console.error(error);$('map-status').textContent='Map unavailable';
      const banner=document.createElement('div');banner.className='error-banner';banner.setAttribute('role','alert');banner.textContent='The saved observations could not be loaded. Refresh this page, or serve the downloaded folder through a local web server. '+error.message;document.body.append(banner);
    }
  }
  init();
})();
