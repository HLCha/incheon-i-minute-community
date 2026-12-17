let incheonSummary=null,summaryTier='저차';
const summaryGapClasses={gap:'접근 공백',weak:'접근 취약',unresolved:'확인 필요',reached:'도달 가능'};
function summaryRankings(){
 const data=incheonSummary.tiers[summaryTier],colors={reached:'#91b5cf',gap:'#d38f98',weak:'#e5cb7d',unresolved:'#c9ced3'};
 $('summaryGapTotals').innerHTML=['reached','gap','weak','unresolved'].map(key=>`<div><i style="background:${colors[key]}"></i><b>${numberText(data.totals[key])}</b><span>${summaryGapClasses[key]}</span></div>`).join('');
 $('summaryRanking').innerHTML=data.ranking.slice(0,5).map(r=>`<tr><td><button data-summary-gap="${r.id}" title="지도로 보기">${esc(r.name)}</button></td><td>${numberText(r.gap)}</td></tr>`).join('')||'<tr><td colspan="2">공백 없음</td></tr>';
 selectButton('#summaryTiers',summaryTier,'summaryTier');
 document.querySelectorAll('#summaryTiers button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.summaryTier===summaryTier)));
}
function renderIncheonSummary(){
 const d=incheonSummary,c=d.comparison,colors=['#d8dadd','#b6d1c7','#acbfd8','#bca9c7'];
 $('summaryContent').innerHTML=`
 <table class="summary-table summary-scale"><thead><tr><th></th><th>생활권</th><th>행정동</th></tr></thead><tbody><tr><th>개수</th><td>${numberText(c.community_count)}</td><td>${numberText(c.admin_count)}</td></tr><tr><th>면적 중앙값 · ㎢</th><td>${numberText(c.community_median_area,2)}</td><td>${numberText(c.admin_median_area,2)}</td></tr></tbody></table>
 <div class="summary-label" title="추정 거주인구 구간별 생활권 수">인구 분포</div>
 <div class="summary-pop-bar" aria-hidden="true">${d.population_bins.map((b,i)=>`<i style="width:${b.count/c.community_count*100}%;background:${colors[i]}"></i>`).join('')}</div>
 <div class="summary-pop-bins">${d.population_bins.map(b=>`<div><span>${b.label}</span><b>${numberText(b.count)}</b></div>`).join('')}</div>
 <div class="summary-label">지역 비교</div>
 <table class="summary-table"><thead><tr><th>지역</th><th>생활권</th><th>중앙 면적 · ㎢</th><th>거주인구</th></tr></thead><tbody>${d.regions.map(r=>`<tr><td><button data-summary-region="${r.id}" title="지도로 보기">${esc(r.name)}</button></td><td>${numberText(r.count)}</td><td>${numberText(r.median_area,2)}</td><td>${numberText(r.population)}</td></tr>`).join('')}</tbody></table>
 <p class="summary-method" title="생활권과 행정구역의 중첩면적이 가장 큰 지역으로 분류. 인구는 해당 생활권 전체의 합계.">생활권 대표지역 기준</p>
 <div class="summary-label">시설 공백</div>
 <div class="seg summary-tiers" id="summaryTiers">${['저차','중차','고차'].map(t=>`<button data-summary-tier="${t}">${t}</button>`).join('')}</div>
 <div class="summary-gap-totals" id="summaryGapTotals"></div>
 <table class="summary-table summary-ranking" title="기존 시설 공백 판정 기준. 확인 필요는 공백에 포함하지 않음."><thead><tr><th>공백 상위 지역</th><th>생활권</th></tr></thead><tbody id="summaryRanking"></tbody></table>`;
 summaryRankings();
}
async function openIncheonSummary(){
 $('incheonSummary').showModal();$('summaryContent').textContent='공간 데이터 불러오는 중';
 try{incheonSummary=await analysisResource('incheon_summary');renderIncheonSummary()}catch(e){$('summaryContent').textContent=e.message}
}
async function navigateSummary(type,id){
 const row=type==='gap'?incheonSummary.tiers[summaryTier].regions.find(r=>r.id===id):incheonSummary.regions.find(r=>r.id===id);
 if(!row?.bounds)return;
 $('incheonSummary').close();selected=null;hover=null;analysisSelected=null;poiCommunitySelection=null;$('search').value='';
 if(type==='gap'){analysisMode='poi';poiView='gap';poiTier=summaryTier;poiSector=''}
 else{analysisMode='population';scenario='all';selectButton('#scenarios',scenario,'s')}
 configureAnalysisControls();const pending=load(),requested=revision;await pending;if(requested!==revision)return;
 const b=row.bounds;map.stop();map.fitBounds([[b[1],b[0]],[b[3],b[2]]],{paddingTopLeft:[innerWidth>850?330:210,110],paddingBottomRight:[35,100],maxZoom:12,animate:false});
}
$('summaryOpen').onclick=openIncheonSummary;
$('closeSummary').onclick=()=>$('incheonSummary').close();
$('summaryContent').onclick=e=>{const tier=e.target.closest('[data-summary-tier]');if(tier){summaryTier=tier.dataset.summaryTier;summaryRankings();return}const gap=e.target.closest('[data-summary-gap]');if(gap){navigateSummary('gap',gap.dataset.summaryGap);return}const region=e.target.closest('[data-summary-region]');if(region)navigateSummary('region',region.dataset.summaryRegion)};
$('incheonSummary').addEventListener('click',e=>{if(e.target===$('incheonSummary')){const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close()}});
