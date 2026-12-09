"""도보 15분 GPKG를 검증하고 원본 도달 판정과 G2SFCA를 웹 자료로 저장합니다."""
from pathlib import Path
import argparse, hashlib, json, math
import geopandas as gpd

ap=argparse.ArgumentParser()
ap.add_argument('--source',type=Path,required=True)
args=ap.parse_args()
out=Path(__file__).resolve().parents[1]/'dist/data/analysis'
profiles=json.loads((out/'profiles.json').read_text(encoding='utf8'))
ids={c['id'] for c in profiles['communities']}
base=gpd.read_file(out/'communities.json').set_index('id').to_crs(5179)
coverage=gpd.read_file(args.source,layer='community_coverage')
assert set(coverage['보행기준_m'])=={1125}
records={}
for _,r in coverage.iterrows():
    id=str(r['생활권_ID'])
    assert id not in records
    records[id]={'coverage':r['시설도달_검토범위'],'calculation':r['G2SFCA_상태'],'tier':{},'sector':{}}
assert set(records)==ids
# 경계는 웹의 2m 단순화 오차 범위인지 확인합니다. 원본 경계도 별도로 내보냅니다.
for _,r in coverage.to_crs(5179).iterrows():
    b=base.loc[str(r['생활권_ID'])].geometry
    assert r.geometry.is_valid and r.geometry.hausdorff_distance(b)<3
statuses={'도달','미도달','보행망 미연결','연결 격자에서 미도달·일부 미확인'}
for kind,n in [('tier',3),('sector',7)]:
    scores=gpd.read_file(args.source,layer='g2sfca_'+kind)
    reach=gpd.read_file(args.source,layer='reach_'+kind)
    assert len(scores)==len(reach)==len(ids)*n
    assert not scores.duplicated(['생활권_ID','분류']).any()
    assert not reach.duplicated(['생활권_ID','분류']).any()
    for _,r in scores.iterrows():
        value=float(r['G2SFCA']);value=value if math.isfinite(value) else None
        assert value is None or value>=0
        records[str(r['생활권_ID'])][kind][r['분류']]={'score':value}
    for _,r in reach.iterrows():
        assert r['보행범위_도달'] in statuses
        records[str(r['생활권_ID'])][kind][r['분류']]['reach']=r['보행범위_도달']
    assert all(len(c[kind])==n and all('reach' in v for v in c[kind].values()) for c in records.values())
# 상세 패널의 기존 내부 POI 수·인구와 새 파일의 집계가 같은지 확인합니다.
summary=json.loads((out/'poi_summary.json').read_text(encoding='utf8'))
counts=gpd.read_file(args.source,layer='community_poi_by_tier')
assert len(counts)==len(ids)*3 and not counts.duplicated(['생활권_ID','분류']).any()
for _,r in counts.iterrows():
    c=summary['communities'][str(r['생활권_ID'])]
    assert abs(c['population']-r['인구'])<1e-6
    assert c['counts'][r['분류']]==r['POI수']
data={'communities':records,'distance_m':1125,'minutes':15,'provenance':{'source':args.source.name,'sha256':hashlib.sha256(args.source.read_bytes()).hexdigest(),'classification':'Original reach status, no new thresholds'}}
(out/'accessibility_15min.json').write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':')),encoding='utf8')
g=coverage[['생활권_ID','geometry']].rename(columns={'생활권_ID':'id'}).to_crs(4326)
(out/'accessibility_15min_geometry.json').write_text(g.to_json(drop_id=True),encoding='utf8')
print('검증 완료:',len(records),'생활권,',len(scores),'분야별 결과; 원본 도달 판정 유지')
