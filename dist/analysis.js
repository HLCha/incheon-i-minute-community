const analysisResources=new Map();let analysisData=null,analysisSelected=null;
function analysisResource(name){
 if(!analysisResources.has(name))analysisResources.set(name,fetch('data/analysis/'+name+'.json?v=14').then(r=>{if(!r.ok)throw Error('분석 자료를 불러오지 못했습니다.');return r.json()}).catch(e=>{analysisResources.delete(name);throw e}));
 return analysisResources.get(name);
}
const numberText=(n,digits=0)=>n===null||n===undefined||!Number.isFinite(+n)?'—':(+n).toLocaleString('ko-KR',{maximumFractionDigits:digits});
function analysisClass(c){
 const key=analysisMode==='core'?'core':metric,rows=analysisData.legends[key];
 if(key==='core')return c.is_core===1?0:1;
 if(key==='population')return rows.findIndex(r=>r.value===c.pop_band);
 if(key==='area')return rows.findIndex(r=>r.value===c.area_band);
 if(key==='admin')return rows.findIndex(r=>(r.value||r.label)===c.admin_type);
 if(c.density===null)return -1;
 return c.density===0?0:c.density<100?1:c.density<1000?2:c.density<5000?3:c.density<10000?4:c.density<20000?5:6;
}
function analysisHexColor(status){return analysisData?.legends.core_hex[status]?.color||'#dce1e4'}
function analysisColor(c){const rows=analysisData.legends[analysisMode==='core'?'core':metric];return rows[analysisClass(c)]?.color||'#dce1e4'}
function analysisStyle(id,status){
 const c=byId.get(id),visible=allowed.has(id),sel=id===selected,hov=id===hover,dim=selected!==null&&!sel;
 const isHex=analysisMode==='core'&&coreView==='hex';
 const color=isHex?analysisHexColor(status):c?.color||'#dce1e4';
 let opacity=+$('opacity').value/100;
 if(analysisMode==='core'&&!isHex&&!c?.is_core)opacity=.26;
 if(isHex&&status===2)opacity=.22;
 if(dim)opacity*=.48;
 if(hov&&!dim)opacity=Math.min(.95,opacity+.14);
 if(sel)opacity=.92;
 return {fillColor:color,fillOpacity:visible?opacity:0,color:'#fff',weight:visible?(sel?1.4:isHex?.16:.65):0,opacity:visible?(dim?.5:.9):0};
}
function analysisValue(c){
 if(analysisMode==='core')return coreView==='hex'?Math.round(c.core_share*100)+'%':c.is_core?'핵심':'그 외';
 if(metric==='population')return numberText(c.population);
 if(metric==='area')return numberText(c.area,2);
 if(metric==='density')return numberText(c.density);
 return numberText(c.admin_coverage*100,2)+'%';
}
function analysisSort(a,b){
 if(analysisMode==='core')return b.is_core-a.is_core||b.core_share-a.core_share||b.area-a.area;
 return (b[metric==='admin'?'admin_coverage':metric]??-1)-(a[metric==='admin'?'admin_coverage':metric]??-1)||b.area-a.area;
}
function renderAnalysisList(){
 if(!current)return;
 const q=$('search').value.trim().toLowerCase();
 const rows=current.communities.filter(c=>!q||String(c.id).includes(q)||c.name.toLowerCase().includes(q)).sort(analysisSort);
 $('count').textContent=numberText(rows.length)+'개 생활권';
 $('listValueHeading').textContent=analysisMode==='core'?(coreView==='hex'?'핵심 비율':'판정'):({population:'명',area:'㎢',density:'명/㎢',admin:'행정동 포함률'})[metric];
 $('list').innerHTML=rows.slice(0,150).map(c=>`<button class="community ${selected===c.id?'selected':''}" data-id="${esc(c.id)}"><i class="dot" style="background:${c.color}"></i><span class="name">${esc(c.name)} <small>· ${esc(c.id)}</small></span><small>${esc(analysisValue(c))}</small></button>`).join('')||'<p class="note">검색 결과 없음</p>';
}
function renderAnalysisLegend(){
 if(!analysisData)return;
 const key=analysisMode==='core'?(coreView==='hex'?'core_hex':'core'):metric;
 const rows=analysisData.legends[key];
 const counts=rows.map(()=>0);
 if(key==='core_hex'){
  displayGeometry.features.forEach(f=>counts[f.properties.s]++);
 }else current.communities.forEach(c=>{const i=analysisClass(c);if(i>=0)counts[i]++});
 const detailed=rows.length<=3;
 $('analysisLegend').innerHTML=detailed?rows.map((r,i)=>`<div class="legend-row"><i style="background:${r.color}"></i><span>${esc(r.label)}</span><small>${numberText(counts[i])}</small></div>`).join(''):
 `<div class="legend-ramp">${rows.map((r,i)=>`<i style="background:${r.color}" title="${esc(r.label)} · ${numberText(counts[i])}개 생활권"></i>`).join('')}</div><div class="legend-ends"><span>${esc(rows[0].label)}</span><span>${esc(rows.at(-1).label)}</span></div><details class="legend-details"><summary>범례</summary>${rows.map((r,i)=>`<div class="legend-row"><i style="background:${r.color}"></i><span>${esc(r.label)}</span><small>${numberText(counts[i])}</small></div>`).join('')}</details>`;
}
function updateAnalysisInfo(){
 if(!analysisData)return;
 const labels=document.querySelectorAll('.data-totals dt');
 if(analysisMode==='core'){
  ['핵심생활권 수','핵심 격자 수','핵심생활권 면적'].forEach((s,i)=>labels[i].textContent=s);
  $('totalC').textContent=numberText(analysisData.totals.core);
  $('totalG').textContent=numberText(analysisData.totals.core_grids);
  $('totalA').textContent=numberText(current.communities.filter(c=>c.is_core).reduce((n,c)=>n+c.area,0),1)+' ㎢';
 }else{
  ['생활권 수','거주인구','표시 면적'].forEach((s,i)=>labels[i].textContent=s);
  $('totalC').textContent=numberText(analysisData.totals.communities);
  $('totalG').textContent=numberText(analysisData.totals.population)+'명';
  $('totalA').textContent=numberText(analysisData.totals.area,1)+' ㎢';
 }
}
function updateAnalysisFilter(){allowed=new Set(current.communities.map(c=>c.id));updateFocus();renderAnalysisList();renderAnalysisLegend();updateAnalysisInfo()}
async function loadAnalysis(){
 const rev=++revision,mode=analysisMode,requestedCoreView=coreView;
 const previousSelected=selected!==null?String(selected):analysisSelected;
 detailRev++;$('detail').hidden=true;selected=null;hover=null;
 if(focusLayer){map.removeLayer(focusLayer);focusLayer=null}
 $('loading').style.display='flex';
 try{
  const [data,geometry]=await Promise.all([analysisResource('profiles'),analysisResource(mode==='core'&&requestedCoreView==='hex'?'core_hex':'communities')]);
  if(rev!==revision||analysisMode!==mode)return;
  analysisData=data;displayGeometry=geometry;
  current={communities:data.communities.map(c=>({...c,color:analysisColor(c)}))};
  byId=new Map(current.communities.map(c=>[c.id,c]));allowed=new Set(byId.keys());paths=new Map();
  if(layer)map.removeLayer(layer);
  layer=L.geoJSON(geometry,{bubblingMouseEvents:false,style:f=>style(f.properties.id,f.properties.s),onEachFeature:(f,p)=>{
   const id=f.properties.id;if(!paths.has(id))paths.set(id,[]);paths.get(id).push(p);
   p.on({mouseover:e=>{
    const old=hover;hover=id;repaint(old);repaint(id);const c=byId.get(id);
    const metricText=mode==='core'?(requestedCoreView==='hex'?data.legends.core_hex[f.properties.s].label:c.is_core?'핵심생활권':'그 외 생활권'):analysisValue(c)+' '+({population:'명',area:'㎢',density:'명/㎢',admin:''})[metric];
    p.bindTooltip(`<b>${esc(c.name)} · ${esc(id)}</b><small>${esc(metricText)}</small>`,{sticky:true}).openTooltip(e.latlng);
   },mouseout:()=>{const old=hover;hover=null;repaint(old);p.closeTooltip()},click:()=>selected===id?clearSelection():inspectAnalysis(id,false)});
  }}).addTo(map);
  updateAnalysisFilter();$('loading').style.display='none';
  if(previousSelected&&byId.has(previousSelected))inspectAnalysis(previousSelected,false);
 }catch(e){if(rev===revision)$('loading').textContent=e.message}
}
function smallMetric(value,label){return `<div><b>${value}</b><small>${label}</small></div>`}
function ratioRow(label,value,color){return `<div class="barrow"><div class="labels"><span>${esc(label)}</span><span>${numberText(value*100,1)}%</span></div><div class="track"><i style="width:${Math.max(0,Math.min(100,(value||0)*100))}%;background:${color}"></i></div></div>`}
function inspectAnalysis(id,zoom=false){
 const c=byId.get(String(id));if(!c)return;
 selected=c.id;analysisSelected=c.id;hover=null;detailRev++;updateFocus();renderAnalysisList();
 $('detail').hidden=false;
 if(zoom){const b=c.bounds;map.stop();map.fitBounds([[b[1],b[0]],[b[3],b[2]]],{paddingTopLeft:[innerWidth>850?330:30,130],paddingBottomRight:[innerWidth>850?340:30,innerWidth>850?110:370],maxZoom:12,animate:false})}
 let content;
 if(analysisMode==='population'){
  content=`<div class="analysis-metrics">${smallMetric(numberText(c.population),'거주인구 · 명')}${smallMetric(numberText(c.area,2),'면적 · ㎢')}${smallMetric(numberText(c.density),'인구밀도 · 명/㎢')}${smallMetric(numberText(c.n),'원본 격자')}</div><div class="section-label">행정구역</div>${ratioRow('대표 동 · '+c.name,c.admin_share,c.color)}${ratioRow('전체 행정동 포함률',c.admin_coverage,c.color)}`;
 }else{
  content=`<div class="core-status ${c.is_core?'is-core':''}" title="주중 09–18시 공개 통행값 기준">${c.is_core?'핵심생활권':'그 외 생활권'}</div><div class="analysis-metrics">${smallMetric(numberText(c.population),'거주인구 · 명')}${smallMetric(numberText(c.area,2),'면적 · ㎢')}${smallMetric(numberText(c.core_n),'핵심 격자')}${smallMetric(numberText(c.median_distance),'집계 중앙거리 · m')}</div><div class="section-label">핵심 격자 비율</div>${ratioRow(numberText(c.core_n)+' / '+numberText(c.n)+'개',c.core_share,'#729f9b')}<div class="section-label">거리</div><div class="barrow"><div class="labels"><span>집계 평균거리</span><span>${numberText(c.mean_distance)} m</span></div></div>`;
 }
 $('detail').innerHTML=`<button class="close" id="closeDetail" aria-label="닫기">×</button><div class="tag"><i class="dot" style="display:inline-block;background:${c.color};margin-right:8px"></i>생활권 ${esc(c.id)}</div><h2>${esc(c.name)}</h2>${content}`;
 $('closeDetail').onclick=()=>{analysisSelected=null;clearSelection()};
}
function configureAnalysisControls(){
 document.body.dataset.analysis=analysisMode;
 $('scenarioSection').hidden=analysisMode!=='community';$('periodSection').hidden=analysisMode!=='community';
 $('populationSection').hidden=analysisMode!=='population';$('coreSection').hidden=analysisMode!=='core';
 $('analysisLegend').hidden=analysisMode==='community';$('views').hidden=analysisMode!=='community';$('minimumRow').hidden=analysisMode!=='community';
 $('displayHeading').innerHTML='<span class="menu-icon" aria-hidden="true">▦</span>'+(analysisMode==='community'?'지도 표현':'지도 설정');
 $('listHeading').innerHTML='<span class="menu-icon" aria-hidden="true">⌕</span>'+(analysisMode==='community'?'커뮤니티':'생활권');
 $('search').placeholder=analysisMode==='community'?'동 이름 또는 커뮤니티 번호':'동 이름 또는 생활권 번호';
 if(analysisMode==='community'){
  $('listValueHeading').textContent='격자 수';
  document.querySelectorAll('.data-totals dt').forEach((el,i)=>el.textContent=['커뮤니티 수','원본 격자 수','표시 면적'][i]);
 }
 configurePoi();
 document.querySelectorAll('#analysisTabs button').forEach(b=>{const active=b.dataset.analysis===analysisMode;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active))});
}
$('analysisTabs').onclick=e=>{
 const button=e.target.closest('[data-analysis]');if(!button||button.dataset.analysis===analysisMode)return;
 const next=button.dataset.analysis;
 if(['community','poi'].includes(analysisMode)||['community','poi'].includes(next)){analysisSelected=null;selected=null}else analysisSelected=selected===null?analysisSelected:String(selected);
 analysisMode=next;hover=null;selected=analysisSelected;
 $('search').value='';configureAnalysisControls();load();
};
$('analysisTabs').onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 const buttons=[...document.querySelectorAll('#analysisTabs button')],i=buttons.indexOf(e.target);if(i<0)return;e.preventDefault();
 buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowRight'?1:buttons.length-1))%buttons.length].focus();
 document.activeElement.click();
};
$('metrics').onclick=e=>{const b=e.target.closest('[data-metric]');if(!b||b.dataset.metric===metric)return;metric=b.dataset.metric;selectButton('#metrics',metric,'metric');loadAnalysis()};
$('coreViews').onclick=e=>{const b=e.target.closest('[data-core-view]');if(!b||b.dataset.coreView===coreView)return;coreView=b.dataset.coreView;selectButton('#coreViews',coreView,'coreView');loadAnalysis()};

