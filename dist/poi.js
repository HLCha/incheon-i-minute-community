function classifiedRecord(record,population=record.population){
 const counts={...record.counts};counts['전체']=['저차','중차','고차'].reduce((n,t)=>n+counts[t],0);
 return {...record,counts,per1000:{...record.per1000,'전체':population>0?counts['전체']/population*1000:null}};
}
function renderPoiSectors(){
 const sectors=poiData?.sectors||['교육·보육','교통','문화·여가','보건의료','생활서비스','식음료','필수소비'];
 $('poiSectors').innerHTML=[['',poiView==='access'?'위계별':'전체 분야'],...sectors.map(s=>[s,s])].map(([id,label])=>`<button data-poi-sector="${esc(id)}" class="${poiSector===id?'active':''}" aria-pressed="${poiSector===id}">${esc(label)}</button>`).join('');
}
let poiView='communities',poiTier='전체',poiSector='',poiMeasure='count',poiData=null,poiPoints=null,poiCommunitySelection=null,poiAccessData=null;
const poiTierColors={'저차':'#85b5a7','중차':'#dfb888','고차':'#af9ebf','미분류':'#c4c8cc'};
const poiGapGroups=[
 {label:'도달 가능',color:'#91b5cf',sources:['시설 도달','시설 도달·집계 인구 0'],note:'생활권 안 일부 격자에서 시설 도달 확인. 모든 주민의 도달이나 공급 우세를 뜻하지 않음'},
 {label:'접근 취약',color:'#e5cb7d',sources:['공급 취약'],note:'시설 도달은 확인되지만 동일 위계의 양수 접근성 점수 중 하위 25% 기준 미만'},
 {label:'접근 공백',color:'#d38f98',sources:['도달 공백','거주격자 미도달'],note:'전체 격자 또는 분석 가능한 거주 격자에서 시설 미도달'},
 {label:'확인 필요',color:'#c9ced3',sources:['보행망 미연결','연결 구간 미도달','시설 도달·거주격자 미연결'],note:'격자–보행망 연결이 부족해 생활권 전체나 거주지 도달 여부를 확인하기 어려움'}
];
const poiGapGroup=value=>poiGapGroups.find(g=>g.sources.includes(value));
const poiGapLabel=value=>poiGapGroup(value)?.label||value;
const poiGapReason=value=>({'도달 공백':'전체 격자 미도달','공급 취약':'접근성 하위 25% 기준 미만','거주격자 미도달':'거주지에서 미도달','시설 도달':'일부 격자에서 도달','시설 도달·집계 인구 0':'도달 확인 · 집계 인구 0명','시설 도달·거주격자 미연결':'거주지 보행망 미연결','연결 구간 미도달':'일부 연결 · 연결 구간 미도달','보행망 미연결':'격자–보행망 연결 없음'})[value]||value;
const poiGapNotes={'도달 공백':'모든 격자 중심이 보행망에 연결되었으나 어느 중심에서도 보행로 1,125m 안에 시설이 없음','공급 취약':'동일 위계 양수 G2SFCA 점수의 하위 25% 기준 미만','거주격자 미도달':'생활권 일부에서는 시설에 도달하지만, 분석 가능한 거주 격자에서는 보행로 1,125m 이내 시설에 도달하지 못한 상태','시설 도달':'생활권 안 하나 이상의 격자 중심에서 보행로 1,125m 안에 시설 도달','시설 도달·집계 인구 0':'시설 도달은 확인되었으나 자료상 추정 거주인구는 0명. 실제 거주자가 없다고 단정하는 표시는 아님','시설 도달·거주격자 미연결':'시설 도달은 확인되었으나 거주 격자는 보행망에 미연결','연결 구간 미도달':'일부 격자 중심만 연결되었고 연결 구간에서 시설 도달이 확인되지 않음','보행망 미연결':'보행망에 연결된 격자 중심이 없어 도달 여부 판정 불가'};
const poiCountColors=['#e1e3e4','#d5e7df','#acd2c1','#84b7a6','#62998e','#467d79'];
function poiBand(v){return v===null||v===undefined?-1:v===0?0:v<=5?1:v<=20?2:v<=100?3:v<=500?4:5}
const accessGroups=[{label:'도달 가능',color:'#91b5cf',sources:['도달']},{label:'미도달',color:'#d38f98',sources:['미도달']},{label:'확인 필요',color:'#c9ced3',sources:['연결 격자에서 미도달·일부 미확인','보행망 미연결']}];
function accessResult(c){return c.access[poiSector?'sector':'tier'][poiSector||poiTier]}
function accessGroup(c){return accessGroups.find(g=>g.sources.includes(accessResult(c).reach))}
function poiColor(c){if(poiView==='access')return accessGroup(c).color;return poiView==='points'?poiTierColors[c.tier]:poiView==='gap'?poiGapGroup(c.gaps[poiTier])?.color||'#ddd':poiCountColors[poiBand(poiMeasure==='count'?c.counts[poiTier]:c.per1000[poiTier])]||'#c8cbd0'}
function poiValue(c){if(poiView==='access')return accessGroup(c).label;return poiView==='points'?c.tier:poiView==='gap'?poiGapLabel(c.gaps[poiTier]):numberText(poiMeasure==='count'?c.counts[poiTier]:c.per1000[poiTier],poiMeasure==='count'?0:1)}
function poiStyle(id){
 const c=byId.get(id),dim=selected!==null&&selected!==id,sel=selected===id;
 return {fillColor:c?.color||'#ddd',fillOpacity:sel?.95:dim?.28:hover===id?.92:+$('opacity').value/100,color:poiView==='points'?'#fff':sel?'#fff':'#f9faf9',weight:sel?1.8:poiView==='points'?.6:.65,opacity:dim?.45:.95,radius:sel?7:4};
}
function poiFocus(){
 repaintAll();if(selected===null||!displayGeometry)return;
 const features=displayGeometry.features.filter(f=>f.properties.id===selected);
 focusLayer=L.geoJSON({type:'FeatureCollection',features},{pane:'focus',renderer:focusRenderer,interactive:false,pointToLayer:(f,ll)=>L.circleMarker(ll,{pane:'focus',renderer:focusRenderer}),style:()=>({...poiStyle(selected),fillOpacity:.98,weight:1.8})}).addTo(map);
}
function configurePoi(){
 $('poiSection').hidden=analysisMode!=='poi';
 if(analysisMode!=='poi')return;
 $('listHeading').textContent=poiView==='points'?'시설':'생활권';
 $('search').placeholder=poiView==='points'?'시설 이름 또는 생활권 번호':'동 이름 또는 생활권 번호';
 $('poiSectorRow').hidden=poiView==='gap';renderPoiSectors();$('poiTiers').hidden=poiView==='access'&&!!poiSector;$('poiMeasure').hidden=poiView!=='communities';
 $('poiTierAll').hidden=['gap','access'].includes(poiView);
 selectButton('#poiViews',poiView,'poiView');selectButton('#poiTiers',poiTier,'poiTier');selectButton('#poiMeasure',poiMeasure,'poiMeasure');
}
async function loadPoi(){
 const rev=++revision,view=poiView,tier=poiTier,sector=poiSector;
 const previous=selected;detailRev++;selected=null;hover=null;$('detail').hidden=true;
 if(focusLayer){map.removeLayer(focusLayer);focusLayer=null}
 $('loading').style.display='flex';configurePoi();
 try{
  const [data,profiles,geometry]=await Promise.all([analysisResource('poi_summary'),analysisResource('profiles'),analysisResource(view==='points'?'poi_points':view==='access'?'accessibility_15min_geometry':'communities')]);
  if(rev!==revision||analysisMode!=='poi')return;
  poiData=data;if(view==='access'){poiAccessData=await analysisResource('accessibility_15min');if(rev!==revision||analysisMode!=='poi')return;}
  renderPoiSectors();
  if(view==='points'){
   poiPoints=geometry;
   displayGeometry={type:'FeatureCollection',features:geometry.features.filter(f=>['저차','중차','고차'].includes(f.properties.tier)&&(tier==='전체'||f.properties.tier===tier)&&(!sector||f.properties.sector===sector))};
   current={communities:displayGeometry.features.map(f=>({...f.properties,coordinates:f.geometry.coordinates}))};
  }else{
   displayGeometry=geometry;
   current={communities:profiles.communities.map(c=>({...c,name:!c.name||['None','nan','null'].includes(c.name)?'생활권 '+c.id:c.name,...classifiedRecord(data.communities[c.id]),...(view==='access'?{access:poiAccessData.communities[c.id]}:{}),...(view==='communities'&&sector?classifiedRecord(data.communities[c.id].sectors[sector],data.communities[c.id].population):{})}))};
  }
  current.communities.forEach(c=>c.color=poiColor(c));byId=new Map(current.communities.map(c=>[c.id,c]));allowed=new Set(byId.keys());paths=new Map();
  if(layer)map.removeLayer(layer);
  layer=L.geoJSON(displayGeometry,{bubblingMouseEvents:false,pointToLayer:(f,ll)=>L.circleMarker(ll,{radius:4}),style:f=>poiStyle(f.properties.id),onEachFeature:(f,p)=>{
   const id=f.properties.id;paths.set(id,[p]);p.on({mouseover:e=>{const old=hover;hover=id;repaint(old);repaint(id);const c=byId.get(id);p.bindTooltip(`<b>${poiView==='points'?esc(c.name):'생활권 '+esc(c.id)}</b><small>${esc(poiView==='points'?c.sector+' · '+c.tier:poiValue(c)+(poiView==='communities'?(poiMeasure==='count'?'개':'개/천 명'):''))}</small>`,{sticky:true}).openTooltip(e.latlng)},mouseout:()=>{hover=null;repaint(id);p.closeTooltip()},click:()=>selected===id?clearSelection():inspectPoi(id,false)});
  }}).addTo(map);
  renderPoiList();renderPoiLegend();updatePoiInfo();$('loading').style.display='none';
  if(previous&&byId.has(previous))inspectPoi(previous,false);
  else if(view!=='points'&&poiCommunitySelection&&byId.has(poiCommunitySelection))inspectPoi(poiCommunitySelection,false);
 }catch(e){if(rev===revision)$('loading').textContent=e.message}
}
function renderPoiList(){
 if(!poiData||!current)return;const q=$('search').value.trim().toLowerCase();
 const rows=current.communities.filter(c=>!q||c.name.toLowerCase().includes(q)||englishUI(c.name).toLowerCase().includes(q)||(poiView==='points'?c.comm||'':c.id).includes(q));
 if(poiView==='communities')rows.sort((a,b)=>(+(poiMeasure==='count'?b.counts[poiTier]:b.per1000[poiTier])||0)-(+(poiMeasure==='count'?a.counts[poiTier]:a.per1000[poiTier])||0));
 if(poiView==='gap')rows.sort((a,b)=>poiGapGroups.indexOf(poiGapGroup(a.gaps[poiTier]))-poiGapGroups.indexOf(poiGapGroup(b.gaps[poiTier]))||b.population-a.population);
 $('count').textContent=numberText(rows.length)+(poiView==='points'?'개 시설':'개 생활권');
 $('listValueHeading').textContent=poiView==='points'?'위계':['gap','access'].includes(poiView)?'도달 여부':poiMeasure==='count'?'개':'개/천 명';
 $('list').innerHTML=rows.slice(0,150).map(c=>`<button class="community ${selected===c.id?'selected':''}" data-id="${esc(c.id)}"><i class="dot" style="background:${c.color}"></i><span class="name">${poiView==='points'?esc(c.name):'생활권 '+esc(c.id)}</span><small title="${esc(poiValue(c))}">${esc(poiValue(c))}</small></button>`).join('')||'<p class="note">검색 결과 없음</p>';
}
function renderPoiLegend(){
 let rows;
 if(poiView==='points')rows=Object.entries(poiTierColors).filter(([label])=>label!=='미분류'&&(poiTier==='전체'||label===poiTier)).map(([label,color])=>({label,color}));
 else if(poiView==='gap')rows=poiGapGroups;
 else if(poiView==='access')rows=accessGroups;
 else rows=['0','1–5','6–20','21–100','101–500','500 초과'].map((label,i)=>({label:poiMeasure==='count'?(i===5?'500개 초과':label+'개'):['0','0 초과–5','5 초과–20','20 초과–100','100 초과–500','500 초과'][i]+'개/천 명',color:poiCountColors[i]}));
 const counts=rows.map(()=>0);
 current.communities.forEach(c=>{const i=poiView==='points'?rows.findIndex(r=>r.label===c.tier):poiView==='access'?rows.findIndex(r=>r.label===accessGroup(c).label):poiView==='gap'?rows.findIndex(r=>r.label===poiGapLabel(c.gaps[poiTier])):poiBand(poiMeasure==='count'?c.counts[poiTier]:c.per1000[poiTier]);if(i>=0)counts[i]++});
 $('analysisLegend').innerHTML=rows.map((r,i)=>`<div class="legend-row" title="${esc(poiView==='gap'?r.note||'':poiView==='access'?r.sources[0]:r.label)}"><i style="background:${r.color}"></i><span>${esc(poiView==='gap'?poiGapLabel(r.label):r.label)}</span><small>${numberText(counts[i])}</small></div>`).join('');
 if(poiView==='gap') $('analysisLegend').insertAdjacentHTML('afterbegin', '<div class="section-label">도보 약 15분 · 보행로 1,125m</div>');
 if(poiView==='access')$('analysisLegend').insertAdjacentHTML('afterbegin','<div class="section-label">도보 15분</div>');
 if(poiView==='communities'){
  const fullLegend=$('analysisLegend').innerHTML;
  $('analysisLegend').innerHTML=`<div class="legend-ramp">${rows.map(r=>`<i style="background:${r.color}" title="${esc(r.label)}"></i>`).join('')}</div><div class="legend-ends"><span>${esc(rows[0].label)}</span><span>${esc(rows.at(-1).label)}</span></div><details class="legend-details"><summary>범례</summary>${fullLegend}</details>`;
  const missing=current.communities.filter(c=>c.per1000[poiTier]===null).length;
  if(poiMeasure==='per1000'&&missing)$('analysisLegend').insertAdjacentHTML('beforeend',`<div class="legend-row"><i style="background:#c8cbd0"></i><span>계산값 없음</span><small>${numberText(missing)}</small></div>`);
 }
}
function updatePoiInfo(){
 $('dataComparison').hidden=false;$('dataComparison').innerHTML='<p class="note">시설 분석은 원본 생활권 경계와 인구 기준입니다.</p>'+(['points','communities'].includes(poiView)?'<p class="note">분류된 시설만 표시</p>':'');
 if(!poiData||!current)return;
 if(poiView==='access'){document.querySelectorAll('.data-totals dt').forEach((el,i)=>el.textContent=['생활권 수','도달 가능','확인 필요'][i]);$('totalC').textContent=numberText(current.communities.length);$('totalG').textContent=numberText(current.communities.filter(c=>accessGroup(c).label==='도달 가능').length);$('totalA').textContent=numberText(current.communities.filter(c=>accessGroup(c).label==='확인 필요').length);return;}
 const point=poiView==='points',labels=point?['표시 시설 수','생활권 연결 시설','생활권 미연결 시설']:poiView==='gap'?['생활권 수','접근 공백','확인 필요']:['생활권 수','표시 POI 수','추정 거주인구'];
 document.querySelectorAll('.data-totals dt').forEach((el,i)=>el.textContent=labels[i]);
 $('totalC').textContent=numberText(current.communities.length);
 $('totalG').textContent=numberText(point?current.communities.filter(c=>c.comm).length:poiView==='gap'?current.communities.filter(c=>poiGapLabel(c.gaps[poiTier])==='접근 공백').length:current.communities.reduce((n,c)=>n+c.counts[poiTier],0));
 $('totalA').textContent=numberText(point?current.communities.filter(c=>!c.comm).length:poiView==='gap'?current.communities.filter(c=>poiGapLabel(c.gaps[poiTier])==='확인 필요').length:current.communities.reduce((n,c)=>n+c.population,0));
}
function inspectPoi(id,zoom=false){
 const c=byId.get(id);if(!c)return;selected=id;analysisSelected=null;hover=null;detailRev++;
 if(poiView!=='points')poiCommunitySelection=id;
 updateFocus();renderPoiList();$('detail').hidden=false;
 if(zoom){map.stop();if(poiView==='points')map.setView([c.coordinates[1],c.coordinates[0]],14,{animate:false});else map.fitBounds([[c.bounds[1],c.bounds[0]],[c.bounds[3],c.bounds[2]]],{paddingTopLeft:[innerWidth>850?330:30,130],paddingBottomRight:[innerWidth>850?340:30,innerWidth>850?110:370],maxZoom:12,animate:false})}
 let content;
 if(poiView==='points')content=`<div class="poi-status" style="--poi-color:${c.color}">${esc(c.tier)}</div><div class="poi-facts"><div><span>분야</span><b>${esc(c.sector)}</b></div><div><span>시설 종류</span><b>${esc(c.subtype||'—')}</b></div><div><span>위계 판정</span><b>${esc(c.status||'—')}</b></div><div><span>생활권</span><b>${esc(c.comm||'미연결')}</b></div></div>`;
 else if(poiView==='access'){
  const result=accessResult(c),group=accessGroup(c),values=c.access[poiSector?'sector':'tier'];
  content=`<div class="poi-status" style="--poi-color:${group.color}">${esc(group.label)}</div><div class="analysis-metrics">${smallMetric(result.score===null?'미산출':numberText(result.score,6),'G2SFCA')}${smallMetric(numberText(c.population),'추정 거주인구 · 명')}</div><div class="section-label">${poiSector?'분야별':'위계별'} 도달 여부</div><div class="poi-facts">${(poiSector?poiData.sectors:poiData.tiers).map(k=>[k,values[k]]).map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(accessGroups.find(g=>g.sources.includes(v.reach)).label)}</b></div>`).join('')}</div><div class="section-label">분석 범위</div><div class="poi-facts"><div><span>보행거리</span><b>1,125m · 도보 15분</b></div><div><span>도달 검토</span><b>${esc(c.access.coverage)}</b></div><div><span>점수 산출</span><b>${esc(c.access.calculation)}</b></div></div>`;
 }else{
  content=`${poiView==='gap'?`<div class="poi-status" title="${esc(poiGapNotes[c.gaps[poiTier]]||'')}" style="--poi-color:${c.color}">${esc(poiGapLabel(c.gaps[poiTier]))}</div>`:''}<div class="analysis-metrics">${smallMetric(numberText(c.population),'추정 거주인구 · 명')}${smallMetric(numberText(c.counts[poiTier]),(poiTier==='전체'?'전체':poiTier)+' 내부 POI · 개')}${smallMetric(numberText(c.per1000[poiTier],1),'인구 천 명당 내부 POI')}${smallMetric(numberText(c.area,2),'면적 · ㎢')}</div><div class="section-label">${poiView==='gap'?'위계별 공백 유형':'위계별 POI'}</div><div class="poi-facts">${(poiView==='gap'?poiData.tiers:poiData.tiers).map(t=>`<div class="${t===poiTier?'current-tier':''}"><span>${esc(t)}</span><b>${esc(poiView==='gap'?poiGapLabel(c.gaps[t]):numberText(c.counts[t])+'개')}</b></div>`).join('')}</div>`;
 }
 if(poiView==='gap')content+=`<div class="section-label">도보 약 15분 · 보행로 1,125m</div><div class="poi-facts"><div title="${esc(poiGapNotes[c.gaps[poiTier]]||'')}"><span>${esc(poiTier)}</span><b>${esc(poiGapReason(c.gaps[poiTier]))}</b></div></div>`;
 if(poiView==='communities'){
  const source=poiData.communities[c.id];
  content=`${poiSector?`<div class="poi-status" style="--poi-color:${c.color}">${esc(poiSector)}</div>`:''}${content}<div class="section-label">분야별 POI</div><div class="poi-facts">${poiData.sectors.map(sec=>`<div class="${sec===poiSector?'current-tier':''}"><span>${esc(sec)}</span><b>${numberText(poiMeasure==='count'?classifiedRecord(source.sectors[sec],source.population).counts[poiTier]:classifiedRecord(source.sectors[sec],source.population).per1000[poiTier],poiMeasure==='count'?0:1)}${poiMeasure==='count'?'개':'개/천 명'}</b></div>`).join('')}</div>`;
 }
 $('detail').innerHTML=`<button class="close" id="closeDetail" aria-label="닫기">×</button><div class="tag"><i class="dot" style="display:inline-block;background:${c.color};margin-right:8px"></i>${poiView==='points'?'시설':''}</div><h2>${poiView==='points'?esc(c.name):'생활권 '+esc(c.id)}</h2>${content}`;
 $('closeDetail').onclick=clearSelection;
}
$('poiViews').onclick=e=>{const b=e.target.closest('[data-poi-view]');if(!b||b.dataset.poiView===poiView)return;const before=poiView;poiView=b.dataset.poiView;if(before==='points'||poiView==='points')selected=null;if(['gap','access'].includes(poiView)&&['전체','미분류'].includes(poiTier))poiTier='저차';else if(poiView==='communities'&&poiTier==='미분류')poiTier='전체';$('search').value='';loadPoi()};
$('poiTiers').onclick=e=>{const b=e.target.closest('[data-poi-tier]');if(!b||b.dataset.poiTier===poiTier)return;poiTier=b.dataset.poiTier;loadPoi()};
$('poiMeasure').onclick=e=>{const b=e.target.closest('[data-poi-measure]');if(!b||b.dataset.poiMeasure===poiMeasure)return;poiMeasure=b.dataset.poiMeasure;loadPoi()};
$('poiSectors').onclick=e=>{const b=e.target.closest('[data-poi-sector]');if(!b||b.dataset.poiSector===poiSector)return;poiSector=b.dataset.poiSector;loadPoi()};
