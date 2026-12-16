let analysisMode='population',metric='community',coreView='community';
const $=id=>document.getElementById(id);
const map=L.map('map',{zoomControl:false,preferCanvas:true,minZoom:7,maxZoom:18}).setView([37.49,126.61],11);
const light=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap 기여자',maxZoom:19}).addTo(map);
map.getPane('tilePane').classList.add('light-tiles');
let focusLayer=null,displayGeometry=null,current,layer,selected=null,hover=null,byId=new Map(),paths=new Map(),allowed=new Set(),revision=0,detailRev=0;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
map.createPane('focus');map.getPane('focus').style.zIndex=440;map.getPane('focus').style.pointerEvents='none';map.getPane('focus').classList.add('focus-pane');const focusRenderer=L.svg({pane:'focus'});
function style(id,status){return analysisMode==='poi'?poiStyle(id):analysisStyle(id,status)}
function repaint(id){for(const p of paths.get(id)||[])p.setStyle(style(id,p.feature.properties.s))}
function repaintAll(){layer?.eachLayer(p=>p.setStyle(style(p.feature.properties.id,p.feature.properties.s)))}
function updateFocus(){
 if(focusLayer){map.removeLayer(focusLayer);focusLayer=null}
 if(analysisMode==='poi')return poiFocus();
 repaintAll();if(selected===null||!displayGeometry)return;
 const c=byId.get(selected);
 focusLayer=L.geoJSON({type:'FeatureCollection',features:displayGeometry.features.filter(f=>f.properties.id===selected)},{pane:'focus',renderer:focusRenderer,interactive:false,style:()=>({fillColor:c.color,fillOpacity:.95,color:'#fff',weight:analysisMode==='core'&&coreView==='hex'?.35:1.8,opacity:1})}).addTo(map);
}
function clearSelection(){if(selected===null)return;analysisSelected=null;if(analysisMode==='poi')poiCommunitySelection=null;selected=null;hover=null;detailRev++;$('detail').hidden=true;updateFocus();renderList()}
function renderList(){return analysisMode==='poi'?renderPoiList():renderAnalysisList()}
function updateDataInfo(){return analysisMode==='poi'?updatePoiInfo():updateAnalysisInfo()}
function load(){return analysisMode==='poi'?loadPoi():loadAnalysis()}
function inspect(id,zoom=false){return analysisMode==='poi'?inspectPoi(id,zoom):inspectAnalysis(id,zoom)}
function selectButton(container,value,attr){document.querySelectorAll(container+' button').forEach(b=>b.classList.toggle('active',b.dataset[attr]===value))}
map.on('click',clearSelection);document.addEventListener('keydown',e=>{if(e.key==='Escape')clearSelection()});
const scaleControl=L.control({position:'bottomright'});let scaleElement;
scaleControl.onAdd=()=>{const row=L.DomUtil.create('div','map-reference');row.innerHTML='<div class="map-north" role="img" aria-label="북쪽"><span>N</span><svg viewBox="0 0 24 32" aria-hidden="true"><path d="M12 2L21 29 12 23 3 29Z" fill="white" stroke="currentColor" stroke-width="1.4"/><path d="M12 2V23L3 29Z" fill="currentColor"/></svg></div>';scaleElement=L.DomUtil.create('div','atlas-scale',row);scaleElement.innerHTML='<div class="scale-labels"><span>0</span><span class="scale-mid"></span><span class="scale-end"></span></div><div class="scale-track"><i></i><i></i></div>';scaleElement.setAttribute('role','img');return row};scaleControl.addTo(map);
function updateScale(){
 const center=map.getSize().divideBy(2),max=map.distance(map.containerPointToLatLng(center),map.containerPointToLatLng(center.add([140,0])));
 if(!max||!Number.isFinite(max))return;const power=10**Math.floor(Math.log10(max)),n=max/power,distance=(n>=5?5:n>=2?2:1)*power,width=140*distance/max,km=distance>=1000;
 scaleElement.style.width=width+'px';scaleElement.querySelector('.scale-mid').textContent=String(km?distance/2000:distance/2);scaleElement.querySelector('.scale-end').textContent=(km?distance/1000:distance)+(km?' ㎞':' m');scaleElement.setAttribute('aria-label','축척 '+distance+'미터');
}
map.on('zoomend moveend resize',updateScale);updateScale();

$('opacity').oninput=updateFocus;$('search').oninput=()=>current&&renderList();$('list').onclick=e=>{const b=e.target.closest('[data-id]');if(b)inspect(b.dataset.id,true)};
$('basemap').onchange=()=>{if($('basemap').value==='none')map.removeLayer(light);else light.addTo(map);map.getPane('tilePane').classList.toggle('regular-tiles',$('basemap').value==='street')};
$('baseOpacity').oninput=()=>map.getPane('tilePane').style.opacity=+$('baseOpacity').value/100;
function home(){map.stop();map.fitBounds([[37.30,126.32],[37.67,126.84]],{paddingTopLeft:[innerWidth>850?300:195,90],paddingBottomRight:[30,100],animate:false})}
$('home').onclick=home;$('full').onclick=()=>{if(layer)map.fitBounds(layer.getBounds(),{paddingTopLeft:[innerWidth>850?320:200,100],paddingBottomRight:[50,120],animate:false})};$('zoomIn').onclick=()=>map.zoomIn();$('zoomOut').onclick=()=>map.zoomOut();home();
$('info').onclick=()=>{updateDataInfo();$('about').showModal()};$('closeAbout').onclick=()=>$('about').close();$('about').addEventListener('click',e=>{if(e.target===$('about')){const b=$('about').getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('about').close()}});
