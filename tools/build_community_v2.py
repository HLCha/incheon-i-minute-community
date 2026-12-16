"""원본을 보존하고 떨어진 작은 조각을 제외한 생활권과 행정동 인구를 만듭니다.

필요 라이브러리: geopandas, shapely, pandas, numpy, pyogrio.
아래 경로를 지정한 후 Python에서 바로 실행합니다.
"""
from pathlib import Path
import hashlib
import json
import math
import sqlite3
import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

# 1. 입력·저장 경로와 제외 기준입니다. 원본 파일은 변경하지 않습니다.
ROOT = Path(r"C:/Users/cha/OneDrive/SCPLAB/3.Research_Project/2025-2028_(KAIA)_DUT_b15m/WP1/2026_인천시 생활권 가이드라인 제작/1.분석결과")
SOURCE = ROOT / "툴킷_R/02_인구와면적/도보생활권_인구면적.gpkg"
POPULATION = Path(r"C:/Users/cha/OneDrive/문서/ChatGPT/DUT 데이터 분석/outputs/20261206_7개생활권_재분석/data/population_separate.gpkg")
CORE = ROOT / "3.핵심 생활권/01_GPKG/도보_핵심생활권.gpkg"
SETTINGS = ROOT / "2.커뮤니티별 거주인구 및 면적/03_Python/settings.json"
ADJUSTMENTS = ROOT / "2.커뮤니티별 거주인구 및 면적/03_Python/동일값_한번반영.csv"
OUTPUT = SOURCE.with_name(SOURCE.stem + "_v2.gpkg")
WEB = Path(r"C:/Users/cha/OneDrive/문서/ChatGPT/DUT 데이터 분석/outputs/incheon-i-minute-community-github/dist/data/analysis")
MIN_DISTANCE_M = 3000
MAX_PART_AREA_M2 = 150000
MAX_PART_SHARE = .05
CRS = 5179


def log(message):
    print(message, flush=True)


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf8")


def geometry_json(frame, props):
    features = []
    for row in frame.to_crs(4326).itertuples():
        features.append({"type": "Feature", "properties": props(row), "geometry": json.loads(shapely.to_geojson(row.geometry))})
    return {"type": "FeatureCollection", "features": features}


def population_fragments(population, regions, id_field):
    fragments = gpd.overlay(population[["gid", "p", "source_area", "geometry"]], regions[[id_field, "geometry"]], how="intersection", keep_geom_type=True)
    fragments["population"] = fragments.p * fragments.area / fragments.source_area
    return fragments


