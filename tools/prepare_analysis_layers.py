"""Convert supplied aggregate GIS results; never join to legacy IDs by number."""
from pathlib import Path
import argparse,hashlib,json,sqlite3,xml.etree.ElementTree as ET
import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

ap=argparse.ArgumentParser();ap.add_argument('--source',required=True,type=Path);ap.add_argument('--district',required=True,type=Path,help='The same administrative boundary used by the community profile analysis');args=ap.parse_args()
root=args.source;out=Path(__file__).resolve().parents[1]/'dist/data/analysis';out.mkdir(parents=True,exist_ok=True)
folder=root/'2.커뮤니티별 거주인구 및 면적/01_GPKG'
files={'area':folder/'도보생활권_면적.gpkg','density':folder/'도보생활권_인구밀도.gpkg','profile':folder/'생활권_인구와행정구역.gpkg','core':root/'3.핵심 생활권/01_GPKG/도보_핵심생활권.gpkg','district':args.district}
frames={}
for name,p in files.items():
 layer={'area':'walk_community_area','density':'walk_community_density','profile':'community_profile','core':'walk_core_community'}.get(name)
 g=gpd.read_file(p,**({'layer':layer} if layer else {}))
 assert g.crs is not None and g.is_valid.all(),name
 if name!='district':
  g['comm_id']=g.comm_id.astype(str);assert not g.comm_id.duplicated().any()
  g=g.set_index('comm_id',drop=False).sort_index()
 frames[name]=g
base=frames['area']
# The displayed boundary must reproduce the profile's administrative coverage.
admin=frames['district'].to_crs(base.crs)
parts=gpd.overlay(base[['comm_id','geometry']],admin[['geometry']],how='intersection',keep_geom_type=False)
parts['overlap_area']=parts.geometry.area
coverage=base.comm_id.map(parts.groupby('comm_id').overlap_area.sum()).fillna(0)/(base.area_km2*1e6)
assert np.allclose(coverage,frames['profile'].loc[base.index].admin_coverage,atol=1e-6), 'Administrative boundary does not match the source profile'
for name in ['density','profile','core']:
 g=frames[name];assert set(g.index)==set(base.index),name
 assert np.allclose(g.loc[base.index].area_km2,base.area_km2),name
 assert np.allclose(g.loc[base.index].population_calc,base.population_calc),name
 # Core dissolve has a few zero-width numerical seams; compare polygon coverage.
 assert all(a.symmetric_difference(b).area<.001 for a,b in zip(base.geometry,g.loc[base.index].geometry)),name

def safe(v):
 if pd.isna(v):return None
 if hasattr(v,'item'):return v.item()
 return v
def write(name,obj):(out/name).write_text(json.dumps(obj,ensure_ascii=False,allow_nan=False,separators=(',',':')),encoding='utf8')
def geo(g,props,simplify=0):
 g=g.copy()
 if simplify:g.geometry=g.geometry.simplify(simplify,preserve_topology=True)
 g=g.to_crs(4326);features=[]
 for row,geom in zip(g.itertuples(),g.geometry):
  geometry=json.loads(shapely.to_geojson(geom))
  def rounded(x):return [rounded(v) for v in x] if isinstance(x,list) else round(x,6)
  geometry['coordinates']=rounded(geometry['coordinates'])
  features.append({'type':'Feature','properties':props(row),'geometry':geometry})
 return {'type':'FeatureCollection','features':features}

records=[]
for id,row in base.iterrows():
 profile=frames['profile'].loc[id];core=frames['core'].loc[id]
 records.append({'id':id,'name':str(row.admin_name_1),'population':safe(row.population_calc),'area':safe(row.area_km2),'density':safe(row.population_density),'area_band':str(row.area_band),'pop_band':str(profile.pop_band_name),'admin_type':str(profile.admin_type_name),'admin_share':safe(profile.area_share_1),'admin_coverage':safe(profile.admin_coverage),'is_core':int(core.is_core),'is_core_sensitivity':int(core.is_core_sensitivity),'core_agreement':str(core.core_agreement),'n':int(core.hex_count),'core_n':int(core.core_hex_count),'core_share':safe(core.core_hex_share),'mean_distance':safe(core.mean_distance_m),'median_distance':safe(core.median_distance_m),'radius':safe(core.radius_m),'bounds':[round(float(x),6) for x in gpd.GeoSeries([row.geometry],crs=base.crs).to_crs(4326).total_bounds]})

