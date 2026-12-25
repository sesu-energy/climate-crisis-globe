/* Climate Crisis Globe: the sights. Fifty places outside the capitals that many people travel to see: bridges, falls, peaks, glaciers, reefs, dunes
   and a few streets. Each has a game that suits it, a board of its own and a trophy of its own, like the other places of the arcade. The owner of
   the site read the list as a table before it was put in. Made by a program from that table: do not edit by hand.
   The points were looked up on OpenStreetMap (Photon and Overpass, December 2026). Like the rest of the list, none stands at a place of worship
   or of remembrance, and none at a palace; each point is 100 m or more from every place of worship, burial ground, tomb and war memorial that
   the map shows. Where the best-known spot of a sight did not allow that, a point nearby was taken (Venice, Santorini, Maafushi), and a sight
   that is itself such a place is not in the list at all.
   A row: id | game | skin, or the symbol of a landmark game | name | lon | lat | other words to find it by. */
const ARC_SIGHTS = [
  "s-kr-seongsan-ilchulbong|climb|stairs|Seongsan Ilchulbong, Jeju|126.94082|33.45889|성산일출봉 성산 일출봉 제주 제주도 한국 seongsan ilchulbong sunrise peak jeju korea 오르기 등반 climb",
  "s-kr-gwangan-bridge|arch|steel|Gwangan Bridge, Busan|129.12839|35.14569|광안대교 광안리 부산 한국 gwangan gwangalli diamond bridge busan korea 아치 비행 arch",
  "s-jp-lake-kawaguchi|pond||Lake Kawaguchi (Mount Fuji view)|138.74654|35.52329|가와구치호 가와구치코 후지산 야마나시 일본 lake kawaguchi kawaguchiko mount fuji yamanashi japan 낚시 찌낚시 fishing angler",
  "s-jp-dotonbori|ramen||Dotonbori, Osaka|135.50130|34.66907|도톤보리 에비스바시 에비스 다리 오사카 일본 dotonbori ebisubashi osaka japan 라멘 ramen",
  "s-cn-oriental-pearl-tower|stack|tower|Oriental Pearl Tower, Shanghai|121.49526|31.24195|동방명주 동방명주탑 푸동 상하이 중국 oriental pearl tower pudong shanghai china 쌓기 탑쌓기 stack",
  "s-cn-great-wall-jinshanling|climb|stairs|Great Wall at Jinshanling|117.23228|40.67694|만리장성 진산링 금산령 허베이 중국 great wall jinshanling hebei china 오르기 등반 climb",
  "s-hk-victoria-harbour|metro|boat|Victoria Harbour, Hong Kong|114.16799|22.29355|빅토리아 하버 빅토리아 항구 침사추이 홍콩 victoria harbour tsim sha tsui hong kong 열차 metro train 배 유람선 ferry boat",
  "s-vn-ha-long-bay|fish||Ha Long Bay|107.06828|20.90844|하롱베이 하롱만 꽝닌 베트남 ha long bay halong quang ninh vietnam 낚시 바다낚시 fishing",
  "s-id-tegallalang-terraces|grid|grid|Tegallalang Rice Terraces, Bali|115.27946|-8.43358|뜨갈랄랑 계단식 논 우붓 발리 인도네시아 tegallalang rice terraces ubud bali indonesia 전력망 회로 잇기 power grid",
  "s-mv-maafushi|fish||Maafushi, Maldives|73.49117|3.94547|마푸시 마푸시섬 몰디브 maafushi maldives 낚시 바다낚시 fishing",
  "s-in-gateway-of-india|arch|stone|Gateway of India, Mumbai|72.83457|18.92197|게이트웨이 오브 인디아 인도문 뭄바이 인도 gateway of india mumbai india 아치 비행 arch",
  "s-ae-burj-khalifa|stack|tower|Burj Khalifa, Dubai|55.27413|25.19703|부르즈 할리파 부르즈 칼리파 두바이 아랍에미리트 burj khalifa dubai uae united arab emirates 쌓기 탑쌓기 stack",
  "s-tr-goreme-cappadocia|arch|stone|Goreme, Cappadocia|34.83105|38.63980|괴레메 카파도키아 열기구 튀르키예 터키 goreme cappadocia balloon turkey turkiye 아치 비행 arch",
  "s-jo-wadi-rum|arch|red|Wadi Rum|35.44923|29.46873|와디 럼 와디럼 요르단 wadi rum um frouth rock bridge jordan 아치 비행 arch",
  "s-ru-lake-baikal|fish||Lake Baikal, Listvyanka|104.86058|51.85693|바이칼호 바이칼 호수 리스트뱐카 이르쿠츠크 러시아 lake baikal listvyanka irkutsk russia 낚시 바다낚시 fishing",
  "s-ch-matterhorn|climb|tower|Matterhorn|7.65860|45.97643|마터호른 체르마트 스위스 이탈리아 matterhorn cervino zermatt switzerland italy 오르기 등반 climb",
  "s-fr-mer-de-glace|metro|metro|Mer de Glace, Chamonix|6.91742|45.93173|메르 드 글라스 몽탕베르 샤모니 몽블랑 프랑스 mer de glace montenvers chamonix mont blanc france 열차 metro train",
  "s-it-punta-della-dogana|metro|boat|Punta della Dogana, Venice|12.33709|45.43095|베네치아 베니스 푼타 델라 도가나 이탈리아 venice venezia punta della dogana italy 열차 metro train 배 유람선 ferry boat",
  "s-es-plaza-de-espana-seville|rhythm|row|Plaza de Espana, Seville|-5.98690|37.37709|스페인 광장 세비야 스페인 plaza de espana seville sevilla spain 리듬 박자 rhythm",
  "s-gb-giants-causeway|hop|columns|Giant's Causeway|-6.51155|55.24075|자이언츠 코즈웨이 북아일랜드 영국 giants causeway northern ireland united kingdom uk 건너뛰기 건너기 hop 돌기둥 주상절리 columns",
  "s-gb-loch-ness|pond||Loch Ness|-4.44199|57.32411|네스호 네스 호수 어쿼트성 스코틀랜드 영국 loch ness urquhart scotland united kingdom uk 낚시 찌낚시 fishing angler",
  "s-nl-kinderdijk-windmills|bike||Kinderdijk Windmills|4.63997|51.88338|킨더다이크 풍차 네덜란드 kinderdijk windmills netherlands holland 자전거 bicycle bike",
  "s-gr-fira-old-port|climb|stairs|Fira Old Port, Santorini|25.42898|36.41966|산토리니 피라 옛 항구 그리스 santorini fira thira old port greece 오르기 등반 climb",
  "s-is-jokulsarlon|hop|ice|Jokulsarlon|-16.18027|64.04789|요쿨살론 빙하 석호 아이슬란드 jokulsarlon glacier lagoon iceland 건너뛰기 건너기 hop 얼음 빙하 ice",
  "s-no-preikestolen|climb|tower|Preikestolen|6.18859|58.98628|프레이케스톨렌 펄핏 록 뤼세피오르 노르웨이 preikestolen pulpit rock lysefjord norway 오르기 등반 climb",
  "s-zm-victoria-falls-bridge|arch|steel|Victoria Falls Bridge|25.85715|-17.92829|빅토리아 폭포 다리 리빙스턴 잠비아 짐바브웨 victoria falls bridge livingstone zambia zimbabwe 아치 비행 arch",
  "s-tz-uhuru-peak|climb|tower|Uhuru Peak, Kilimanjaro|37.35400|-3.07641|킬리만자로 우후루 피크 우후루 봉 탄자니아 kilimanjaro uhuru peak tanzania 오르기 등반 climb",
  "s-ma-erg-chebbi|rhythm|drum|Erg Chebbi, Merzouga|-3.97078|31.13824|에르그 셰비 메르주가 사하라 사막 모로코 erg chebbi merzouga sahara desert morocco 리듬 박자 rhythm",
  "s-mg-avenue-of-the-baobabs|hop|crossing|Avenue of the Baobabs|44.41927|-20.25033|바오밥 거리 바오밥나무 모론다바 마다가스카르 avenue of the baobabs morondava madagascar 건너뛰기 건너기 hop",
  "s-za-table-mountain|metro|cable|Table Mountain, Cape Town|18.40296|-33.95735|테이블 마운틴 케이프타운 남아프리카공화국 남아공 table mountain cape town south africa 열차 metro train 케이블카 cable car",
  "s-eg-aswan-high-dam|grid|grid|Aswan High Dam|32.87490|23.97041|아스완 하이 댐 아스완 댐 나일강 이집트 aswan high dam nile egypt 전력망 회로 잇기 power grid",
  "s-us-golden-gate-bridge|arch|red|Golden Gate Bridge|-122.47838|37.81829|금문교 골든게이트 샌프란시스코 미국 golden gate bridge san francisco usa united states 아치 비행 arch",
  "s-us-mather-point|arch|stone|Mather Point, Grand Canyon|-112.10795|36.06165|그랜드 캐니언 그랜드캐니언 매더 포인트 애리조나 미국 grand canyon mather point arizona usa united states 아치 비행 arch",
  "s-us-old-faithful|rhythm|row|Old Faithful, Yellowstone|-110.82815|44.46046|올드 페이스풀 간헐천 옐로스톤 와이오밍 미국 old faithful geyser yellowstone wyoming usa united states 리듬 박자 rhythm",
  "s-us-griffith-observatory|orbit|dome|Griffith Observatory, Los Angeles|-118.30029|34.11822|그리피스 천문대 로스앤젤레스 LA 미국 griffith observatory los angeles usa united states 인베이더 invaders",
  "s-us-hoover-dam|grid|grid|Hoover Dam|-114.73749|36.01572|후버 댐 후버댐 네바다 애리조나 미국 hoover dam nevada arizona lake mead usa united states 전력망 회로 잇기 power grid",
  "s-ca-horseshoe-falls|metro|boat|Horseshoe Falls, Niagara|-79.07506|43.07725|나이아가라 폭포 호스슈 폭포 온타리오 캐나다 niagara falls horseshoe falls ontario canada 열차 metro train 배 유람선 ferry boat",
  "s-ca-athabasca-glacier|hop|ice|Athabasca Glacier|-117.24522|52.19541|애서배스카 빙하 컬럼비아 빙원 재스퍼 캐나다 athabasca glacier columbia icefield jasper canada 건너뛰기 건너기 hop 얼음 빙하 ice",
  "s-mx-el-arco|arch|stone|El Arco, Cabo San Lucas|-109.89456|22.87602|엘 아르코 카보 산 루카스 로스카보스 멕시코 el arco cabo san lucas los cabos mexico 아치 비행 arch",
  "s-br-meeting-of-waters|fish||Meeting of Waters, Manaus|-59.89273|-3.11885|두 강이 만나는 곳 아마존 아마존강 마나우스 브라질 meeting of waters encontro das aguas amazon manaus brazil 낚시 바다낚시 fishing",
  "s-br-sugarloaf-mountain|metro|cable|Sugarloaf Mountain, Rio de Janeiro|-43.15616|-22.94949|슈가로프 빵산 팡지아수카르 리우데자네이루 브라질 sugarloaf pao de acucar rio de janeiro brazil 열차 metro train 케이블카 cable car",
  "s-ar-devils-throat|hop|salmon|Devil's Throat, Iguazu Falls|-54.43634|-25.69559|이구아수 폭포 악마의 목구멍 아르헨티나 브라질 iguazu iguacu falls devils throat garganta del diablo argentina brazil 건너뛰기 건너기 hop",
  "s-ec-puerto-ayora|rhythm|row|Puerto Ayora, Galapagos|-90.30377|-0.74195|갈라파고스 푸에르토 아요라 산타크루스 에콰도르 galapagos puerto ayora santa cruz ecuador 리듬 박자 rhythm",
  "s-bo-salar-de-uyuni|pool||Salar de Uyuni|-67.62556|-20.24260|우유니 소금사막 우유니 잉카와시 볼리비아 salar de uyuni salt flat incahuasi bolivia 당구 billiards pool",
  "s-ar-perito-moreno-glacier|climb|tower|Perito Moreno Glacier|-73.02986|-50.46903|페리토 모레노 빙하 파타고니아 엘 칼라파테 아르헨티나 perito moreno glacier patagonia el calafate argentina 오르기 등반 climb",
  "s-au-green-island|arch|stone|Green Island, Great Barrier Reef|145.97350|-16.75916|대보초 그레이트 배리어 리프 그린섬 케언스 호주 great barrier reef green island cairns australia 아치 비행 arch",
  "s-au-sydney-harbour-bridge|climb|stairs|Sydney Harbour Bridge|151.21085|-33.85235|시드니 하버 브리지 하버브리지 시드니 호주 sydney harbour bridge australia 오르기 등반 climb",
  "s-nz-milford-sound|metro|boat|Milford Sound|167.92546|-44.67184|밀퍼드 사운드 밀포드 사운드 피오르드랜드 뉴질랜드 milford sound fiordland new zealand 열차 metro train 배 유람선 ferry boat",
  "s-gl-ilulissat-icefjord|hop|ice|Ilulissat Icefjord|-51.10928|69.20816|일루리사트 얼음 피오르 그린란드 ilulissat icefjord greenland 건너뛰기 건너기 hop 얼음 빙하 ice",
  "s-aq-port-lockroy|hop|ice|Port Lockroy, Antarctica|-63.49455|-64.82520|포트 록로이 펭귄 남극 남극 반도 port lockroy penguin antarctica antarctic peninsula 건너뛰기 건너기 hop 얼음 빙하 ice"
];
function arcSights() {                               /* the places this list makes */
  return ARC_SIGHTS.map(function (row) {
    const f = row.split('|'), p = { id: f[0], g: f[1], name: f[3], lon: +f[4], lat: +f[5], aka: f[6] };
    if (f[1] === 'wall' || f[1] === 'orbit') p.sym = f[2]; else if (f[2]) p.skin = f[2];
    return p;
  });
}
