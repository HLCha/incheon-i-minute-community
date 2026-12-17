// 영문 표시는 별도 이름 사전을 사용합니다. 원본 분류 값·이름·ID·통계는 유지합니다.
let uiLanguage='ko';try{uiLanguage=localStorage.getItem('incheon-language')==='en'?'en':'ko'}catch{}
let englishNames={},englishNamesRequest=null,languageRevision=0;
function loadEnglishNames(){if(!englishNamesRequest)englishNamesRequest=fetch('data/analysis/names_en.json?v=27').then(r=>{if(!r.ok)throw Error('English names unavailable');return r.json()}).then(d=>{englishNames=d.names});return englishNamesRequest}
const uiLabels={
 "인천 요약":"Incheon Summary","인구 분포":"Population Bands","추정 거주인구 구간별 생활권 수":"Community counts by estimated population","0명":"0","0–1천":">0–<1k","1천–1만":"1k–<10k","1만 이상":"10k+","지역 비교":"Regions","지역":"Region","중앙 면적 · ㎢":"Median · km²","8개 구":"8 Districts","강화":"Ganghwa","옹진":"Ongjin","생활권 대표지역 기준":"Dominant overlap","생활권과 행정구역의 중첩면적이 가장 큰 지역으로 분류. 인구는 해당 생활권 전체의 합계.":"Communities assigned by largest administrative overlap; whole-community population.","공백 상위 지역":"Most Gaps","기존 시설 공백 판정 기준. 확인 필요는 공백에 포함하지 않음.":"Existing gap classes; unresolved cases excluded.","지도로 보기":"View Map","공백 없음":"No Gaps","중구":"Jung-gu","동구":"Dong-gu","미추홀구":"Michuhol-gu","연수구":"Yeonsu-gu","남동구":"Namdong-gu","부평구":"Bupyeong-gu","계양구":"Gyeyang-gu","서구":"Seo-gu","강화군":"Ganghwa-gun","옹진군":"Ongjin-gun",
 "한국어 / English":"Korean / English","한국어":"Korean","음식점":"Restaurants","학원":"Private Academies","카페":"Cafés","편의점":"Convenience Stores","병·의원":"Hospitals/Clinics","어린이집·유치원":"Childcare/Preschool","은행":"Banks","약국":"Pharmacies","학교":"Schools","대형마트":"Hypermarkets","공공기관":"Public Offices","지하철역":"Metro Stations","공항 여객터미널":"Airport Terminals","문화시설":"Cultural Venues","관광명소":"Attractions","시외·고속버스터미널":"Bus Terminals","데이터를 불러오지 못했습니다.":"Data Unavailable","분석 자료를 불러오지 못했습니다.":"Data Unavailable","표현 자료를 불러오지 못했습니다.":"Map Unavailable",
 '© OpenStreetMap 기여자':'© OpenStreetMap contributors','사각 격자 250m · 표시용 변환':'250 m squares · display transform',
 '핵심 지표':'Core Metrics','핵심 격자 비율':'Core Cell Share','핵심 격자':'Core Cells','원본 통행거리':'Original Trip Distance','원본 경계의 통행거리 집계':'Trip distances in original boundaries','평균 · m':'Mean · m','중앙값 · m':'Median · m','분류된 시설만 표시':'Classified POIs only','공식 자료 대조':'Official Source','시설명 기반 잠정 분류':'Provisional: POI Name','원본 유형으로 분류':'Source Type','툴킷 가정':'Toolkit Assumption','인천시 커뮤니티 탐색':'Incheon Community Explorer','커뮤니티':'Communities','핵심생활권':'Core Areas','POI별 공백 분석':'POI Access',
 '행정동 경계':'Districts','동명':'Labels','분석 범위':'Scope','도보 15분':'15-min Walk','도보 · 15분':'Walk · 15 min','자전거 · 1,200m':'Cycle · 1,200 m','버스 · 4,800m':'Bus · 4,800 m','전체 도보생활권':'All Walk Areas',
 '요일과 시간':'Period','요일 구분':'Day Type','시간대':'Time','평일':'Weekday','주말':'Weekend','연휴':'Holiday','주간':'Day','첨두':'Peak','야간':'Night','평일 낮':'WD Day','평일 밤':'WD Night','주말 낮':'WE Day','주말 밤':'WE Night','연휴 낮':'Holiday Day','연휴 밤':'Holiday Night',
 '지도 표시':'Map Layer','생활권':'Community','거주인구':'Population','면적':'Area','인구밀도':'Density','도보 핵심생활권':'Core Walking Areas','육각격자':'Hexagons','육각 그리드':'Hexagons','사각 그리드':'Squares','격자':'Cells',
 '생활권별 POI':'Community POIs','시설 공백':'Service Gaps','시설 분포':'POI Map','전체':'All','저차':'Low','중차':'Mid','고차':'High','전체 분야':'All Sectors','위계별':'By Tier','시설 분야':'POI Sector',
 '교육·보육':'Edu./Childcare','교통':'Transport','문화·여가':'Culture/Leisure','보건의료':'Healthcare','생활서비스':'Daily Services','식음료':'Food & Drink','필수소비':'Essential Retail',
 '시설 수':'POI Count','인구 천 명당':'Per 1,000','도달 가능':'Reachable','미도달':'Unreached','확인 필요':'Unresolved','접근 취약':'Low Access','접근 공백':'No Access','계산값 없음':'No Estimate','미산출':'Not Estimated',
 '지도 옵션':'Map Options','배경지도':'Basemap','옅은 지도':'Light','일반 지도':'Street','없음':'None','배경 농도':'Base Opacity','커뮤니티 농도':'Fill Opacity','최소 격자':'Min. Cells','범례':'Legend',
 '자료 안내':'Data','생활권 수':'Communities','핵심생활권 수':'Core Areas','원본 격자 수':'Source Cells','커뮤니티 수':'Communities','표시 면적':'Mapped Area','개수':'Count','면적 중앙값 · ㎢':'Median Area · km²','인구 중앙값 · 명':'Median Population',
 '행정동':'District','구성 행정동':'Districts','포함 인구':'Population','동 인구 중':'of District','경계 밖':'Outside Boundary','그 외 생활권':'Other Communities','그 외':'Other','핵심':'Core','판정':'Class',
 '거주인구 · 명':'Population','면적 · ㎢':'Area · km²','인구밀도 · 명/㎢':'Density · /km²','추정 거주인구 · 명':'Est. Population','추정 거주인구':'Est. Population','원본 격자':'Source Cells',
 '시설':'POI','위계':'Tier','분야':'Sector','시설 종류':'POI Type','위계 판정':'Tier Assignment','미연결':'Unlinked','도달 여부':'Reach','위계별 POI':'POIs by Tier','분야별 POI':'POIs by Sector','위계별 공백 유형':'Gaps by Tier','공백 유형':'Gap Class','인구 천 명당 내부 POI':'POIs / 1,000',
 '위계별 도달 여부':'Reach by Tier','분야별 도달 여부':'Reach by Sector','분석 범위':'Scope','보행거리':'Walk Range','도달 검토':'Coverage','점수 산출':'Estimation','도보 약 15분 · 보행로 1,125m':'15-min Walk · 1,125 m',
 '연결 격자 없음':'No Linked Cells','연결된 격자 중심만 확인':'Linked Cells Only','전체 육각격자 중심 확인':'All Cell Centres','거주수요점 미연결·미산출':'Unlinked; No Score','산출·거주수요점 모두 연결':'All Demand Linked','산출·거주수요점 일부 연결':'Partial Demand Link','집계 인구 0·미산출':'Zero Pop.; No Score',
 '도달':'Reached','연결 격자에서 미도달·일부 미확인':'Partial Links; Unreached','보행망 미연결':'Network Unlinked','일부 미확인':'Partial Coverage',
 '전체 격자 미도달':'No Cells Reached','접근성 하위 25% 기준 미만':'Below Positive-Score Q25','거주지에서 미도달':'Residential Cells Unreached','일부 격자에서 도달':'Some Cells Reached','도달 확인 · 집계 인구 0명':'Reached · Zero Est. Population','거주지 보행망 미연결':'Residential Cells Unlinked','일부 연결 · 연결 구간 미도달':'Partial Links · Unreached','격자–보행망 연결 없음':'No Network Link',
 '표시 시설 수':'Mapped POIs','생활권 연결 시설':'Assigned POIs','생활권 미연결 시설':'Unassigned POIs','표시 POI 수':'Mapped POIs',
 '공간 데이터 불러오는 중':'Loading Map','검색 결과 없음':'No Results','동 이름 또는 생활권 번호':'District / ID','행정동 또는 생활권 번호':'District / ID','시설 이름 또는 생활권 번호':'POI / Community ID','커뮤니티 검색':'Search Communities','시설 이름':'POI Name',
 '도심·영종 보기':'Urban Area','전체 범위':'Full Extent','확대':'Zoom In','축소':'Zoom Out','닫기':'Close','북쪽':'North','행정동 표시':'District Layers','지도 탐색 메뉴':'Map Controls','인천 커뮤니티 지도':'Incheon Community Map','분석 선택':'Analysis',
 '인구 2024.10 · 행정동 2025.06':'Population 2024.10 · Districts 2025.06','100m 격자 기반 추정 인구. 동 인구도 같은 자료로 계산.':'100 m population estimates; same basis for districts.','떨어진 작은 영역을 제외한 v2 경계.':'v2 boundaries; small remote fragments excluded.','시설 분석은 원본 생활권 경계와 인구 기준입니다.':'POI results use original boundaries and population.',
 '해당 행정동 전체 추정 인구 중 이 생활권에 포함된 비율':'Share of district population in this community','시간 비교':'Temporal Overlap','비교 자료를 불러오지 못했습니다.':'Comparison Unavailable','경계 불러오기 실패':'Districts Unavailable',
 '생활권 안 일부 격자에서 시설 도달 확인. 모든 주민의 도달이나 공급 우세를 뜻하지 않음':'Reached from some cells; not universal access or supply adequacy.',
 '시설 도달은 확인되지만 동일 위계의 양수 접근성 점수 중 하위 25% 기준 미만':'Reached; score below the within-tier positive-score Q25.',
 '전체 격자 또는 분석 가능한 거주 격자에서 시설 미도달':'Unreached from all cells or linked residential cells.',
 '격자–보행망 연결이 부족해 생활권 전체나 거주지 도달 여부를 확인하기 어려움':'Incomplete network links; access unresolved.',
 '모든 격자 중심이 보행망에 연결되었으나 어느 중심에서도 보행로 1,125m 안에 시설이 없음':'All cell centres linked; no POI reached within 1,125 m.',
 '동일 위계 양수 G2SFCA 점수의 하위 25% 기준 미만':'Below the within-tier positive G2SFCA Q25.',
 '생활권 일부에서는 시설에 도달하지만, 분석 가능한 거주 격자에서는 보행로 1,125m 이내 시설에 도달하지 못한 상태':'POIs reached elsewhere; linked residential cells unreached within 1,125 m.',
 '생활권 안 하나 이상의 격자 중심에서 보행로 1,125m 안에 시설 도달':'At least one cell centre reaches a POI within 1,125 m.',
 '시설 도달은 확인되었으나 자료상 추정 거주인구는 0명. 실제 거주자가 없다고 단정하는 표시는 아님':'Reached with zero estimated population; actual vacancy is unconfirmed.',
 '시설 도달은 확인되었으나 거주 격자는 보행망에 미연결':'POIs reached; residential cells unlinked.',
 '일부 격자 중심만 연결되었고 연결 구간에서 시설 도달이 확인되지 않음':'Only some cell centres linked; no reach confirmed there.',
 '보행망에 연결된 격자 중심이 없어 도달 여부 판정 불가':'No linked cell centres; reach unresolved.',
 '계산값 0명':'Estimated 0','계산값 0명/㎢':'Estimated 0 persons/km²','계산값 0명/㎦':'Estimated 0 persons/km²'
};
function englishUI(value){
 const lead=value.match(/^\s*/)[0],tail=value.match(/\s*$/)[0],s=value.trim();if(!s)return value;
 if(uiLabels[s])return lead+uiLabels[s]+tail;
 const name=englishNames[s]||englishNames[s.replace(/\s+/g,'').replace(/[·ㆍ]/g,'.')];if(name)return lead+name+tail;
 if(/^생활권 [\d,]+$/.test(s))return s.replace('생활권','Community');
 if(/^[\d,]+개 생활권$/.test(s))return s.replace('개 생활권',' communities');
 if(/^[\d,]+개 시설$/.test(s))return s.replace('개 시설',' POIs');
 if(/^[\d,.]+명 중 [\d,.]+명$/.test(s)){const n=s.match(/[\d,.]+/g);return n[1]+' / '+n[0]}
 if(/^축척 [\d.]+미터$/.test(s))return s.replace('축척 ','Scale ').replace('미터',' m');
 if(s==='0.1% 미만')return '<0.1%';
 if(/^(전체|저차|중차|고차) 내부 POI · 개$/.test(s))return (uiLabels[s.split(' ')[0]]||'All')+' POIs';
 if(/^[\d,.]+명 이상~[\d,.]+명 미만$/.test(s)){const n=s.match(/[\d,.]+/g);return n[0]+'–<'+n[1]}
 if(/^[\d,.]+명 초과~[\d,.]+명 미만$/.test(s)){const n=s.match(/[\d,.]+/g);return n[0]+' < n < '+n[1]}
 if(/^[\d,.]+명 이상$/.test(s))return '≥'+s.replace('명 이상','');
 if(/^[\d,.]+~[\d,.]+㎢ 미만$/.test(s)){const n=s.match(/[\d,.]+/g);return n[0]+'–<'+n[1]+' km²'}
 if(/^[\d,.]+㎢ 미만$/.test(s))return '<'+s.replace('㎢ 미만',' km²');
 if(/^[\d,.]+㎢ 이상$/.test(s))return '≥'+s.replace('㎢ 이상',' km²');
 if(/^[\d,.]+ 이상~[\d,.]+ 미만$/.test(s)){const n=s.match(/[\d,.]+/g);return n[0]+'–<'+n[1]}
 if(/^[\d,.]+ 초과~[\d,.]+ 미만$/.test(s)){const n=s.match(/[\d,.]+/g);return n[0]+' < n < '+n[1]}
 if(/^[\d,.]+ 이상$/.test(s))return '≥'+s.replace(' 이상','');
 if(s.includes(' · '))return s.split(' · ').map(englishUI).join(' · ');
 if(/^[\d,.]+명$/.test(s))return s.replace('명',' people');
 if(/^[\d,.––<> ≥]+(개|개\/천 명)$/.test(s))return s.replace('개/천 명',' per 1,000').replace('개','');
 if(/^[\d,.]+ 초과–[\d,.]+개\/천 명$/.test(s)){const n=s.match(/[\d,.]+/g);return '>'+n[0]+'–'+n[1]+' per 1,000'}
 if(/^[\d,.]+(개)? 초과(개\/천 명)?$/.test(s)){const n=s.match(/[\d,.]+/)[0];return '>'+n+(s.includes('천 명')?' per 1,000':'')}
 if(s==='개/천 명')return 'per 1,000';if(s==='개')return 'POIs';if(s==='명')return 'Persons';if(s==='명/㎢')return 'persons/km²';
 return value.replaceAll('㎢','km²').replaceAll('㎞','km').replace('500 초과','>500').replace('0 초과','>0');
}
const originalUIText=new WeakMap(),originalUIAttrs=new WeakMap();
function localizeText(node){
 if(node.parentElement?.closest('script,style,svg,[data-no-translate]'))return;
 let r=originalUIText.get(node);if(!r||node.nodeValue!==r.rendered)r={source:node.nodeValue,rendered:node.nodeValue};
 const output=uiLanguage==='en'?englishUI(r.source):r.source;r.rendered=output;originalUIText.set(node,r);if(node.nodeValue!==output)node.nodeValue=output;
}
function localizeElement(el){
 let records=originalUIAttrs.get(el)||{};
 for(const key of ['title','aria-label','placeholder']){
  if(!el.hasAttribute(key))continue;const value=el.getAttribute(key);let r=records[key];if(!r||value!==r.rendered)r={source:value,rendered:value};
  const output=uiLanguage==='en'?englishUI(r.source):r.source;r.rendered=output;records[key]=r;if(value!==output)el.setAttribute(key,output);
 }
 originalUIAttrs.set(el,records);
}
function localizeUI(root=document.body){
 if(root.nodeType===Node.TEXT_NODE){localizeText(root);return}
 if(root.nodeType!==Node.ELEMENT_NODE)return;localizeElement(root);
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);let n;while(n=walker.nextNode()){if(n.nodeType===Node.TEXT_NODE)localizeText(n);else localizeElement(n)}
}
const uiObserver=new MutationObserver(changes=>{for(const m of changes){if(m.type==='characterData')localizeText(m.target);else if(m.type==='attributes')localizeElement(m.target);else m.addedNodes.forEach(n=>localizeUI(n))}});
uiObserver.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder']});
async function setUILanguage(value){
 const request=++languageRevision;uiLanguage=value;if(value==='en'){try{await loadEnglishNames()}catch(e){console.warn(e.message)}}if(request!==languageRevision)return;document.documentElement.lang=value;try{localStorage.setItem('incheon-language',value)}catch{}
 localizeUI();if(typeof setBasemapLanguage==='function')setBasemapLanguage(value);if(typeof updateDistrictDisplay==='function')updateDistrictDisplay();document.title=value==='en'?'Incheon Community Explorer':'인천시 커뮤니티 탐색';
 document.getElementById('languageToggle').title=value==='en'?'한국어':'English';
}
document.getElementById('languageToggle').onclick=()=>setUILanguage(uiLanguage==='ko'?'en':'ko');
// app.js의 $ 선언 전에 실행될 수 있으므로 초기화는 문서가 준비된 뒤 수행합니다.
queueMicrotask(()=>setUILanguage(uiLanguage));
