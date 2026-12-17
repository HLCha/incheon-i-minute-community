"""기존 21개 조건 지도를 복구하고 각 경계의 인구·행정동 통계를 계산합니다."""
from pathlib import Path
import hashlib,json,sqlite3
import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

# 입력과 저장 경로입니다. 원본은 보존하며 별도 v2 GPKG로 저장합니다.
ROOT=Path(r'C:/Users/cha/OneDrive/SCPLAB/3.Research_Project/2025-2028_(KAIA)_DUT_b15m/WP1/2026_인천시 생활권 가이드라인 제작/1.분석결과')
SOURCES=ROOT/'1.커뮤니티 분석'
POPULATION=Path(r'C:/Users/cha/OneDrive/문서/ChatGPT/DUT 데이터 분석/outputs/20261206_7개생활권_재분석/data/population_separate.gpkg')
ADMIN=ROOT/'툴킷_R/02_인구와면적/도보생활권_인구면적_v2.gpkg'
ADJUSTMENTS=ROOT/'2.커뮤니티별 거주인구 및 면적/03_Python/동일값_한번반영.csv'
WEB=Path(r'C:/Users/cha/OneDrive/문서/ChatGPT/DUT 데이터 분석/outputs/incheon-i-minute-community-github/dist/data')
OUTPUT=SOURCES/'시간범위별_생활권_v2.gpkg'
CACHE=SOURCES/'시간범위별_격자_인구행정동_v2.gpkg'


def log(s):print(s,flush=True)
def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,allow_nan=False,separators=(',',':')),encoding='utf8')
def geometry(g):
    return json.loads(g[['comm_id','geometry']].rename(columns={'comm_id':'id'}).to_crs(4326).to_json(drop_id=True))


