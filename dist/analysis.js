const analysisResources=new Map();let analysisData=null,analysisSelected=null;
function analysisResource(name){
 if(!analysisResources.has(name))analysisResources.set(name,fetch('data/analysis/'+name+'.json?v=26').then(r=>{if(!r.ok)throw Error('분석 자료를 불러오지 못했습니다.');return r.json()}).catch(e=>{analysisResources.delete(name);throw e}));return analysisResources.get(name);
}
const numberText=(n,digits=0)=>n===null||n===undefined||!Number.isFinite(+n)?'—':(+n).toLocaleString('ko-KR',{maximumFractionDigits:digits});
function analysisClass(c){
 const key=analysisMode==='core'?'core':metric;if(key==='community')return -1;
 const rows=analysisData.legends[key];if(key==='core')return c.is_core?0:1;
 if(key==='population')return rows.findIndex(r=>r.value===c.pop_band);
 if(key==='area')return rows.findIndex(r=>r.value===c.area_band);
 return c.density===null?-1:c.density===0?0:c.density<100?1:c.density<1000?2:c.density<5000?3:c.density<10000?4:c.density<20000?5:6;
}
function analysisColor(c){return analysisMode==='population'&&metric==='community'?c.color:analysisData.legends[analysisMode==='core'?'core':metric][analysisClass(c)]?.color||'#dce1e4'}
function analysisStyle(id){
 const c=byId.get(id),visible=allowed.has(id),sel=id===selected,dim=selected!==null&&!sel;
 let opacity=+$('opacity').value/100;if(analysisMode==='core'&&!c?.is_core)opacity=.26;
 if(dim)opacity*=.48;if(id===hover&&!dim)opacity=Math.min(.95,opacity+.14);if(sel)opacity=.92;
 return {fillColor:c?.color||'#ddd',fillOpacity:visible?opacity:0,color:'#fff',weight:!visible?0:sel?1.4:analysisMode==='core'&&coreView==='hex'?.16:.65,opacity:dim?.5:.9};
}
function analysisValue(c){return analysisMode==='core'?(c.is_core?'핵심':'그 외'):metric==='area'?numberText(c.area,2):metric==='density'?numberText(c.density):numberText(c.population)}
function renderAnalysisList(){
 if(!current)return;const q=$('search').value.trim().toLowerCase();
 const rows=current.communities.filter(c=>allowed.has(c.id)&&(!q||c.id.includes(q)||c.admins.some(d=>d.name.toLowerCase().includes(q)||englishUI(d.name).toLowerCase().includes(q)))).sort((a,b)=>analysisMode==='core'?b.is_core-a.is_core||b.population-a.population:(b[metric==='community'?'population':metric]??-1)-(a[metric==='community'?'population':metric]??-1));
 $('count').textContent=numberText(rows.length)+'개 생활권';$('listValueHeading').textContent=analysisMode==='core'?'판정':metric==='area'?'㎢':metric==='density'?'명/㎢':'명';
 $('list').innerHTML=rows.slice(0,150).map(c=>`<button class="community ${selected===c.id?'selected':''}" data-id="${esc(c.id)}"><i class="dot" style="background:${c.color}"></i><span class="name">생활권 ${esc(c.id)}</span><small>${esc(analysisValue(c))}</small></button>`).join('')||'<p class="note">검색 결과 없음</p>';
}
function renderAnalysisLegend(){
 const key=analysisMode==='core'?'core':metric;$('analysisLegend').hidden=key==='community';if(key==='community'){$('analysisLegend').innerHTML='';return;}
 const rows=analysisData.legends[key],counts=rows.map(()=>0);current.communities.filter(c=>allowed.has(c.id)).forEach(c=>{const i=analysisClass(c);if(i>=0)counts[i]++});
 const full=rows.map((r,i)=>`<div class="legend-row"><i style="background:${r.color}"></i><span>${esc(r.label)}</span><small>${numberText(counts[i])}</small></div>`).join('');
 $('analysisLegend').innerHTML=rows.length<=3?full:`<div class="legend-ramp">${rows.map(r=>`<i style="background:${r.color}" title="${esc(r.label)}"></i>`).join('')}</div><div class="legend-ends"><span>${esc(rows[0].label)}</span><span>${esc(rows.at(-1).label)}</span></div><details class="legend-details"><summary>범례</summary>${full}</details>`;
}
function updateAnalysisInfo(){
 if(!analysisData)return;const core=analysisMode==='core',rows=current.communities.filter(c=>allowed.has(c.id)&&(!core||c.is_core));
 document.querySelectorAll('.data-totals dt').forEach((el,i)=>el.textContent=(core?['핵심생활권 수','거주인구','면적']:['생활권 수','거주인구','면적'])[i]);
 $('totalC').textContent=numberText(rows.length);$('totalG').textContent=numberText(rows.reduce((n,c)=>n+c.population,0))+'명';$('totalA').textContent=numberText(rows.reduce((n,c)=>n+c.area,0),1)+' ㎢';
 const x=analysisData.comparison;
 $('dataComparison').hidden=false;$('dataComparison').innerHTML=`<table class="comparison-table"><thead><tr><th></th><th>생활권</th><th>행정동</th></tr></thead><tbody><tr><th>개수</th><td>${numberText(x.community_count)}</td><td>${numberText(x.admin_count)}</td></tr><tr><th>면적 중앙값 · ㎢</th><td>${numberText(x.community_median_area,2)}</td><td>${numberText(x.admin_median_area,2)}</td></tr><tr><th>인구 중앙값 · 명</th><td>${numberText(x.community_median_population)}</td><td>${numberText(x.admin_median_population)}</td></tr></tbody></table><p class="note">인구 2024.10 · 행정동 2025.06<br>100m 격자 기반 추정 인구. 동 인구도 같은 자료로 계산.<br>떨어진 작은 영역을 제외한 v2 경계.</p>${analysisMode==='population'&&communityView==='square'?'<p class="note">사각 격자 250m · 표시용 변환</p>':''}`;
}
async function loadAnalysis(){
 const rev=++revision,mode=analysisMode,key=analysisMode==='population'&&scenario!=='all'?scenario+'_'+period:null,previous=selected===null?analysisSelected:String(selected);detailRev++;selected=null;hover=null;$('detail').hidden=true;if(focusLayer){map.removeLayer(focusLayer);focusLayer=null}$('loading').style.display='flex';
 try{
  const [data,geometry]=await Promise.all([analysisResource(key?key+'_profiles_v2':'profiles_v2'),analysisResource(mode==='population'&&communityView==='square'?(key||'all')+'_square_v2':key?key+'_geometry_v2':mode==='core'&&coreView==='hex'?'core_hex_v2':'communities_v2')]);if(rev!==revision||mode!==analysisMode)return;
  analysisData=data;displayGeometry=geometry;current={communities:data.communities.map(c=>({...c,color:analysisColor(c)}))};byId=new Map(current.communities.map(c=>[c.id,c]));const available=new Set(geometry.features.map(f=>f.properties.id));allowed=new Set(current.communities.filter(c=>available.has(c.id)&&(!key||c.n>=+$('mincells').value)).map(c=>c.id));paths=new Map();if(layer)map.removeLayer(layer);
  layer=L.geoJSON(geometry,{filter:f=>allowed.has(f.properties.id),bubblingMouseEvents:false,style:f=>analysisStyle(f.properties.id),onEachFeature:(f,p)=>{
   const id=f.properties.id;if(!paths.has(id))paths.set(id,[]);paths.get(id).push(p);p.on({mouseover:e=>{const old=hover;hover=id;repaint(old);repaint(id);const c=byId.get(id);p.bindTooltip(`<b>생활권 ${esc(id)}</b><small>${numberText(c.population)}명 · ${numberText(c.area,2)}㎢</small>`,{sticky:true}).openTooltip(e.latlng)},mouseout:()=>{const old=hover;hover=null;repaint(old);p.closeTooltip()},click:()=>selected===id?clearSelection():inspectAnalysis(id,false)});
  }}).addTo(map);renderAnalysisList();renderAnalysisLegend();$('loading').style.display='none';if(previous&&allowed.has(previous))inspectAnalysis(previous,false);
 }catch(e){if(rev===revision)$('loading').textContent=e.message}
}
function smallMetric(value,label){return `<div><b>${value}</b><small>${label}</small></div>`}
function ratioRow(label,value,color){return `<div class="barrow"><div class="labels"><span>${esc(label)}</span><span>${numberText(value*100,1)}%</span></div><div class="track"><i style="width:${Math.max(0,Math.min(100,(value||0)*100))}%;background:${color}"></i></div></div>`}
function inspectAnalysis(id,zoom=false){
 const c=byId.get(String(id));if(!c)return;selected=c.id;analysisSelected=c.id;hover=null;detailRev++;updateFocus();renderAnalysisList();$('detail').hidden=false;
 if(zoom){const b=c.bounds;map.stop();map.fitBounds([[b[1],b[0]],[b[3],b[2]]],{paddingTopLeft:[innerWidth>850?330:30,130],paddingBottomRight:[innerWidth>850?340:30,innerWidth>850?110:370],maxZoom:12,animate:false})}
 const share=value=>value===null?'—':value>0&&value<.001?'0.1% 미만':numberText(value*100,1)+'%';
 const admins=c.admins.map(d=>`<tr><td>${esc(d.name)}</td><td>${numberText(d.population)}</td><td title="${numberText(d.total_population)}명 중 ${numberText(d.population)}명">${share(d.share)}</td></tr>`).join('');
 $('detail').innerHTML=`<button class="close" id="closeDetail" aria-label="닫기">×</button>${analysisMode==='core'?`<div class="tag">${c.is_core?'핵심생활권':'그 외 생활권'}</div>`:''}<h2>생활권 ${esc(c.id)}</h2><div class="analysis-metrics community-metrics">${smallMetric(numberText(c.population),'거주인구 · 명')}${smallMetric(numberText(c.area,2),'면적 · ㎢')}${smallMetric(numberText(c.density),'인구밀도 · 명/㎢')}</div><div class="section-label">구성 행정동</div><table class="admin-table"><thead><tr><th>행정동</th><th>포함 인구</th><th title="해당 행정동 전체 추정 인구 중 이 생활권에 포함된 비율">동 인구 중</th></tr></thead><tbody>${admins}${c.outside_admin_population>=.5?`<tr><td>경계 밖</td><td>${numberText(c.outside_admin_population)}</td><td>—</td></tr>`:''}</tbody></table>`;
 $('closeDetail').onclick=clearSelection;
 if(analysisMode==='core'){
  $('detail').insertAdjacentHTML('beforeend',`<details id="coreDiagnostics" class="detail-fold"><summary>핵심 지표</summary>${ratioRow('핵심 격자 비율',c.core_share,'#729f9b')}<div class="poi-facts"><div><span>핵심 격자</span><b>${numberText(c.core_n)} / ${numberText(c.n)}</b></div></div><div id="coreDistances"></div></details>`);
  const coreRev=detailRev;$('coreDiagnostics').ontoggle=async()=>{if(!$('coreDiagnostics')?.open||$('coreDistances').childElementCount)return;const original=await analysisResource('profiles');if(coreRev!==detailRev||!$('coreDistances'))return;const source=original.communities.find(x=>x.id===c.id);$('coreDistances').innerHTML=`<div class="section-label" title="원본 경계의 통행거리 집계">원본 통행거리</div><div class="poi-facts"><div><span>평균 · m</span><b>${numberText(source.mean_distance)}</b></div><div><span>중앙값 · m</span><b>${numberText(source.median_distance)}</b></div></div>`};
 }
 if(analysisMode==='population'&&scenario!=='all'){
  $('detail').insertAdjacentHTML('beforeend','<details id="timeComparison" class="detail-fold"><summary>시간 비교</summary><div id="timechart" class="timechart"></div></details>');
  const comparisonScenario=scenario,comparisonPeriod=period,comparisonRev=detailRev,source=new Set();analysisData.assignments.forEach((v,i)=>{if(v===c.id)source.add(i)});
  $('timeComparison').ontoggle=async()=>{if(!$('timeComparison')?.open||$('timechart').childElementCount)return;try{
   const results=await Promise.all(periods.map(async([p])=>{const d=await analysisResource(comparisonScenario+'_'+p+'_profiles_v2'),hits=new Map(),sizes=new Map();d.assignments.forEach((v,i)=>{if(v!==null){sizes.set(v,(sizes.get(v)||0)+1);if(source.has(i))hits.set(v,(hits.get(v)||0)+1)}});let score=0;hits.forEach((n,id)=>score=Math.max(score,n/(source.size+sizes.get(id)-n)));return score}));
   if(comparisonRev!==detailRev||!$('timechart'))return;
   const labels=['평일 낮','첨두','평일 밤','주말 낮','주말 밤','연휴 낮','연휴 밤'];$('timechart').innerHTML=results.map((v,i)=>`<div class="timecol ${periods[i][0]===comparisonPeriod?'active':''}"><b>${Math.round(v*100)}%</b><i style="height:${Math.max(2,v*52)}px"></i>${labels[i]}</div>`).join('');
  }catch(e){if($('timechart'))$('timechart').textContent='비교 자료를 불러오지 못했습니다.'}};
 }
}
function configureAnalysisControls(){
 document.body.dataset.analysis=analysisMode;$('scenarioSection').hidden=analysisMode!=='population';$('minimumRow').hidden=analysisMode!=='population'||scenario==='all';$('periodSection').hidden=analysisMode!=='population'||scenario==='all';$('communityViews').hidden=analysisMode!=='population';$('populationSection').hidden=analysisMode!=='population';$('coreSection').hidden=analysisMode!=='core';$('analysisLegend').hidden=analysisMode==='population'&&metric==='community';
 $('dataComparison').hidden=analysisMode==='poi';$('listHeading').textContent='생활권';$('search').placeholder='행정동 또는 생활권 번호';configurePoi();
 document.querySelectorAll('#analysisTabs button').forEach(b=>{const active=b.dataset.analysis===analysisMode;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active))});
}
$('analysisTabs').onclick=e=>{const b=e.target.closest('[data-analysis]');if(!b||b.dataset.analysis===analysisMode)return;const next=b.dataset.analysis;if(analysisMode==='poi'||next==='poi'||(scenario!=='all'&&analysisMode!==next)){analysisSelected=null;selected=null}else analysisSelected=selected;analysisMode=next;selected=analysisSelected;hover=null;$('search').value='';configureAnalysisControls();load()};
$('analysisTabs').onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const buttons=[...document.querySelectorAll('#analysisTabs button')],i=buttons.indexOf(e.target);if(i<0)return;e.preventDefault();const next=buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowRight'?1:buttons.length-1))%buttons.length];next.focus();next.click()};
$('mincells').onchange=()=>{analysisSelected=null;selected=null;loadAnalysis()};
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
   const p=map.latLngToContainerPoint(entry.marker.getLatLng()),w=uiLanguage==='en'?Math.max(40,englishUI(entry.name).length*5.3):entry.width;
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
 districtLayer=L.geoJSON(data,{pane:'districts',interactive:false,style:{color:'#7c858d',weight:.65,opacity:.30,fill:false}});
 districtMarkers=data.features.map(f=>({name:f.properties.name,width:Math.max(35,f.properties.name.length*11),marker:L.marker(f.properties.label,{pane:'districtNames',interactive:false,icon:L.divIcon({className:'district-name',html:esc(f.properties.name),iconSize:[90,20],iconAnchor:[45,10]})})}));
 districtLabelLayer=L.layerGroup();
 updateDistrictDisplay();
}).catch(()=>{$('districtToggle').textContent='경계 불러오기 실패';$('districtToggle').disabled=true;$('districtLabels').disabled=true});