def classes(path):
 db=sqlite3.connect(path);qml=db.execute('select styleQML from layer_styles order by useAsDefault desc limit 1').fetchone()[0];db.close()
 doc=ET.fromstring(qml);renderer=doc.find('renderer-v2');colors={}
 for sym in renderer.findall('.//symbols/symbol'):
  v=next((x.get('value') for x in sym.findall('.//Option') if x.get('name')=='color'),None)
  if v:
   rgb=list(map(int,v.split(',')[:3]));rgb=[round(n*.8+255*.2) for n in rgb];colors[sym.get('name')]='#'+''.join(f'{n:02x}' for n in rgb)
 rows=renderer.findall('.//category') or renderer.findall('.//rule')
 return [{'label':x.get('label'),'value':x.get('value'),'filter':x.get('filter'),'color':colors[x.get('symbol')]} for x in rows]
legend={'population':classes(files['profile']),'area':classes(files['area']),'density':classes(files['density']),'admin':[{'label':'한 행정동이 90% 이상','value':'한 행정구역 우세','color':'#82b9b1'},{'label':'여러 행정동에 걸침','value':'여러 행정구역에 걸침','color':'#bea6d5'},{'label':'행정동 포함률 90% 미만','value':'행정경계 중첩 90% 미만','color':'#c6cbd1'}],'core':[{'label':'핵심생활권','color':'#729f9b'},{'label':'그 외 생활권','color':'#d2d8dd'}],'core_hex':[{'label':'핵심 격자','color':'#729f9b'},{'label':'기타 관측 격자','color':'#e1b78f'},{'label':'유효 통행 미관측','color':'#dce1e4'}]}

hexes=gpd.read_file(files['core'],layer='walk_core_hex');assert hexes.is_valid.all()
assert hexes.groupby(hexes.comm_id.astype(str)).size().to_dict()=={r['id']:r['n'] for r in records}
assert hexes.groupby(hexes.comm_id.astype(str)).core_cell.sum().astype(int).to_dict()=={r['id']:r['core_n'] for r in records}
hexes.comm_id=hexes.comm_id.astype(str)
assert set(hexes.core_status)=={'핵심 격자','기타 관측 격자','유효 통행 미관측'}
core_shapes=hexes[['comm_id','geometry']].dissolve(by='comm_id').reset_index()
assert set(core_shapes.comm_id)==set(base.index)
assert all(row.geometry.symmetric_difference(frames['core'].loc[row.comm_id].geometry).area<.001 for row in core_shapes.itertuples())
write('core_communities.json',geo(core_shapes,lambda r:{'id':str(r.comm_id)}))
core_status={'핵심 격자':0,'기타 관측 격자':1,'유효 통행 미관측':2}
write('profiles.json',{'communities':records,'legends':legend,'totals':{'communities':len(records),'population':float(base.population_calc.sum()),'area':float(base.area_km2.sum()),'grids':len(hexes),'core':sum(r['is_core'] for r in records),'core_grids':int(hexes.core_cell.sum())},'provenance':{'profile_geometry':'source','profile_display_simplification_m':2,'legacy_id_join':False,'source_files':[{ 'name':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in files.values()]}})
write('communities.json',geo(base,lambda r:{'id':str(r.comm_id)},2))
write('core_hex.json',geo(hexes,lambda r:{'id':str(r.comm_id),'s':core_status[r.core_status]}))
district=frames['district'];points=gpd.GeoSeries(district.geometry.representative_point(),crs=district.crs).to_crs(4326)
labels={str(code):[round(p.y,6),round(p.x,6)] for code,p in zip(district.ADM_CD,points)}
district_geo=geo(district,lambda r:{'id':str(r.ADM_CD),'name':str(r.ADM_NM),'date':str(r.BASE_DATE),'label':labels[str(r.ADM_CD)]},5)
district_geo['provenance']={'source_name':files['district'].name,'date':str(district.BASE_DATE.iloc[0]),'sha256':hashlib.sha256(files['district'].read_bytes()).hexdigest(),'matches_profile_analysis_boundary':True}
write('districts.json',district_geo)
print(json.dumps({'communities':len(records),'districts':len(district),'core_communities':sum(r['is_core'] for r in records),'hexes':len(hexes),'core_hexes':int(hexes.core_cell.sum()),'shared_id_and_geometry_verified':True,'bytes':sum(p.stat().st_size for p in out.glob('*.json'))}))
