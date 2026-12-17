"""행정동 공식 영문명과 시설명 로마자 표기를 별도 UI 자료로 만듭니다.

필요 라이브러리: beautifulsoup4, hangul-romanize==0.1.0.
원본 지명·시설명·통계 파일은 변경하지 않습니다.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse,parse_qs,urljoin
from urllib.request import urlopen
import json,re
from bs4 import BeautifulSoup
from hangul_romanize import Transliter
from hangul_romanize.rule import academic

WEB=Path(__file__).resolve().parents[1]/'dist/data/analysis'
URL='https://www.incheon.go.kr/culture/CU060102?dicaryClCode=DICARY_CL_CODE_1'


def normalize(s):return re.sub(r'\s+','',s).replace('·','.').replace('ㆍ','.')


def page(url):
    soup=BeautifulSoup(urlopen(url,timeout=30).read(),'html.parser')
    rows=[]
    for row in soup.select('table tr'):
        values=[c.get_text(' ',strip=True)for c in row.find_all('td')]
        if len(values)>=4 and values[1].startswith('행정구역'):rows.append((values[2],values[3]))
    return soup,rows


def main():
    soup,rows=page(URL)
    pages={urljoin(URL,a['href'])for a in soup.select('a[href]')if 'curPage='in a['href']and 'dicaryClCode='in a['href']}
    last=max(int(parse_qs(urlparse(u).query)['curPage'][0])for u in pages)
    with ThreadPoolExecutor(max_workers=4)as pool:
        for _,more in pool.map(page,[URL+'&curPage='+str(i)for i in range(2,last+1)]):rows.extend(more)
    official={normalize(k):v for k,v in rows if k and v}
    districts=json.loads((WEB/'districts.json').read_text(encoding='utf8'))
    required={f['properties']['name']for f in districts['features']}
    # 신설 행정동은 같은 공식 사전의 지명 어간과 대조해 보완합니다.
    reviewed={'개항동':'Gaehang-dong','아라동':'Ara-dong','마전동':'Majeon-dong','영종2동':'Yeongjong 2-dong','송도5동':'Songdo 5-dong'}
    print('개별 대조:',[name for name in sorted(required) if normalize(name)not in official and not any(re.sub(r'[\d.]+','',k)==re.sub(r'[\d.]+','',normalize(name))for k in official)])
    names={};origins={}
    for name in sorted(required):
        key=normalize(name)
        if key in official:en=official[key];origin='Incheon foreign-language dictionary'
        elif name in reviewed:en=reviewed[name];origin='Reviewed district-name stem'
        else:
            # 숫자 분동은 공식 표기사전의 같은 어간을 사용합니다.
            base=re.sub(r'[\d.]+','',key)
            peers=[(k,v)for k,v in official.items()if re.sub(r'[\d.]+','',k)==base]
            assert peers, '영문 이름 대조 필요: '+name
            digits=re.search(r'[\d.]+',key)
            en=re.sub(r'\d+(?:[·.,]\d+)*',digits[0].replace('.','·'),peers[0][1],count=1) if digits else peers[0][1]
            origin='Official district-name stem'
        assert not re.search('[가-힣ㄱ-ㅣ]',en),(name,en)
        names[name]=en;names[key]=en;origins[name]=origin
    # 표기에 쓰인 점 구분의 변형도 같은 이름으로 처리합니다.
    for k,v in list(names.items()):names[k.replace('·','.')]=v;names[k.replace('.','·')]=v
    romanizer=Transliter(academic)
    jamo=dict(zip('ㄱㄲㄳㄴㄵㄶㄷㄸㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅃㅄㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', ['g','kk','gs','n','nj','nh','d','tt','r','rg','rm','rb','rs','rt','rp','rh','m','b','pp','bs','s','ss','ng','j','jj','ch','k','t','p','h']))
    points=json.loads((WEB/'poi_points.json').read_text(encoding='utf8'))['features']
    for f in points:
        name=f['properties']['name']
        if name in names or not re.search('[가-힣ㄱ-ㅣ]',name):continue
        en=romanizer.translit(name)
        en=''.join(jamo.get(c,c)for c in en)
        # 원문에 있는 띄어쓰기와 기존 영문 상호는 유지합니다. 등록 영문 상호를 추정하지 않습니다.
        en=' '.join(w[0].upper()+w[1:]if w else w for w in en.split(' '))
        assert not re.search('[가-힣ㄱ-ㅣ]',en),(name,en)
        names[name]=en;names[name.strip()]=en.strip()
    data={'names':names,'provenance':{'administrative_name_source':URL,'districts':len(required),'district_sources':origins,'poi_names':'Romanization, not an asserted registered English business name','original_data_modified':False}}
    (WEB/'names_en.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print('행정동',len(required),'개, 명칭',len(names),'개 영문 표기 저장')
    print('보완:',{k:v for k,v in origins.items()if v!='Incheon foreign-language dictionary'})


if __name__=='__main__':main()