def main():
    cfg = json.loads(SETTINGS.read_text(encoding="utf-8-sig"))
    original = gpd.read_file(SOURCE, layer="community_profile").to_crs(CRS)
    original.comm_id = original.comm_id.astype(str)
    assert original.comm_id.is_unique and original.is_valid.all()
    original = original.set_index("comm_id", drop=False)
    old_web = json.loads((WEB / "profiles.json").read_text(encoding="utf8"))
    old_by_id = {c["id"]: c for c in old_web["communities"]}
    assert set(original.index) == set(old_by_id)
    assert all(abs(r.population_calc-old_by_id[id]["population"]) < 1e-6 for id,r in original.iterrows())

    # 2. 원본 다중폴리곤에서 가장 큰 연결 영역을 본체로 둡니다. 원본 좌표를 유지합니다.
    # 본체와 3km 이상 떨어지고 0.15㎢·생활권 면적 5% 이하인 조각만 제외합니다.
    # 이는 OD 오분류를 확정한 결과가 아니라 사용자 요청의 경계 정리 규칙입니다.
    kept, removed = [], []
    for id, row in original.iterrows():
        joined = row.geometry
        parts = sorted(shapely.get_parts(joined), key=lambda p:p.area, reverse=True)
        retained = [parts[0]]
        for i, part in enumerate(parts[1:], 1):
            distance = part.distance(parts[0])
            share = part.area/row.geometry.area
            if distance >= MIN_DISTANCE_M and part.area <= MAX_PART_AREA_M2 and share <= MAX_PART_SHARE:
                removed.append({"comm_id": id, "part": i, "distance_m": distance, "area_m2": part.area, "area_share": share, "geometry": part})
            else:
                retained.append(part)
        kept.append({"comm_id":id,"geometry":shapely.union_all(retained)})
    clean = gpd.GeoDataFrame(kept, crs=CRS)
    excluded = gpd.GeoDataFrame(removed, crs=CRS)
    assert clean.is_valid.all() and (clean.area > 0).all()
    log(f"경계 정리: {len(excluded)}개 조각 / {excluded.comm_id.nunique()}개 생활권")

    # 3. 기존과 같은 2024년 10월 100m 인구를 읽습니다. 비공개 인구는 기존 calc3 추정을 유지합니다.
    # 동구·중구에 중복된 동일 100m 셀은 기존 조정 CSV의 원자료 값만 한 번 차감합니다.
    pop = gpd.read_file(POPULATION, layer="pop_source100m").to_crs(CRS)
    pop["p"] = pop.calc3.astype(float)
    adjustments = pd.read_csv(ADJUSTMENTS)
    for gid, rows in adjustments.groupby("gid"):
        values = rows.source_equal_value.unique()
        assert len(values) == 1 and (pop.gid == gid).sum() == 1
        pop.loc[pop.gid == gid, "p"] -= float(values[0])
    assert pop.gid.is_unique and pop.p.ge(0).all() and pop.p.notna().all()
    pop["source_area"] = pop.area
    log("기존 인구와 원본 경계를 대조합니다.")
    baseline = population_fragments(pop, original.reset_index(drop=True), "comm_id")
    baseline_sums = baseline.groupby("comm_id").population.sum().reindex(original.index, fill_value=0)
    baseline_error = float(np.max(np.abs(baseline_sums-original.population_calc)))
    assert baseline_error < .001, f"기존 인구 재현 실패: 최대 {baseline_error}명"
    fragments = population_fragments(pop, clean, "comm_id")
    totals = fragments.groupby("comm_id").population.sum()
    clean["population_calc"] = clean.comm_id.map(totals).fillna(0)
    clean["area_km2"] = clean.area/1e6
    clean["population_density"] = clean.population_calc/clean.area_km2
    excluded_pop = population_fragments(pop, excluded, "comm_id").groupby("comm_id").population.sum()
    new_by_id = clean.set_index("comm_id")
    assert np.allclose(original.population_calc, new_by_id.loc[original.index].population_calc+original.index.map(excluded_pop).fillna(0), atol=.001)

    # 4. 동 전체 인구도 같은 인구 격자로 계산합니다. 주민등록 공표 인구와 혼용하지 않습니다.
    admin = gpd.read_file(cfg["admin"]["file"]).to_crs(CRS)
    admin = admin[["ADM_CD", "ADM_NM", "geometry"]].rename(columns={"ADM_CD":"admin_id", "ADM_NM":"admin_name"})
    admin.admin_id = admin.admin_id.astype(str)
    admin = admin.dissolve("admin_id", as_index=False, aggfunc="first")
    log("구성 행정동 인구와 동 전체 인구를 계산합니다.")
    admin_pop = population_fragments(pop, admin, "admin_id").groupby("admin_id").population.sum()
    admin["population_calc"] = admin.admin_id.map(admin_pop).fillna(0)
    admin["area_km2"] = admin.area/1e6
    # 두 경계의 교차 영역을 인구 격자로 나눕니다. 생활권 면적 비율을 인구 비율로 사용하지 않습니다.
    intersections = gpd.overlay(clean[["comm_id","geometry"]], admin[["admin_id","admin_name","geometry"]], how="intersection", keep_geom_type=True)
    intersections = intersections[intersections.area > .01].copy()
    intersections["overlap_area_m2"] = intersections.area
    cross = gpd.overlay(fragments[["comm_id","gid","p","source_area","geometry"]], admin[["admin_id","geometry"]], how="intersection", keep_geom_type=True)
    cross["population"] = cross.p*cross.area/cross.source_area
    group_pop = cross.groupby(["comm_id","admin_id"]).population.sum()
    intersections["included_population"] = [float(group_pop.get((r.comm_id,r.admin_id),0)) for r in intersections.itertuples()]
    intersections = intersections.dissolve(["comm_id","admin_id","admin_name"], as_index=False, aggfunc={"overlap_area_m2":"sum","included_population":"sum"})
    intersections["admin_population"] = intersections.admin_id.map(admin_pop).fillna(0)
    intersections["admin_population_share"] = np.where(intersections.admin_population>0,intersections.included_population/intersections.admin_population,np.nan)
    intersections["community_population_share"] = intersections.included_population/intersections.comm_id.map(new_by_id.population_calc).replace(0,np.nan)
    assert (intersections.admin_population_share.dropna() <= 1+1e-6).all()
    sum_in_admin = intersections.groupby("comm_id").included_population.sum()
    clean["outside_admin_population"] = clean.population_calc-clean.comm_id.map(sum_in_admin).fillna(0)
    log("행정동 인구 잔차: "+str(clean.outside_admin_population.min())+"; "+str(clean.loc[clean.outside_admin_population.lt(-.001),["comm_id","population_calc","outside_admin_population"]].head(8).to_dict("records")))
    assert clean.outside_admin_population.min() > -.01
    # 경계 연산의 0.01명 미만 수치 오차만 허용하며 원시 교차 인구는 보존합니다.
    clean["outside_admin_population"] = clean.outside_admin_population.clip(lower=0)
    # 경계의 작은 면적 조각과 인구가 없는 동도 GPKG에는 남깁니다.
    log("소속 원본 격자와 제외 경계를 대조합니다.")
    core = gpd.read_file(CORE,layer="walk_core_hex").to_crs(CRS)
    core.comm_id = core.comm_id.astype(str)
    lookup = clean.set_index("comm_id").geometry
    keep = np.array([lookup[r.comm_id].covers(r.geometry.representative_point()) for r in core.itertuples()])
    core_kept = core[keep].copy()
    core_removed = core[~keep].copy()
    check = core_kept.dissolve("comm_id").geometry
    assert all(check.loc[r.comm_id].symmetric_difference(r.geometry).area<.2 for r in clean.itertuples())
    n = core_kept.groupby("comm_id").size()
    cn = core_kept.groupby("comm_id").core_cell.sum()
    clean["hex_count"] = clean.comm_id.map(n).astype(int)
    clean["core_hex_count"] = clean.comm_id.map(cn).astype(int)
    clean["is_core"] = ((clean.core_hex_count>=3)&(clean.core_hex_count/clean.hex_count>=.5)).astype(int)
    log("v2 GPKG와 웹 자료를 저장합니다.")
    # 5. 원본은 보존하고 별도 v2에 저장합니다. 재실행은 이 스크립트가 만든 동일 경로만 교체합니다.
    if OUTPUT.exists():
        OUTPUT.unlink()
    for layer, frame in [("community_profile",clean),("community_hex",core_kept),("excluded_parts",excluded),("excluded_hex",core_removed),("admin_dong",admin),("admin_population_overlap",intersections)]:
        frame.to_file(OUTPUT,layer=layer,driver="GPKG",index=False)
    comparison = pd.DataFrame({"comm_id":original.index,"population_original":original.population_calc,"area_original_km2":original.area_km2})
    comparison["population_v2"] = comparison.comm_id.map(new_by_id.population_calc)
    comparison["area_v2_km2"] = comparison.comm_id.map(new_by_id.area_km2)
    comparison["population_removed"] = comparison.population_original-comparison.population_v2
    comparison["area_removed_km2"] = comparison.area_original_km2-comparison.area_v2_km2
    with sqlite3.connect(OUTPUT) as db:
        db.execute("CREATE TABLE before_after (fid INTEGER PRIMARY KEY AUTOINCREMENT, comm_id TEXT, population_original REAL, area_original_km2 REAL, population_v2 REAL, area_v2_km2 REAL, population_removed REAL, area_removed_km2 REAL)")
        db.executemany("INSERT INTO before_after (comm_id,population_original,area_original_km2,population_v2,area_v2_km2,population_removed,area_removed_km2) VALUES (?,?,?,?,?,?,?)",list(comparison.itertuples(index=False,name=None)))
        db.execute("INSERT INTO gpkg_contents(table_name,data_type,identifier,description,srs_id) VALUES ('before_after','attributes','before_after','원본과 v2 비교',NULL)")
    # GPKG를 다시 읽어 저장한 값과 경계를 검증합니다.
    saved = gpd.read_file(OUTPUT,layer="community_profile")
    assert np.allclose(saved.population_calc,clean.population_calc)
    assert all(a.equals(b) for a,b in zip(saved.geometry,clean.geometry))
    palette=["#8dbdb2","#d8b7cc","#b7acd2","#e5ca8e","#a5bad9","#c4ce9c","#dba995","#9fc6cc","#c7b6a6","#d9b6bc","#aabbac","#b9c6df"]
    bounds = clean.to_crs(4326).bounds.to_numpy()
    rows=[]
    for i,r in enumerate(clean.itertuples()):
        item=dict(old_by_id[r.comm_id])
        item.update(name="생활권 "+r.comm_id,population=float(r.population_calc),area=float(r.area_km2),density=float(r.population_density),n=int(r.hex_count),core_n=int(r.core_hex_count),core_share=float(r.core_hex_count/r.hex_count),is_core=int(r.is_core),bounds=bounds[i].tolist(),color=palette[int(r.comm_id)%len(palette)],outside_admin_population=float(r.outside_admin_population))
        memberships=intersections[intersections.comm_id==r.comm_id].sort_values("included_population",ascending=False)
        item["admins"]=[{"id":a.admin_id,"name":a.admin_name,"population":float(a.included_population),"total_population":float(a.admin_population),"share":float(a.admin_population_share) if pd.notna(a.admin_population_share) else None} for a in memberships.itertuples()]
        # 새 경계의 면적과 인구에 맞춰 표시 구간을 다시 계산합니다.
        area_labels=["0.1㎢ 미만","0.1~0.5㎢ 미만","0.5~1㎢ 미만","1~2㎢ 미만","2~5㎢ 미만","5㎢ 이상"]
        item["area_band"]=area_labels[int(np.searchsorted([.1,.5,1,2,5],r.area_km2,side="right"))]
        pop_index=0 if r.population_calc==0 else int(np.searchsorted(cfg["population_breaks"],r.population_calc,side="right"))+1
        item["pop_band"]=old_web["legends"]["population"][pop_index]["value"]
        # 면적 기준 대표 동·기존 전체 포함률은 새 화면 자료에서 제거합니다.
        for key in ["admin_share","admin_coverage","admin_type","median_distance","mean_distance","radius"]:
            item.pop(key,None)
        rows.append(item)
    changed=sorted(excluded.comm_id.unique(),key=int)
    report={"source":SOURCE.name,"output":OUTPUT.name,"rule":{"minimum_main_part_distance_m":MIN_DISTANCE_M,"maximum_part_area_m2":MAX_PART_AREA_M2,"maximum_part_community_area_share":MAX_PART_SHARE},"excluded_parts":len(excluded),"excluded_hexes":len(core_removed),"affected_communities":len(changed),"affected_ids":changed,"removed_population":float(comparison.population_removed.sum()),"removed_area_km2":float(comparison.area_removed_km2.sum()),"baseline_population_max_error":baseline_error,"core_classification_changes":sum(r['is_core']!=old_by_id[r['id']]['is_core'] for r in rows),"source_sha256":hashlib.sha256(SOURCE.read_bytes()).hexdigest(),"population_month":"202410","admin_date":"20250630","population_method":"100m calc3, same-value duplicate correction, uniform within each source cell; same basis for admin denominator","is_od_reanalysis":False,"output_sha256":hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),"all_1257_population_and_admin_sums_verified":True,"original_restored_from_kept_and_excluded":True}
    for item in rows:
        assert abs(item["population"]-sum(d["population"] for d in item["admins"])-item["outside_admin_population"])<.01
    for r in clean.itertuples():
        pieces=excluded[excluded.comm_id==r.comm_id].geometry
        restored=r.geometry.union(pieces.union_all()) if len(pieces) else r.geometry
        assert restored.symmetric_difference(original.loc[r.comm_id].geometry).area<.001
    old_web["communities"]=rows
    old_web["totals"]={"communities":len(rows),"population":float(clean.population_calc.sum()),"area":float(clean.area_km2.sum()),"grids":len(core_kept),"core":int(clean.is_core.sum())}
    old_web["comparison"]={"community_count":len(clean),"admin_count":len(admin),"community_median_area":float(clean.area_km2.median()),"admin_median_area":float(admin.area_km2.median()),"community_median_population":float(clean.population_calc.median()),"admin_median_population":float(admin.population_calc.median())}
    old_web["provenance"]=report
    write_json(WEB/"profiles_v2.json",old_web)
    geo=geometry_json(clean,lambda r:{"id":r.comm_id})
    write_json(WEB/"communities_v2.json",geo)
    write_json(WEB/"core_hex_v2.json",geometry_json(core_kept,lambda r:{"id":r.comm_id}))
    write_json(OUTPUT.with_suffix(".validation.json"),report)
    write_json(WEB/"community_v2_validation.json",report)
    log(json.dumps(report,ensure_ascii=False))


if __name__ == "__main__":
    main()