def main():
    templates=json.loads((WEB/'analysis/profiles_v2.json').read_text(encoding='utf8'))
    manifest=json.loads((WEB/'manifest.json').read_text(encoding='utf8'))
    # 원본 격자·조건별 배정을 읽고 웹 격자의 위치와 대조합니다. 번호로 다른 생활권을 조인하지 않습니다.
    sources={m['key']:gpd.read_file(SOURCES/(m['key']+'.gpkg')).to_crs(5179) for m in manifest}
    raw=gpd.GeoDataFrame(pd.concat(sources.values(),ignore_index=True),crs=5179).drop_duplicates('cell').reset_index(drop=True)
    grid=gpd.read_file(WEB/'grid.json').to_crs(5179)
    match=gpd.sjoin_nearest(grid.set_geometry(grid.geometry.centroid),raw.set_geometry(raw.geometry.centroid)[['cell','geometry']],distance_col='dist')
    assert len(match)==len(grid) and (match['dist']<1).all() and match.cell.is_unique
    index_by_cell=dict(zip(match.cell,match.i.astype(int)))
    raw['i']=raw.cell.map(index_by_cell);assert raw.i.notna().all() and len(raw)==len(grid)
    raw=raw[['i','cell','geometry']].sort_values('i').reset_index(drop=True)
    admin=gpd.read_file(ADMIN,layer='admin_dong').to_crs(5179)
    # 같은 100m 인구와 중복 조정을 사용하고 격자별 계산 결과를 저장합니다.
    if CACHE.exists():
        stats=gpd.read_file(CACHE,layer='grid_population').set_index('i')
        with sqlite3.connect(CACHE) as db:parts=pd.read_sql_query('select * from grid_admin_population',db)
        assert set(stats.index)==set(raw.i)
    else:
        log('원본 100m 인구로 공통 격자 통계를 계산합니다.')
        pop=gpd.read_file(POPULATION,layer='pop_source100m').to_crs(5179)
        pop['p']=pop.calc3.astype(float)
        for gid,rows in pd.read_csv(ADJUSTMENTS).groupby('gid'):
            pop.loc[pop.gid==gid,'p']-=float(rows.source_equal_value.iloc[0])
        pop['source_area']=pop.area
        f=gpd.overlay(raw[['i','geometry']],pop[['p','source_area','geometry']],how='intersection',keep_geom_type=True)
        f['population']=f.p*f.area/f.source_area
        stats=raw.copy();stats['population']=stats.i.map(f.groupby('i').population.sum()).fillna(0);stats['area_m2']=stats.area
        log('격자 안의 행정동별 인구를 계산합니다.')
        cross=gpd.overlay(f[['i','p','source_area','geometry']],admin[['admin_id','geometry']],how='intersection',keep_geom_type=True)
        cross['population']=cross.p*cross.area/cross.source_area
        parts=cross.groupby(['i','admin_id'],as_index=False).population.sum()
        # 인구 0인 교차 영역도 행정동 이름을 검색할 수 있도록 남깁니다.
        boundary=gpd.overlay(raw[['i','geometry']],admin[['admin_id','geometry']],how='intersection',keep_geom_type=True)
        parts=boundary[['i','admin_id']].drop_duplicates().merge(parts,how='left',on=['i','admin_id']).fillna({'population':0})
        stats.to_file(CACHE,layer='grid_population',driver='GPKG',index=False)
        with sqlite3.connect(CACHE) as db:parts.to_sql('grid_admin_population',db,index=False)
        stats=stats.set_index('i')
    admin=admin.set_index('admin_id',drop=False)
    admin.index=admin.index.astype(str);parts.admin_id=parts.admin_id.astype(str)
    if OUTPUT.exists():OUTPUT.unlink()
    excluded_all=[];verification=[];all_admin=[]
    for m in manifest:
        key=m['key'];log(key+' 복구·검증')
        original=json.loads((WEB/(key+'.json')).read_text(encoding='utf8'))
        members=sources[key][['cell','comm','geometry']].copy();members['i']=members.cell.map(index_by_cell);members['comm_id']=members.comm.astype(int).astype(str)
        assert all(original['assignments'][int(r.i)]==int(r.comm) for r in members.itertuples())
        # 이전에 승인한 기준과 동일하게 본체에서 3km 이상 떨어진 작은 조각만 제외합니다.
        regions=members[['comm_id','geometry']].dissolve('comm_id',as_index=False)
        for index,r in regions.iterrows():
            shapes=sorted(shapely.get_parts(r.geometry),key=lambda x:x.area,reverse=True);kept=[shapes[0]]
            for p in shapes[1:]:
                if p.distance(shapes[0])>=3000 and p.area<=150000 and p.area/r.geometry.area<=.05:
                    excluded_all.append({'key':key,'comm_id':r.comm_id,'geometry':p})
                else:kept.append(p)
            regions.at[index,'geometry']=shapely.union_all(kept)
        shapes=regions.set_index('comm_id').geometry
        mask=[shapes[r.comm_id].covers(r.geometry.representative_point()) for r in members.itertuples()]
        members=members[mask].copy()
        membership=members[['i','comm_id']].merge(parts,on='i')
        pop_by_admin=membership.groupby(['comm_id','admin_id'],as_index=False).population.sum()
        populations=members.assign(population=members.i.map(stats.population)).groupby('comm_id').population.sum()
        grid_counts=members.groupby('comm_id').size()
        old_by_id={str(c['id']):c for c in original['communities']}
        rows=[];bounds=regions.to_crs(4326).bounds.to_numpy()
        for j,r in enumerate(regions.itertuples()):
            id=r.comm_id;area=r.geometry.area/1e6;p=float(populations[id]);old=old_by_id[id]
            pp=pop_by_admin[pop_by_admin.comm_id==id].sort_values('population',ascending=False)
            admins=[{'id':v.admin_id,'name':str(admin.loc[v.admin_id].admin_name),'population':float(v.population),'total_population':float(admin.loc[v.admin_id].population_calc),'share':float(v.population/admin.loc[v.admin_id].population_calc) if admin.loc[v.admin_id].population_calc>0 else None} for v in pp.itertuples()]
            outside=p-sum(a['population']for a in admins);assert outside>-.02
            pop_i=0 if p==0 else int(np.searchsorted([1000,2000,3000,4000,5000,6000,7000,8000,9000,10000,20000,30000,50000,100000],p,side='right'))+1
            area_i=int(np.searchsorted([.1,.5,1,2,5],area,side='right'))
            rows.append({'id':id,'name':'생활권 '+id,'population':p,'area':area,'density':p/area,'color':old['color'],'n':int(grid_counts[id]),'admins':admins,'outside_admin_population':max(0,outside),'bounds':bounds[j].tolist(),'pop_band':templates['legends']['population'][pop_i]['value'],'area_band':templates['legends']['area'][area_i]['value']})
        assert len(rows)==len(original['communities'])
        for c in rows:
            for a in c['admins']:
                assert a['share'] is None or 0<=a['share']<=1.000001
                all_admin.append((key,c['id'],a['id'],a['name'],a['population'],a['total_population'],a['share']))
        assert abs(sum(c['population']for c in rows)-members.i.map(stats.population).sum())<1e-6
        regions['population_calc']=regions.comm_id.map(populations);regions['area_km2']=regions.area/1e6
        regions['population_density']=regions.population_calc/regions.area_km2
        regions.to_file(OUTPUT,layer=key,driver='GPKG',index=False)
        comparison=dict(templates['comparison']);comparison.update(community_count=len(rows),community_median_area=float(np.median([c['area']for c in rows])),community_median_population=float(np.median([c['population']for c in rows])))
        result={'communities':rows,'legends':templates['legends'],'comparison':comparison,'totals':{'communities':len(rows),'population':sum(c['population']for c in rows),'area':sum(c['area']for c in rows),'grids':len(members)},'provenance':{'source':key+'.gpkg','scenario':m['scenario'],'period':m['period'],'geometry_id_join':False,'source_sha256':hashlib.sha256((SOURCES/(key+'.gpkg')).read_bytes()).hexdigest(),'population_month':'202410','admin_date':'20250630','distance_scenarios_not_observed_modes':True}}
        assignments=[None]*len(grid)
        for r in members.itertuples():assignments[int(r.i)]=str(r.comm_id)
        result['assignments']=assignments
        write(WEB/'analysis'/(key+'_profiles_v2.json'),result)
        write(WEB/'analysis'/(key+'_geometry_v2.json'),geometry(regions))
        verification.append({'key':key,'communities':len(rows),'original_grids':len(sources[key]),'kept_grids':len(members),'population':result['totals']['population']})
    with sqlite3.connect(OUTPUT) as db:
        db.execute('CREATE TABLE community_admin_population (fid INTEGER PRIMARY KEY AUTOINCREMENT, condition_key TEXT, comm_id TEXT, admin_id TEXT, admin_name TEXT, included_population REAL, admin_population REAL, admin_population_share REAL)')
        db.executemany('INSERT INTO community_admin_population(condition_key,comm_id,admin_id,admin_name,included_population,admin_population,admin_population_share) VALUES (?,?,?,?,?,?,?)',all_admin)
        db.execute("INSERT INTO gpkg_contents(table_name,data_type,identifier,description,srs_id) VALUES ('community_admin_population','attributes','community_admin_population','조건별 행정동 인구 구성',NULL)")
    if excluded_all:gpd.GeoDataFrame(excluded_all,crs=5179).to_file(OUTPUT,layer='excluded_parts',driver='GPKG',index=False)
    write(OUTPUT.with_suffix('.validation.json'),{'conditions':verification,'excluded_parts':len(excluded_all),'rule':'distance >=3000m, area<=150000m2, share<=0.05','population_basis':'same corrected 100m calc3 source; exact source grids; administrative denominators from verified v2','scope_icon':'distance scenarios, not a reclassification of observed travel mode'})
    log('21개 조건 복구 완료')


if __name__=='__main__':main()
