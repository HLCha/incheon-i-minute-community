"""검증된 전체 도보생활권과 시설 공백 판정을 인천 요약으로 집계합니다."""
from pathlib import Path
import hashlib,json
import geopandas as gpd
import pandas as pd
import numpy as np

ROOT=Path(r'C:/Users/cha/OneDrive/SCPLAB/3.Research_Project/2025-2028_(KAIA)_DUT_b15m/WP1/2026_인천시 생활권 가이드라인 제작/1.분석결과')
WEB=Path(__file__).resolve().parents[1]/'dist/data/analysis'
V2=ROOT/'툴킷_R/02_인구와면적/도보생활권_인구면적_v2.gpkg'
ORIGINAL=ROOT/'툴킷_R/02_인구와면적/도보생활권_인구면적.gpkg'
COUNTIES={'23010':'중구','23020':'동구','23040':'연수구','23050':'남동구','23060':'부평구','23070':'계양구','23080':'서구','23090':'미추홀구','23510':'강화군','23520':'옹진군'}
GAP={'도달 공백','거주격자 미도달'}
WEAK={'공급 취약'}
UNRESOLVED={'보행망 미연결','연결 구간 미도달','시설 도달·거주격자 미연결'}
REACHED={'시설 도달','시설 도달·집계 인구 0'}


def owners(frame,area_column):
    frame=frame.copy();frame.comm_id=frame.comm_id.astype(str);frame['county']=frame.admin_id.astype(str).str[:5]
    totals=frame.groupby(['comm_id','county'],as_index=False)[area_column].sum()
    totals=totals[totals[area_column]>0]
    winners=totals.sort_values(['comm_id',area_column,'county'],ascending=[True,False,True]).drop_duplicates('comm_id')
    assert set(winners.county)<=set(COUNTIES)
    return dict(zip(winners.comm_id,winners.county))


def main():
    profiles=json.loads((WEB/'profiles_v2.json').read_text(encoding='utf8'))
    poi=json.loads((WEB/'poi_summary.json').read_text(encoding='utf8'))
    source_profiles=json.loads((WEB/'profiles.json').read_text(encoding='utf8'))
    assert {c['id']for c in profiles['communities']}==set(poi['communities'])=={c['id']for c in source_profiles['communities']}
    assert len(profiles['communities'])==1257
    overlap=gpd.read_file(V2,layer='admin_population_overlap',ignore_geometry=True)
    v2_owner=owners(overlap,'overlap_area_m2')
    old_overlap=gpd.read_file(ORIGINAL,layer='admin_overlap',ignore_geometry=True)
    original_owner=owners(old_overlap,'area_share')
    admins=gpd.read_file(V2,layer='admin_dong')
    admins['county']=admins.admin_id.astype(str).str[:5]
    county_shapes=admins[['county','geometry']].dissolve('county').to_crs(4326)
    bounds={str(id):[float(x)for x in row]for id,row in zip(county_shapes.index,county_shapes.bounds.to_numpy())}
    urban=county_shapes.loc[[k for k in COUNTIES if k.startswith('230')]]
    urban_bounds=[float(x)for x in urban.total_bounds]
    records=profiles['communities']
    groups=[]
    for key,name in [('urban','8개 구'),('23510','강화'),('23520','옹진'),('outside','경계 밖')]:
        def group(c):
            owner=v2_owner.get(c['id'],'outside')
            return 'urban'if owner.startswith('230')else owner
        rows=[c for c in records if group(c)==key]
        if not rows:continue
        group_bounds=urban_bounds if key=='urban'else bounds.get(key)
        if group_bounds is None:
            b=np.array([c['bounds']for c in rows]);group_bounds=[float(b[:,0].min()),float(b[:,1].min()),float(b[:,2].max()),float(b[:,3].max())]
        groups.append({'id':key,'name':name,'count':len(rows),'median_area':float(np.median([c['area']for c in rows])),'population':sum(c['population']for c in rows),'bounds':group_bounds})
    assert sum(r['count']for r in groups)==len(records)
    assert abs(sum(r['population']for r in groups)-profiles['totals']['population'])<1e-6
    bins=[{'label':'0명','count':sum(c['population']==0 for c in records)},
          {'label':'0–1천','count':sum(0<c['population']<1000 for c in records)},
          {'label':'1천–1만','count':sum(1000<=c['population']<10000 for c in records)},
          {'label':'1만 이상','count':sum(c['population']>=10000 for c in records)}]
    assert sum(b['count']for b in bins)==len(records)
    tiers={}
    for tier in poi['tiers']:
        county_rows={k:{'id':k,'name':v,'bounds':bounds[k],'count':0,'gap':0,'weak':0,'unresolved':0,'reached':0,'ids':[]}for k,v in COUNTIES.items()}
        outside={'id':'outside','name':'경계 밖','bounds':None,'count':0,'gap':0,'weak':0,'unresolved':0,'reached':0,'ids':[]}
        for id,c in poi['communities'].items():
            status=c['gaps'][tier];assert status in GAP|WEAK|UNRESOLVED|REACHED
            row=county_rows.get(original_owner.get(id),outside);row['count']+=1
            key='gap'if status in GAP else 'weak'if status in WEAK else 'unresolved'if status in UNRESOLVED else 'reached'
            row[key]+=1
            if key=='gap':row['ids'].append(id)
        rows=[*county_rows.values(),outside]
        totals={key:sum(r[key]for r in rows)for key in ['count','gap','weak','unresolved','reached']}
        assert totals['count']==1257 and sum(totals[k]for k in ['gap','weak','unresolved','reached'])==1257
        ranked=sorted([r for r in rows if r['gap']>0],key=lambda r:(-r['gap'],r['id']))
        tiers[tier]={'totals':totals,'regions':rows,'ranking':ranked}
    data={'comparison':profiles['comparison'],'population_bins':bins,'regions':groups,'tiers':tiers,'scope':'전체 도보생활권',
          'provenance':{'population_month':'202410','admin_date':'20250630','region_rule':'Assign each whole community to the county with the greatest administrative overlap; group the 8 gu, Ganghwa, Ongjin; preserve unassigned as outside.',
                        'population_summary':'v2 whole-community population; regional totals follow exclusive community assignment, not population clipped to county boundaries',
                        'facility_summary':'original community boundaries and existing gap classes; count communities, not facilities or individually inaccessible residents',
                        'gap_classes':sorted(GAP),'weak_classes':sorted(WEAK),'unresolved_classes':sorted(UNRESOLVED),
                        'files':[{'name':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}for p in [WEB/'profiles_v2.json',WEB/'poi_summary.json',V2,ORIGINAL]]}}
    (WEB/'incheon_summary.json').write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':')),encoding='utf8')
    print(json.dumps({'regions':groups,'population_bins':bins,'gap_counts':{t:d['totals']for t,d in tiers.items()}},ensure_ascii=False),flush=True)


if __name__=='__main__':main()
