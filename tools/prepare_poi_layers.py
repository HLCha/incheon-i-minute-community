"""Prepare the three supplied POI results for the public map, without contacts."""
from pathlib import Path
import argparse, json, sqlite3, hashlib, collections, xml.etree.ElementTree as ET
import geopandas as gpd
import pandas as pd

ap = argparse.ArgumentParser()
ap.add_argument('--source', type=Path, required=True)
args = ap.parse_args()
out = Path(__file__).resolve().parents[1] / 'dist/data/analysis'
files = [args.source / n for n in ['인천_POI_시설위계.gpkg', '인천_도보생활권_위계별_POI_인구.gpkg', '인천_750m_시설공백_저중고.gpkg']]
poi = gpd.read_file(files[0], layer='incheon_poi_tier')
counts = gpd.read_file(files[1], layer='community_poi_by_tier')
gaps = gpd.read_file(files[2], layer='gap_tier')
profiles = json.loads((out/'profiles.json').read_text(encoding='utf8'))
ids = {r['id'] for r in profiles['communities']}
tiers = ['저차', '중차', '고차']
base = gpd.read_file(args.source.parents[1]/'2.커뮤니티별 거주인구 및 면적/01_GPKG/도보생활권_면적.gpkg', layer='walk_community_area').set_index('comm_id')
for frame, column in [(counts, '시설위계'), (gaps, '분류')]:
    assert frame.crs and frame.geometry.is_valid.all()
    assert not frame.duplicated(['생활권_ID', column]).any()
    for tier in tiers:
        subset = frame[frame[column] == tier].set_index('생활권_ID')
        assert set(subset.index) == ids
        geom = subset.to_crs(base.crs)
        assert all(a.symmetric_difference(b).area < .01 for a,b in zip(geom.geometry,base.loc[geom.index].geometry))

def clean(v):
    if pd.isna(v): return None
    return v.item() if hasattr(v, 'item') else v
def write(name,data):
    (out/name).write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':')),encoding='utf8')

records = {id: {'counts':{}, 'per1000':{}, 'gaps':{}, 'population':None} for id in sorted(ids)}
for _,r in counts.iterrows():
    c=records[r['생활권_ID']];tier=r['시설위계']
    c['counts'][tier]=int(r['POI수']);c['per1000'][tier]=clean(r['인구천명당_POI수'])
    if c['population'] is not None: assert abs(c['population']-r['추정거주인구'])<.0001
    c['population']=clean(r['추정거주인구'])
for _,r in gaps.iterrows(): records[r['생활권_ID']]['gaps'][r['분류']]=r['공백유형']

db=sqlite3.connect(files[2]);renderer=ET.fromstring(db.execute('select styleQML from layer_styles limit 1').fetchone()[0]).find('renderer-v2');db.close()
legend=[]
for cat in renderer.findall('./categories/category'):
    symbol=renderer.find('./symbols/symbol[@name="'+cat.get('symbol')+'"]')
    raw=next(x.get('value') for x in symbol.findall('.//Option') if x.get('name')=='color')
    rgb=[round(int(n)*.85+255*.15) for n in raw.split(',')[:3]]
    legend.append({'label':cat.get('label'),'color':'#'+''.join(f'{n:02x}' for n in rgb)})
assert set(gaps['공백유형']) <= {r['label'] for r in legend}
assert poi.geometry.notna().all() and (poi.geom_type=='Point').all()
poi=poi.to_crs(4326)
points=[]
for _,r in poi.iterrows():
    tier=clean(r['위계']) or '미분류'
    comm=str(r.comm_id) if pd.notna(r.comm_id) and str(r.comm_id) else None
    assert comm is None or comm in ids
    points.append({'type':'Feature','geometry':{'type':'Point','coordinates':[round(r.geometry.x,6),round(r.geometry.y,6)]},'properties':{'id':'p'+str(r.source_fid)+'_'+str(len(points)), 'name':clean(r['장소명']) or '이름 없음','tier':tier,'sector':clean(r.sector),'subtype':clean(r.facility_subtype),'status':clean(r['위계_판정상태']),'comm':comm}})
# Aggregate the published facility rows by community, sector, and assigned tier.
sectors=sorted(poi.sector.unique())
cross=collections.Counter((f['properties']['comm'],f['properties']['sector'],f['properties']['tier']) for f in points if f['properties']['comm'])
all_tiers=['전체',*tiers,'미분류']
for id,c in records.items():
    c['sectors']={}
    for sector in sectors:
        values={t:cross[(id,sector,t)] for t in [*tiers,'미분류']}
        values['전체']=sum(values.values())
        c['sectors'][sector]={'counts':values,'per1000':{t:n/c['population']*1000 if c['population']>0 else None for t,n in values.items()}}
    for t in tiers:
        assert sum(c['sectors'][sec]['counts'][t] for sec in sectors)==c['counts'][t],(id,t)
    for t in ['미분류','전체']:
        c['counts'][t]=sum(c['sectors'][sec]['counts'][t] for sec in sectors)
        c['per1000'][t]=c['counts'][t]/c['population']*1000 if c['population']>0 else None
assert sum(c['counts']['전체'] for c in records.values())==sum(bool(f['properties']['comm']) for f in points)
write('poi_points.json',{'type':'FeatureCollection','features':points})
write('poi_summary.json',{'communities':records,'tiers':tiers,'gap_legend':legend,'sectors':sectors,'totals':{'points':len(points),'communities':len(ids)},'provenance':{'source_files':[{'name':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in files],'geometry_matches_profiles':True,'gap_distance_m':750,'supply_weakness':'positive G2SFCA below within-tier 25th percentile','source_rows_not_deduplicated':True}})
print(json.dumps({'points':len(points),'communities':len(ids),'gap_rows':len(gaps),'count_rows':len(counts),'bytes':sum((out/n).stat().st_size for n in ['poi_points.json','poi_summary.json'])}))
