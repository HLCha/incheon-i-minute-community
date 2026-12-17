"""v2 경계를 기준으로 사각 격자 표현과 시간 비교용 소속 격자를 복구합니다."""
from pathlib import Path
import json
import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

ROOT=Path(r'C:/Users/cha/OneDrive/SCPLAB/3.Research_Project/2025-2028_(KAIA)_DUT_b15m/WP1/2026_인천시 생활권 가이드라인 제작/1.분석결과')
WEB=Path(__file__).resolve().parents[1]/'dist/data/analysis'
SIZE=250


def write(path,data):path.write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':')),encoding='utf8')


def main():
    grids=gpd.read_file(ROOT/'1.커뮤니티 분석/시간범위별_격자_인구행정동_v2.gpkg',layer='grid_population').to_crs(5179)
    full=gpd.read_file(ROOT/'툴킷_R/02_인구와면적/도보생활권_인구면적_v2.gpkg',layer='community_hex').to_crs(5179)
    base=gpd.GeoDataFrame(pd.concat([grids[['cell','geometry']],full[['cell','geometry']]],ignore_index=True),crs=5179).drop_duplicates('cell').reset_index(drop=True)
    positions=dict(zip(base.cell,base.index))
    # 원본 육각 격자와 겹치는 250m 정방 격자만 만듭니다.
    tiles=set()
    for a,b,c,d in base.bounds.to_numpy():
        tiles.update((x,y)for x in range(int(a//SIZE),int(c//SIZE)+1)for y in range(int(b//SIZE),int(d//SIZE)+1))
    squares=np.array([shapely.box(x*SIZE,y*SIZE,(x+1)*SIZE,(y+1)*SIZE)for x,y in sorted(tiles)],dtype=object)
    sq,he=shapely.STRtree(base.geometry.to_numpy()).query(squares,predicate='intersects')
    areas=shapely.area(shapely.intersection(squares[sq],base.geometry.to_numpy()[he]))
    ids=areas>.001;sq,he,areas=sq[ids],he[ids],areas[ids]
    keys=[p.name.removesuffix('_profiles_v2.json')for p in WEB.glob('*_profiles_v2.json')]+['all']
    for key in keys:
        if key=='all':
            members=full[['cell','comm_id']].copy()
        else:
            source=gpd.read_file(ROOT/'1.커뮤니티 분석'/(key+'.gpkg')).to_crs(5179)
            source['comm_id']=source.comm.astype(int).astype(str)
            clean=gpd.read_file(WEB/(key+'_geometry_v2.json')).to_crs(5179).set_index('id').geometry
            keep=[clean[str(r.comm_id)].covers(r.geometry.representative_point())for r in source.itertuples()]
            members=source.loc[keep,['cell','comm_id']].copy()
            # UI의 시간 비교도 제외된 작은 조각을 빼고 비교합니다.
            index=dict(zip(grids.cell,grids.i.astype(int)))
            assignments=[None]*len(grids)
            for r in members.itertuples():assignments[index[r.cell]]=str(r.comm_id)
            path=WEB/(key+'_profiles_v2.json');data=json.loads(path.read_text(encoding='utf8'))
            data['assignments']=assignments
            assert {c['id']:c['n']for c in data['communities']}==pd.Series([v for v in assignments if v is not None]).value_counts().to_dict()
            write(path,data)
        assigned=np.full(len(base),None,dtype=object)
        for r in members.itertuples():assigned[positions[r.cell]]=str(r.comm_id)
        good=pd.notna(assigned[he])
        cross=pd.DataFrame({'square':sq[good],'id':assigned[he[good]],'area':areas[good]})
        cross=cross.groupby(['square','id'],as_index=False).area.sum().sort_values(['square','area','id'],ascending=[True,False,True]).drop_duplicates('square')
        features=[]
        for id,rows in cross.groupby('id'):
            geom=shapely.coverage_union_all(squares[rows.square.to_numpy()])
            geo=gpd.GeoSeries([geom],crs=5179).to_crs(4326).iloc[0]
            features.append({'type':'Feature','properties':{'id':id},'geometry':json.loads(shapely.to_geojson(geo))})
        assert {f['properties']['id']for f in features}<=set(members.comm_id.astype(str))
        write(WEB/(key+'_square_v2.json'),{'type':'FeatureCollection','features':features,'provenance':{'grid_size_m':SIZE,'crs':5179,'assignment':'maximum intersected area of retained source cells; display only'}})
        print(key,len(features),flush=True)


if __name__=='__main__':main()