let districtLayer=null,districtLabelLayer=null,districtMarkers=[],districtsEnabled=true,districtNamesEnabled=false;
map.createPane('districts');map.getPane('districts').style.zIndex=450;map.getPane('districts').style.pointerEvents='none';
map.createPane('districtNames');map.getPane('districtNames').style.zIndex=460;map.getPane('districtNames').style.pointerEvents='none';
function updateDistrictDisplay(){
 if(!districtLayer)return;
 if(districtsEnabled){if(!map.hasLayer(districtLayer))districtLayer.addTo(map)}else if(map.hasLayer(districtLayer))map.removeLayer(districtLayer);
 if(districtsEnabled&&districtNamesEnabled&&map.getZoom()>=11){
  const occupied=[],size=map.getSize();districtLabelLayer.clearLayers();
  for(const entry of districtMarkers){
   const p=map.latLngToContainerPoint(entry.marker.getLatLng()),w=entry.width;
   if(p.x<-w||p.x>size.x+w||p.y<-20||p.y>size.y+20)continue;
   const box=[p.x-w/2-3,p.y-12,p.x+w/2+3,p.y+12];
   if(occupied.some(b=>box[0]<b[2]&&box[2]>b[0]&&box[1]<b[3]&&box[3]>b[1]))continue;
   occupied.push(box);districtLabelLayer.addLayer(entry.marker);
  }
  if(!map.hasLayer(districtLabelLayer))districtLabelLayer.addTo(map);
 }else if(map.hasLayer(districtLabelLayer))map.removeLayer(districtLabelLayer);
 $('districtToggle').setAttribute('aria-pressed',String(districtsEnabled));$('districtLabels').setAttribute('aria-pressed',String(districtNamesEnabled));$('districtLabels').disabled=!districtsEnabled;
}
$('districtToggle').onclick=()=>{districtsEnabled=!districtsEnabled;updateDistrictDisplay()};
$('districtLabels').onclick=()=>{districtNamesEnabled=!districtNamesEnabled;updateDistrictDisplay()};
map.on('zoomend moveend resize',updateDistrictDisplay);
analysisResource('districts').then(data=>{
 districtLayer=L.geoJSON(data,{pane:'districts',interactive:false,style:{color:'#545c68',weight:.85,opacity:.62,fill:false}});
 districtMarkers=data.features.map(f=>({width:Math.max(35,f.properties.name.length*11),marker:L.marker(f.properties.label,{pane:'districtNames',interactive:false,icon:L.divIcon({className:'district-name',html:esc(f.properties.name),iconSize:[90,20],iconAnchor:[45,10]})})}));
 districtLabelLayer=L.layerGroup();
 updateDistrictDisplay();
}).catch(()=>{$('districtToggle').textContent='경계 불러오기 실패';$('districtToggle').disabled=true;$('districtLabels').disabled=true});
