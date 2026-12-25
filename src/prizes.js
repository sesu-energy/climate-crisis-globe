/* Climate Crisis Globe: the prize of a place. Whoever clears the last stage of a ladder wins the trophy of that place, and no two places have
   the same one. A trophy is put together from parts: a body (a tower, a hall, a boat, a goose ...) with a face, something on its head,
   something in its hands, something on its feet, and a plinth; the colours are the place's own. The list of which place has which parts
   is made ahead (ARC_PRIZE_OF, in world.js) so that a trophy never changes once it has been won.
   The pictures are drawn here, dot by dot; none is a copy of a logo, a mascot or a character. */
const ARC_PZ = { W: 19, H: 20, BX: 3, BY: 5 };       /* the sheet: nineteen dots by twenty; the body stands in a box of thirteen by eleven */
/* bodies: where the face goes (column and row of its upper left dot, in the box), then eleven rows of thirteen dots.
   A the place's colour, B its shade, C its second colour; the other letters are fixed colours (ARC_PZ_INK). own: the body has eyes of its own */
const ARC_PZ_BODY = {
  tower1: [4, 3, '......A....../......A....../....AAAAA..../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../....BBBBB..../.....AAA...../.....AAA...../.....AAA...../...BBBBBBB...'],
  tower2: [4, 5, '......A....../......A....../.....ACA...../.....AAA...../....AAAAA..../....AAAAA..../....AAAAA..../...AAAAAAA.../...AAAAAAA.../...ACACACA.../..BBBBBBBBB..'],
  tower3: [4, 6, '...A.....A.../...A.....A.../..AAA...AAA../..ACA...ACA../..AAACCCAAA../..ACA...ACA../..AAAAAAAAA../..AAAAAAAAA../..AAAAAAAAA../..AAAAAAAAA../.BBBBBBBBBBB.'],
  tower4: [4, 4, '......A....../......A....../.....AAA...../.....ACA...../....AAAAA..../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../..AAA...AAA../..AA.....AA../.BBB.....BBB.'],
  tower5: [4, 5, '....BBBBB..../...BBBBBBB.../...AAAAAAA.../...AAwwwAA.../...AAwkwAA.../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../..AAAAAAAAA../..BBBBBBBBB..'],
  tower6: [4, 4, '.....yyy...../....kyyyk..../....BBBBB..../...AAAAAAA.../...AAAAAAA.../...wwwwwww.../...AAAAAAA.../...AAAAAAA.../..wwwwwwwww../..AAAAAAAAA../..BBBBBBBBB..'],
  hall1: [4, 5, '......B....../.....BBB...../....BBBBB..../...BBBBBBB.../..BBBBBBBBB../..wAAAAAAAw../..wAAAAAAAw../..wAAAAAAAw../..wAAAAAAAw../.BBBBBBBBBBB./.CCCCCCCCCCC.'],
  hall2: [4, 4, '............./.AAAAAAAAAAA./.AgAgAgAgAgA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AgAgAAAgAgA./.BBBBBBBBBBB./.BBBBBBBBBBB.'],
  hall3: [4, 5, '............./....BBBBB..../..BBBBBBBBB../.BBBBBBBBBBB./.BBBBBBBBBBB./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AACAACAACAA./.BBBBBBBBBBB.'],
  boat1: [4, 6, '............./............./......n....../......nCC..../......nC...../......n....../.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAAAAAA../..BBBBBBBBB../...BBBBBBB...'],
  boat2: [4, 6, '......w....../.....ww....../....www....../...wwww....../..wwwww.C..../......n.CC.../.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAAAAAA../..BBBBBBBBB../...BBBBBBB...'],
  boat3: [4, 6, '............./.......rr..../.......kk..../...wwwwwww.../...wgwgwgw.../..wwwwwwwww../.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAAAAAA../..BBBBBBBBB../...BBBBBBB...'],
  stadium1: [4, 5, '............./............./..y.......y../..s.......s../.AAAAAAAAAAA./AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAeeeeeeeeeAA/.BBBBBBBBBBB./..BBBBBBBBB..'],
  stadium2: [4, 5, '............./....BBBBB..../..BBBBBBBBB../.BBwBBwBBwBB./.AAAAAAAAAAA./AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/ACACACACACACA/BBBBBBBBBBBBB'],
  bridge1: [4, 3, '............./............./.AAAAAAAAAAA./AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAA..AAA..AAA/AA....A....AA/BB....B....BB/BB....B....BB'],
  bridge2: [4, 5, '..B.......B../..B.......B../..Bs.....sB../..B.s...s.B../..B..sss..B../AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/..B.......B../..B.......B..'],
  plane1: [6, 4, '............./.....B......./.....BB....../..B..BBB...../..BB.AAAAAA../.AAAAAAAAAAAA/.AAAAAAAAAAAg/..AAAAAAAAAA./.....BBB...../.....BB....../.....B.......'],
  dome1: [4, 6, '......y....../......B....../....BBBBB..../...BBBBBBB.../..BBBBBBBBB../..BBBBBBBBB../.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.BBBBBBBBBBB.'],
  dome2: [4, 3, '....AAAAA..../..AAAAAAAAA../.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAAAAAA../....AAAAA..../.....BBB...../...BBBBBBB...'],
  train1: [4, 4, '............./..AAAAAAAAA../.AAAAAAAAAAA./.AgggggggggA./.AgggggggggA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AyAAAAAAAyA./.BBBBBBBBBBB./..k.......k../.sssssssssss.'],
  train2: [4, 4, '....s...s..../.....s.s...../......s....../.AAAAAAAAAAA./.AgAgAAAgAgA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.BBBBBBBBBBB./..kk.....kk../.............'],
  arch1: [4, 1, '.BBBBBBBBBBB./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAA...AAAA./.AAA.....AAA./.AAA.....AAA./.AAA.....AAA./.BBB.....BBB.'],
  arch2: [4, 2, 'B.B.......B.B/BBB.B.B.B.BBB/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAA.....AAAA/AAA.......AAA/AAA.......AAA/BBB.......BBB'],
  gate: [4, 1, '............./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.BBB.....BBB./.AAA.....AAA./.AAA.....AAA./.AAA.....AAA./.BBB.....BBB.'],
  stairs1: [6, 5, '............./.........AAAA/.........AAAA/......BBBAAAA/......AAAAAAA/...BBBAAAAAAA/...AAAAAAAAAA/BBBAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/BBBBBBBBBBBBB'],
  stairs2: [4, 4, '............./.....AAA...../.....AAA...../....BBBBB..../...AAAAAAA.../...AAAAAAA.../..BBBBBBBBB../.AAAAAAAAAAA./.AAAAAAAAAAA./BBBBBBBBBBBBB/AAAAAAAAAAAAA'],
  crossing1: [4, 1, '...kkkkkkk.../...kAAAAAk.../...kAAAAAk.../...kAAAAAk.../...kAAAAAk.../...kAAAAAk.../...kkkkkkk.../......s....../......s....../ww.ww.ww.ww.w/ww.ww.ww.ww.w'],
  grid1: [4, 3, '.AAAsAAAsAAA./.AAAsAAAsAAA./.sssssssssss./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.sssssssssss./.AAAsAAAsAAA./.AAAsAAAsAAA./.BBBBBBBBBBB.'],
  plant1: [4, 2, '............./.kkkkkkkkkkk./.kAAAAAAAAAk./.kAAAAAAAAAk./.kAAAAAAAAAk./.kAAAAAAAAAk./.kAAAAAAAAAk./.kkkkkkkkkkk./......s....../.....sss...../...BBBBBBB...'],
  plant2: [4, 6, '......w....../......w....../......w....../.w...www...w./..ww.wkw.ww../....wwwww..../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../..BBBBBBBBB..'],
  ring1: [4, 6, '...AAAAAAA.../.AAAAAAAAAAA./.AAAA...AAAA./AAAA.....AAAA/AAAA.....AAAA/AAAAA...AAAAA/AAAAAAAAAAAAA/.AAAAAAAAAAA./.AAAAAAAAAAA./...AAAAAAA.../.....BBB.....'],
  campus1: [4, 5, '......B....../.....BBB...../....BwwwB..../....BwkwB..../..BBBBBBBBB../.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.ACAAAAAAACA./.BBBBBBBBBBB.'],
  campus2: [5, 5, '............./.AAAAA......./.AgAgA......./.AAAAA......./.AgAgABBBBBB./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AgAAAAAAAgA./.BBBBBBBBBBB.'],
  campus3: [4, 5, '..B.......B../..B.......B../.BBB.....BBB./.AAA.BBB.AAA./.AAABBBBBAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.ACAAAAAAACA./.BBBBBBBBBBB.'],
  campus4: [4, 6, '............./.....ggg...../....ggggg..../...ggggggg.../...ggkgggg.../..BBBBBBBBB../.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.BBBBBBBBBBB.'],
  campus5: [4, 4, '.......C...../.......CC..../.......s...../.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AgAgAgAgAgA./.AAAAAAAAAAA./.BBBBBBBBBBB.'],
  cube: [4, 4, '............./..BBBBBBBBBB./.BBBBBBBBBBB./.AAAAAAAAAAB./.AAAAAAAAAAB./.AAAAAAAAAAB./.AAAAAAAAAAB./.AAAAAAAAAAB./.AAAAAAAAAAB./.ACACACACAAB./.BBBBBBBBBB..'],
  pencil: [4, 4, '......k....../.....nkn...../....nnnnn..../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../...sssssss.../...ppppppp...'],
  book: [3, 3, '............./.AAAAAAACAA../.AAAAAAACAAw./.AAAAAAACAAw./.AAAAAAAAAAw./.AAAAAAAAAAw./.AAAAAAAAAAw./.AAAAAAAAAAw./.AAAAAAAAAAw./.AAAAAAAAAAw./.BBBBBBBBBBw.'],
  bulb: [4, 2, '....AAAAA..../..AAAAAAAAA../.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAAAAAA../...AAAAAAA.../....sssss..../....sssss..../.....sss.....'],
  calc: [4, 4, '.kkkkkkkkkkk./.kgggggggggk./.kgggggggggk./.kkkkkkkkkkk./.kAAAAAAAAAk./.kAAAAAAAAAk./.kAAAAAAAAAk./.kAAAAAAAAAk./.kAAAAAAAAAk./.kACACACACAk./.kkkkkkkkkkk.'],
  owl: [4, 3, '..A.......A../.AAA.....AAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AABBBBBBBAA./.AABBBBBBBAA./..AABBBBBAA../...oo...oo...'],
  flask: [4, 6, '....wwwww..../.....www...../.....www...../.....www...../....wAAAw..../...wAAAAAw.../..wAAAAAAAw../.wAAAAAAAAAw./.wAAAAAAAAAw./.wAAAAAAAAAw./..wwwwwwwww..'],
  drum: [4, 4, '..n.......n../...n.....n.../.BBBBBBBBBBB./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.BBBBBBBBBBB./..s.......s..'],
  goose: [3, 1, '...AAAAA...../..AAAAAAAoo../..AAAAAAAo.../..AAAAAAA..../...AAAAA...../....AAA....../...AAAAAAAA../..AAAAAAAAAA./..AAAAAAAAAA./...AAAAAAAA../....o...o....'],
  electron: [4, 3, '....u...u..../..u.......u../...AAAAAAA.../.uAAAAAAAAAu./..AAAAAAAAA../..AAAAAAAAA../.uAAAAAAAAAu./...AAAAAAA.../..u.......u../....u...u..../.............'],
  brush: [4, 3, '.....nnn...../.....nnn...../....AAAAA..../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../...sssssss.../....kkkkk..../.....kkk...../......k......'],
  sneaker: [4, 5, '............./............./...AAAA....../...AAAAA...../...AAAAAw..../...AAAAAAw.../..AAAAAAAAAA./.AAAAAAAAAAAA/.AAAAAAAAAAAA/.wwwwwwwwwwww/.kkkkkkkkkkkk'],
  battery: [4, 3, '....sssss..../..kkkkkkkkk../..kAAAAAAAk../..kAAAAAAAk../..kAAAAAAAk../..kAAAAAAAk../..kAAAAAAAk../..kAAAAAAAk../..kyyyyyyyk../..kyyyyyyyk../..kkkkkkkkk..'],
  pot: [4, 5, '...e..e..e.../..eee.e.eee../...eeeeeee.../....eeeee..../..AAAAAAAAA../..AAAAAAAAA../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../....AAAAA..../....BBBBB....'],
  fibre: [3, 4, '.........y.../........yyy../.........y.../..AAAAAAAs.../.AAAAAAAAA.../.AAAAAAAAAA../.AAAAAAAAAA../.AAAAAAAAAA../.AAAAAAAAAA../..AAAAAAAA.../...BBBBBB....'],
  cap: [4, 6, '............./......k....../....kkkkk..../..kkkkkkkkk../kkkkkkkkkkkkk/..kkkkkkkkky./...AAAAAAA.y./...AAAAAAA.y./...AAAAAAA.yy/...AAAAAAA.../....BBBBB....'],
  salmon: [7, 4, '............./............./......BBB..../B...AAAAAAA../BB.AAAAAAAAA./BBAAAAAAAAAAA/BBAAAAAAAAAAA/BB.AAAAAAAAA./B...AAAAAAA../......BB...../.............'],
  fish: [7, 3, '............./.....BBBB..../B..AAAAAAAA../BB.AAAAAAAAA./BBAAAAAAAAAAA/BBAAAAAAAAAAA/BBAAAAAAAAAAA/BB.AAAAAAAAA./B..AAAAAAAA../.....BBB...../.............'],
  frog: [4, 3, '..AAA...AAA../.AAAAA.AAAAA./.AAAAAAAAAAA./AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/.AAAAAAAAAAA./AAA.AAAAA.AAA/AA...AAA...AA/.............'],
  bat: [4, 2, '.A.........A./AAA.A...A.AAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/A.AAAAAAAAA.A/A..AAAAAAA..A/...AAAAAAA.../....AAAAA..../.....A.A...../............./.............'],
  snake: [2, 1, '..AAAAA....../.AAAAAAA...../.AAAAAAA...../.AAAAAAAr..../..AAAAA....../...AAA......./..AAAAAAAAA../.AAAAAAAAAAA./.AAACCCCCAAA./..AAAAAAAAA../.............'],
  doll: [4, 1, '....AAAAA..../...AwwwwwA.../...AwwwwwA.../...AwwwwwA.../...AAwwwAA.../..AAAAAAAAA../.AAAACCCAAAA./.AAACCCCCAAA./.AAAACCCAAAA./.AAAAAAAAAAA./..BBBBBBBBB..'],
  sushi: [4, 6, '............./............./............./..AAAAAAAAA../.AAwAAwAAwAA./.AAAAAAAAAAA./.wwwwwwwwwww./.wwwwwwwwwww./.wwwwwwwwwww./.wwwwwwwwwww./..wwwwwwwww..'],
  ball: [4, 3, '....AAAAA..../..AAAkkAAAA../.AAAAkkAAAAA./.AAAAAAAAAAA./kkAAAAAAAAAkk/kkAAAAAAAAAkk/.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAkkAAA../....AAkkA..../.............'],
  duck: [3, 1, '...AAAAA...../..AAAAAAA..../..AAAAAAAoo../..AAAAAAAo.../...AAAAA...../.A.AAAAAAAA../.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAAAAAA../...AAAAAAA.../.............'],
  wheel: [4, 2, '....sssss..../..ssAAAAAss../.sAAAAAAAAAs./.sAAAAAAAAAs./sAAAAAAAAAAAs/sAAAAAAAAAAAs/sAAAAAAAAAAAs/.sAAAAAAAAAs./.sAAAAAAAAAs./..ssAAAAAss../....sssss....'],
  poolball: [4, 6, '....AAAAA..../..AAAAAAAAA../.AAAAwwwAAAA./.AAAwwwwwAAA./AAAAwwwwwAAAA/AAAAAwwwAAAAA/AAAAAAAAAAAAA/.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAAAAAA../....AAAAA....'],
  card: [4, 3, '.AAAAAAAAAAA./.ACAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAACA./.AAAAAAAAAAA.'],
  ramen: [4, 4, '............./...n.....n.../...n.....n.../..yyyyyyyyy../.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAAAAAA../...AAAAAAA.../....BBBBB..../.............'],
  maple: [4, 3, '......A....../..A..AAA..A../..AA.AAA.AA../AAAAAAAAAAAAA/.AAAAAAAAAAA./..AAAAAAAAA../.AAAAAAAAAAA./...AAAAAAA.../......n....../......n....../.............'],
  satellite: [4, 3, '............./......s....../......s....../uuu.AAAAA.uuu/uuuAAAAAAAuuu/uuuAAAAAAAuuu/uuuAAAAAAAuuu/uuu.AAAAA.uuu/......s....../.....sss...../.............'],
  rocket: [4, 3, '......A....../.....AAA...../....AAAAA..../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../..BAAAAAAAB../.BBAAAAAAABB./.BB.ooooo.BB./.....yyy.....'],
  tiger: [4, 4, '.AA.......AA./.AAA.....AAA./.AAAAAAAAAAA./AAkAAAAAAAkAA/AAAAAAAAAAAAA/AAkAwwwwwAkAA/AAAAwwwwwAAAA/.AAAwwwwwAAA./..AAAAAAAAA../...AAAAAAA.../.............'],
  lion: [4, 3, '..BBBBBBBBB../.BBBBBBBBBBB./BBBAAAAAAABBB/BBAAAAAAAAABB/BBAAAAAAAAABB/BBAAAAAAAAABB/BBAAAAAAAAABB/BBBAAAAAAABBB/.BBBBBBBBBBB./..BBBBBBBBB../.............'],
  bird: [4, 1, '....AAAAA..../...AAAAAAA.../...AAAAAAA.../...AAAAAAAoo./...AAAAAAAo../B..AAAAAAA..B/BB.AAAAAAA.BB/BBBAAAAAAABBB/.BBAAAAAAABB./...AAAAAAA.../....o...o....'],
  /* the sights (sights.js): what a traveller brings home in the mind from each */
  tangerine: [4, 4, '......ee...../.....een...../....AAnAA..../..AAAAAAAAA../.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAAAAAA../....BBBBB....'],
  sprout: [4, 5, '..ee.....ee../.eeee...eeee./..eeee.eeee../....eeeee..../......e....../...AAAAAAA.../..AAAAAAAAA../..AAAAAAAAA../..AAAAAAAAA../..AAAAAAAAA../...BBBBBBB...'],
  balloon: [4, 2, '....AAAAA..../..AAAAAAAAA../.AACAAAAACAA./.AACAAAAACAA./.AACAAAAACAA./.AACAAAAACAA./..ACAAAAACA../...AAAAAAA.../....s...s..../....nnnnn..../....nnnnn....'],
  peak: [4, 5, '......w....../.....www...../....wwwww..../...wwAAAww.../...AAAAAAA.../..AAAAAAAAA../..AAAAAAAAA../.AAAAAAAAAAA./.AAAAAAAAAAA./AAAAAAAAAAAAA/BBBBBBBBBBBBB'],
  icecube: [4, 5, '............./..wwwwwwwww../.wAAAAAAAAAB./.wAwwAAAAAAB./.wAwAAAAAAAB./.wAAAAAAAAAB./.wAAAAAAAAAB./.wAAAAAAAAAB./.wAAAAAAAAAB./.wAAAAAAAAAB./..BBBBBBBBB..'],
  hexagon: [4, 4, '............./....BBBBB..../...AAAAAAA.../..AAAAAAAAA../.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./..AAAAAAAAA../...AAAAAAA.../....BBBBB....'],
  nessie: [1, 0, '.AAAAA......./AAAAAAA....../AAAAAAA....../AAAAAAA....../.AAAAA......./..AAA......../..AAA...AA.../..AAA..AAAA../.AAAAAAAAAAA./ggggggggggggg/.gg..ggg..gg.'],
  windmill: [4, 2, '.....BBB...../....BBBBB..../s...AAAAA...s/.ss.AAAAA.ss./...sAAAAAs.../...sAAAAAs.../.ss.AAAAA.ss./s..AAAAAAA..s/...AAAAAAA.../..AAAAAAAAA../..BBBBBBBBB..'],
  cat: [3, 2, '..A.....A..../..AA...AA..../..AAAAAAA..../..AAAAAAA..../..AAAAAAA..../..AAAAAAA..A./...AAAAA...A./..AAAAAAA..A./.AAAAAAAAA.A./.AAAAAAAAAAA./.BBB...BBB...'],
  iceberg: [4, 3, '......w....../.....wAw...../....wAAAw..../..w.AAAAA..../.wAwAAAAAw.../.AAAAAAAAAw../.AAAAAAAAAAw./AAAAAAAAAAAAA/ggggggggggggg/.BBBBBBBBBBB./...BBBBBBB...'],
  boulder: [4, 4, '............./.....AAAA..../...AAAAAAAA../..AAAAAAABAA./.AAAAAAAAAAA./.AAAAAAAAAAAA/AAAAAAAAAAAAA/AAAAAAAAAAAAA/AABAAAAAAAAAA/.AAAAAAAAAAA./..BBBBBBBBB..'],
  rainbow: [4, 4, '...rrrrrrr.../..rooooooor../.royyyyyyyor./.royeeeeeyor./royeAAAAAeyor/royeAAAAAeyor/royeAAAAAeyor/royeAAAAAeyor/roye.....eyor/wwww.....wwww/.ww.......ww.'],
  baobab: [4, 4, '..ee.eee.ee../.eeeeeeeeeee./..n.n.n.n.n../...nnnnnnn.../....AAAAA..../....AAAAA..../....AAAAA..../...AAAAAAA.../...AAAAAAA.../..AAAAAAAAA../.BBBBBBBBBBB.'],
  table: [4, 3, '............./............./AAAAAAAAAAAAA/AAAAAAAAAAAAA/.AAAAAAAAAAA./.AAAAAAAAAAA./.AAAAAAAAAAA./.ACACACACACA./.n.........n./.n.........n./.n.........n.'],
  alarm: [4, 4, '..yy.....yy../.yyyy.s.yyyy./..y.AAAAA.y../...AAAAAAA.../..AAAAAAAAA../..AAAAAAAAA../..AAAAAAAAA../..AAAAAAAAA../...AAAAAAA.../....AAAAA..../...k.....k...'],
  cablecar: [4, 5, 'sssssssssssss/......k....../......k....../..BBBBBBBBB../.AAAAAAAAAAA./.AgAAAAAAAgA./.AgAAAAAAAgA./.AAAAAAAAAAA./.AAAAAAAAAAA./.ACACACACACA./..BBBBBBBBB..'],
  coati: [4, 2, '....A...A..../.A..AA.AA..../.k..AAAAAA.../.A..AAAAAAA../.k..AAAAAAAAk/.A..AAAAAAA../.k...AAAAA.../.AA.AAAAAA.../..AAAAAAAAA../...AAAAAAAA../...BB...BB...'],
  tortoise: [4, 1, '....AAAAA..../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../.BBBAAAAABBB./eBBBBBBBBBBBe/eBBCBBCBBCBBe/.BBBBBBBBBBB./..BBBBBBBBB../..ee.....ee..'],
  kiwi: [3, 1, '............./...AAAAA...../..AAAAAAA..../..AAAAAAAoo../..AAAAAAA..oo/.AAAAAAAAA.../AAAAAAAAAAA../AAAAAAAAAAA../AAAAAAAAAAA../.AAAAAAAAA.../...o...o.....'],
  penguin: [4, 1, '....AAAAA..../...AAAAAAA.../...AAAAAAA.../...AAAAAAA.../..AAAAAAAAA../.AAAwwowwAAA./.AAwwwwwwwAA./.A.wwwwwww.A./...wwwwwww.../...AwwwwwA.../..ooo...ooo..']
};
/* fixed colours */
const ARC_PZ_INK = { w: '#f8f6ee', k: '#1c2233', g: '#9fd8f0', y: '#ffd84d', r: '#ff5d5d', n: '#8a5a2b', e: '#3fbf5f', s: '#9aa7bb', o: '#ff9f43', p: '#ff9ecb', u: '#4d9bff', v: '#7a5cff', G: '#ffd84d', D: '#c9971c', P: '#fff6c9', S: '#dfe6f0', T: '#8d99ad', Q: '#ffffff', Z: '#e0a36b', Y: '#9a5f2c', X: '#ffe3c4' };
/* the colours a place can have: its own, and its second */
const ARC_PZ_MAIN = ['#8ecae6', '#9be7c4', '#ffb38a', '#ffe066', '#ff9ecb', '#c7a6ff', '#ff8f7b', '#e9c46a', '#5ad1e6', '#b8e986', '#f4a6b7', '#d6ecff', '#6fd6a3', '#ffc857', '#a9c1ff', '#f2efe4'];
const ARC_PZ_ACC = ['#ff5d5d', '#4d7cff', '#2fbf71', '#ffd84d', '#b98cff', '#ff8a3d'];
/* faces: five dots by four. k is ink, the other letters fixed colours; an empty face (none) leaves the body as it is */
const ARC_PZ_FACE = {
  smile: ['k...k', '.....', 'k...k', '.kkk.'], grin: ['k...k', '.....', 'kkkkk', '.rrr.'], sleepy: ['.....', 'kk.kk', '.....', '..k..'], wow: ['k...k', '.....', '.kkk.', '.kkk.'],
  cool: ['.....', '.....', '.....', '..kkk'], dizzy: ['kk.kk', 'kk.kk', '.....', 'k.k.k'], tired: ['k...k', 'v...v', '.....', '.kkk.'], worry: ['k...k', '.....', '.kkk.', 'k...k'],
  wink: ['k..kk', '.....', 'k...k', '.kkk.'], brave: ['kk.kk', 'k...k', '.....', '.kkk.'], tongue: ['k...k', '.....', 'k...k', '.krk.'], cold: ['k...k', '..r..', '.kkk.', 'k...k']
};
/* things for the head: rows, and how many of them sit inside the body (0: the last row lies on the body's top row) */
const ARC_PZ_HAT = {
  helmet: [0, '..rrr..', '.rrrrr.', 'rrrwrrr'], fedora: [0, '..nnn..', '..nnn..', '..kkk..', 'nnnnnnn'], cone: [0, '...y...', '...r...', '..rwr..', '..wrw..', '.rwrwr.'],
  nightcap: [0, '......uuw', '....uuuu.', '..uuuuu..', '.uuuuuuu.'], straw: [0, '...yyy...', '..yyyyy..', '..nnnnn..', 'yyyyyyyyy'], toque: [0, '.wwwww.', 'wwwwwww', 'wwwwwww', '.wwwww.', '.sssss.'],
  phones: [2, '.kkkkkkk.', 'k.......k', 'r.......r', 'r.......r'], bubble: [2, '..ggggg..', '.g.....g.', 'g.......g', 'g.......g'], mortar: [0, '....k....', 'kkkkkkkkk', '.kkkkkkky', '..kkkkk.y'],
  bucket: [0, '..eeeee..', '.eeeeeee.', 'eeeeeeeee'], canopy: [0, '..CCCCC..', '.CCwCCwC.', 'CCCCCCCCC', '....k....', '....k....'], crown: [0, 'y.y.y.y', 'yyyyyyy', 'yryryry'], leaf: [0, '...e...', '..ee...', '...e...']
};
/* things over the eyes: two rows of seven dots, laid one dot to the left of the face */
const ARC_PZ_EYES = { shades: ['kkkkkkk', '.kk.kk.'], glasses: ['sksssks', '.......'], mask: ['rwrrrwr', '.......'], snorkel: ['gkgggkg', '.......'] };
/* things in the hand: rows of four dots, set beside the body */
const ARC_PZ_PROP = {
  lens: ['.kk.', 'kggk', 'kggk', '.kk.', 'n...'], balloon: ['.rr.', 'rrrr', 'rrrr', '.rr.', '..s.', '.s..'], rubberduck: ['.yy.', 'yyyo', '.yy.', 'yyyy'], dumbbell: ['k..k', 'kkkk', 'k..k'],
  map: ['wwww', 'wrew', 'wewr', 'wwww'], can: ['s...', '.sss', '.sss', '.sss'], ladle: ['.s..', '.s..', '.s..', 'sss.', 'sss.'], star: ['.y..', 'yyy.', '.y..'], study: ['uuuu', 'uwwu', 'uwwu', 'uuuu'],
  coffee: ['.s.s', '....', 'wwww', 'wwwn', 'wwww'], tag: ['nwww', '.wrw', '.www'], stick: ['n...', 'n...', 'n...', 'n...', 'n...', 'n...'], spark: ['y..y', '.y..', 'y.y.'], drops: ['u...', '..u.', 'u...'],
  zed: ['www.', '.w..', 'www.'], thermo: ['w...', 'w...', 'r...', 'r...'], pack: ['nnn.', 'nyn.', 'nnn.', 'nnn.'], flag: ['Cww.', 'CCw.', 'n...', 'n...'], medal: ['.u..', 'yyy.', 'yyy.'], bubbles: ['.g..', 'g.g.', '.g..', '...g']
};
/* an outfit: what goes on the head, over the eyes, on the face, round the neck or the middle, in the right hand, in the left, on the feet, behind */
const ARC_PZ_FIT = {
  rainy: { hat: 'canopy', face: 'worry', neck: 1 }, skater: { hat: 'helmet', face: 'grin', feet: 'skates' }, detective: { hat: 'fedora', face: 'wink', right: 'lens' }, party: { hat: 'cone', face: 'grin', right: 'balloon' },
  hero: { eyes: 'mask', face: 'brave', back: 'cape' }, vacation: { eyes: 'shades', face: 'cool', ring: 1 }, bath: { eyes: 'snorkel', face: 'smile', right: 'rubberduck', left: 'bubbles' }, gym: { band: 1, face: 'brave', right: 'dumbbell' },
  sleepy: { hat: 'nightcap', face: 'sleepy', feet: 'slippers', right: 'zed' }, tourist: { hat: 'bucket', face: 'wow', right: 'map', left: 'pack' }, gardener: { hat: 'straw', face: 'smile', right: 'can' }, hiphop: { hat: 'phones', face: 'cool', eyes: 'shades', feet: 'board' },
  chef: { hat: 'toque', face: 'tongue', right: 'ladle' }, astronaut: { hat: 'bubble', face: 'wow', right: 'star' }, allnighter: { face: 'tired', right: 'coffee' }, exam: { eyes: 'glasses', face: 'worry', right: 'study' },
  hiker: { hat: 'bucket', face: 'smile', right: 'stick', left: 'pack' }, ivy: { face: 'smile', coat: 'ivy' }, hoarse: { face: 'tongue', left: 'drops', right: 'drops' }, labcoat: { eyes: 'glasses', face: 'smile', coat: 'lab' },
  dizzy: { face: 'dizzy', right: 'spark' }, dozing: { hat: 'nightcap', face: 'sleepy', right: 'zed' }, spent: { face: 'tired', left: 'drops' }, charged: { face: 'wow', left: 'spark', right: 'spark' },
  cold: { face: 'cold', neck: 1, right: 'thermo' }, shades: { eyes: 'shades', face: 'cool' }, halfprice: { face: 'grin', right: 'tag' }, umbrella: { hat: 'canopy', face: 'smile' },
  scholar: { hat: 'mortar', face: 'smile' }, reader: { eyes: 'glasses', face: 'smile', right: 'study' }, scarf: { face: 'smile', neck: 1 }, champ: { hat: 'crown', face: 'grin', right: 'medal' },
  plain: { face: 'smile' }, flagged: { face: 'grin', right: 'flag' }, leafy: { hat: 'leaf', face: 'smile' }
};
function arcPzShade(hex, k) { const n = parseInt(hex.slice(1), 16), f = function (v) { return Math.max(0, Math.min(255, Math.round(v * k))); }; return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f(n >> 8 & 255) << 8) | f(n & 255)).toString(16).slice(1); }
/* a trophy from its parts. spec: body.outfit.main.second.plinth (plinth: g gold, s silver, b bronze); name is what the trophy is called */
function arcPrize(spec, name) {
  const f = String(spec).split('.'), B = ARC_PZ_BODY[f[0]] || ARC_PZ_BODY.cube, fit = ARC_PZ_FIT[f[1]] || ARC_PZ_FIT.plain, W = ARC_PZ.W, H = ARC_PZ.H, BX = ARC_PZ.BX, BY = ARC_PZ.BY;
  const main = ARC_PZ_MAIN[(+f[2] || 0) % ARC_PZ_MAIN.length], acc = ARC_PZ_ACC[(+f[3] || 0) % ARC_PZ_ACC.length], col = Object.assign({ A: main, B: arcPzShade(main, 0.72), C: acc }, ARC_PZ_INK);
  const g = []; for (let y = 0; y < H; y++) { g.push([]); for (let x = 0; x < W; x++) g[y].push(null); }
  const put = function (x, y, c) { if (x >= 0 && y >= 0 && x < W && y < H && c && c !== '.') g[y][x] = col[c] || c; };
  const rows = B[2].split('/'), fx = B[0], fy = B[1], span = function (r) { const s = rows[r] || ''; let a = -1, b = -1; for (let i = 0; i < s.length; i++) if (s[i] !== '.') { if (a < 0) a = i; b = i; } return a < 0 ? null : [a, b]; };
  let top = 0; while (top < 10 && !span(top)) top++; const ts = span(top), hx = Math.round((ts[0] + ts[1]) / 2), foot = span(10) ? 10 : span(9) ? 9 : 8, fs = span(foot);
  const stamp = function (part, x0, y0) { part.forEach(function (row, r) { for (let i = 0; i < row.length; i++) put(x0 + i, y0 + r, row[i]); }); };
  /* behind the body: a cape that widens downward */
  if (fit.back === 'cape') for (let r = fy + 2; r <= foot; r++) { const s = span(r) || fs, k = 1 + Math.floor((r - fy - 2) / 3); for (let x = s[0] - k; x <= s[1] + k; x++) put(BX + x, BY + r, 'r'); }
  rows.forEach(function (row, r) { for (let i = 0; i < 13; i++) put(BX + i, BY + r, row[i]); });
  /* a coat over the lower body: a white one with buttons, or a striped one */
  if (fit.coat) for (let r = fy + 4; r <= foot; r++) { const s = span(r); if (!s) continue; for (let x = s[0]; x <= s[1]; x++) if (rows[r][x] !== '.') put(BX + x, BY + r, fit.coat === 'lab' ? (x === hx ? 'k' : 'w') : ((r - fy) % 2 ? 'e' : 'w')); }
  if (fit.ring) for (let r = Math.min(foot - 1, fy + 5); r <= Math.min(foot, fy + 6); r++) { const s = span(r) || fs; for (let x = s[0] - 1; x <= s[1] + 1; x++) put(BX + x, BY + r, Math.floor((x + 40) / 2) % 2 ? 'r' : 'w'); }
  if (fit.neck) { const r = Math.min(foot, fy + 4), s = span(r) || fs; for (let x = s[0]; x <= s[1]; x++) if (rows[r][x] !== '.') put(BX + x, BY + r, 'C'); put(BX + s[0] + 1, BY + r + 1, 'C'); put(BX + s[0] + 1, BY + r + 2, 'C'); }
  if (fit.band) { const r = Math.max(top, fy - 1), s = span(r) || ts; for (let x = s[0]; x <= s[1]; x++) if (rows[r][x] !== '.') put(BX + x, BY + r, 'r'); put(BX + s[1] + 1, BY + r, 'r'); put(BX + s[1] + 2, BY + r + 1, 'r'); }
  const face = ARC_PZ_FACE[fit.face] || ARC_PZ_FACE.smile; stamp(face, BX + fx, BY + fy);
  if (fit.eyes) stamp(ARC_PZ_EYES[fit.eyes], BX + fx - 1, BY + fy);
  if (fit.eyes === 'snorkel') { put(BX + fx + 6, BY + fy - 1, 'o'); put(BX + fx + 6, BY + fy - 2, 'o'); put(BX + fx + 6, BY + fy - 3, 'o'); put(BX + fx + 7, BY + fy - 3, 'o'); }
  if (fit.hat) { const h = ARC_PZ_HAT[fit.hat], hr = h.slice(1), w = hr[0].length; stamp(hr, BX + hx - Math.floor(w / 2), BY + top + h[0] - hr.length + 1); }
  const hand = function (name, right) { const p = ARC_PZ_PROP[name]; if (!p) return; const r = Math.min(foot, fy + 2), s = span(r) || fs, y0 = BY + r - Math.floor(p.length / 2); let x0 = right ? BX + s[1] + 1 : BX + s[0] - 4; x0 = Math.max(0, Math.min(W - 4, x0)); stamp(right ? p : p.map(function (q) { return q.split('').reverse().join(''); }), x0, y0); };
  if (fit.right) hand(fit.right, true); if (fit.left) hand(fit.left, false);
  /* the plinth, three rows: gold for a capital, silver for a university, bronze for the other places */
  const P = f[4] === 's' ? ['S', 'T', 'Q'] : f[4] === 'b' ? ['Z', 'Y', 'X'] : ['G', 'D', 'P'];
  for (let x = 5; x <= 13; x++) put(x, 17, P[0]); for (let x = 4; x <= 14; x++) put(x, 18, x >= 7 && x <= 11 ? P[2] : P[0]); for (let x = 3; x <= 15; x++) put(x, 19, P[1]);
  const fy0 = BY + foot + 1, fa = BX + fs[0], fb = BX + fs[1];
  if (fit.feet === 'skates') { put(fa, fy0, 'r'); put(fa + 1, fy0, 'r'); put(fb - 1, fy0, 'r'); put(fb, fy0, 'r'); put(fa, fy0 + 1, 'k'); put(fa + 1, fy0 + 1, 'k'); put(fb - 1, fy0 + 1, 'k'); put(fb, fy0 + 1, 'k'); }
  else if (fit.feet === 'slippers') { for (let i = 0; i < 3; i++) { put(fa + i, fy0, 'p'); put(fb - i, fy0, 'p'); } }
  else if (fit.feet === 'board') { for (let x = fa - 1; x <= fb + 1; x++) put(x, fy0, 'n'); put(fa, fy0 + 1, 'k'); put(fa + 1, fy0 + 1, 'k'); put(fb - 1, fy0 + 1, 'k'); put(fb, fy0 + 1, 'k'); }
  /* to rows of letters and a table of colours, as the other pictures of the arcade are kept */
  const pal = {}, key = {}, abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; let n = 0;
  const out = g.map(function (row) { return row.map(function (c) { if (!c) return '.'; if (!key[c]) { key[c] = abc[n++]; pal[key[c]] = c; } return key[c]; }).join(''); });
  return { name: name || 'TROPHY', rows: out, pal: pal, spec: String(spec) };
}
/* the trophy of a place of the list: ARC_PRIZE_OF says which parts and what it is called */
const ARC_PZ_MADE = {};
function arcPrizeOf(pid) {
  if (ARC_PZ_MADE[pid]) return ARC_PZ_MADE[pid]; const e = typeof ARC_PRIZE_OF !== 'undefined' ? ARC_PRIZE_OF[pid] : null; if (!e) return null;
  const i = e.indexOf('|'); return (ARC_PZ_MADE[pid] = arcPrize(e.slice(0, i), e.slice(i + 1)));
}
