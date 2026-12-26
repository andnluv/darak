/** DARAK: original full theme layer. Does not mutate SillyTavern native theme settings,
 *  except that layout-pin.js keeps the chat width the user last chose while the design is on (v1.10.1). */
import {themeReady,themeFailed,prepareTheme,keepThemeCss} from './theme-css.js';
import {setLayoutPin} from './layout-pin.js';
import {syncHiresAvatars} from './hires-avatars.js';
import {syncArtTint,prepareArtTint} from './art-tint.js';
import {pairOf} from './vn-pair.js';
import {normalizeGradients,normalizeThemeGradient,defaultThemeGradient,gradientTargets} from './gradient.js';
export const THEMES = Object.freeze({
  paper: {name:'페이퍼 · Paper', description:'이북 리더기처럼 읽는 종이 한 페이지', bg:'#F5F1E6', surface:'#FBF8EF', raised:'#EFEADB', text:'#2A2824', muted:'#6B675D', accent:'#7A5C44', border:'#E0DACB', user:'#F3EEDF', ai:'#FBF8EF', shadow:'rgba(59,40,26,.10)', font:'nanummyeongjo'},
  nocturne: {name:'녹턴 · Nocturne', description:'영화 티켓과 포스터를 닮은 은빛 야간 테마', bg:'#0F1217', surface:'#181C24', raised:'#1D222C', text:'#EEF1F5', muted:'#A8B0BE', accent:'#C3CAD6', border:'#3A414E', user:'#1D222C', ai:'#181C24', shadow:'rgba(0,0,0,.5)', font:'nanumbarun'},
  porcelain: {name:'포슬린 · Porcelain', description:'청화백자의 코발트 문양과 유약 흰빛', bg:'#FBFBF7', surface:'#FFFFFF', raised:'#EDF1F9', text:'#1E2A4A', muted:'#5A6683', accent:'#2A4E9C', border:'#BFCBE4', user:'#F3F6FC', ai:'#FFFFFF', shadow:'rgba(30,42,74,.10)', font:'ridibatang'},
  studio: {name:'스튜디오 · Studio', description:'위는 화보, 아래는 메시지로 나뉜 매거진 카드', bg:'#F3F5F8', surface:'#FFFFFF', raised:'#E9EDF3', text:'#1E2430', muted:'#5F6776', accent:'#46627F', border:'#DDE2EA', user:'#F6F8FB', ai:'#FFFFFF', shadow:'rgba(30,36,48,.10)', font:'nanumgothic'},
  mukun: {name:'묵운 · Mukun', description:'수묵 선지에 먹 번짐 — 종이 매트 사진과 갈필 구분선', bg:'#ECEBE6', surface:'#F7F6F2', raised:'#EFEDE6', text:'#2B2924', muted:'#7A766C', accent:'#7E6230', border:'#DDDAD1', user:'#EFEDE6', ai:'#F7F6F2', shadow:'rgba(38,36,31,.08)', font:'notoserif'},
  yuanchuang: {name:'원창 · Yuanchuang', description:'등롱금 창살 판에 둥근 창 — 붉은 단색 선 장식', bg:'#F1ECE3', surface:'#FBF8F2', raised:'#F6EAE3', text:'#2E2A26', muted:'#6E665C', accent:'#B23A33', border:'#E2D9CB', user:'#F6F0E6', ai:'#FBF8F2', shadow:'rgba(60,40,30,.08)', font:'notoserif'},
  najeon: {name:'나전 · Najeon', description:'검은 옻칠 위 자개 꽃가지와 끊음질 사진 틀', bg:'#0C0A09', surface:'#1D1714', raised:'#2A2420', text:'#D8D2CA', muted:'#A8A097', accent:'#BFE0D5', border:'#3A322C', user:'#1B1613', ai:'#17120F', shadow:'rgba(0,0,0,.5)', font:'notoserif'},
  onebit: {name:'1비트 · OneBit', description:'흑백 1비트 옛 OS 창 — 목록 보기 머리와 픽셀 사진 틀', bg:'#BDBAB1', surface:'#EDEADF', raised:'#D6D3C8', text:'#1C1C1C', muted:'#55534D', accent:'#1C1C1C', border:'#1C1C1C', user:'#EDEADF', ai:'#EDEADF', shadow:'rgba(28,28,28,1)', font:'nanumgothiccoding'},
  neon: {name:'네온 · Neon', description:'라임 네온 포스터 — 초점 선과 색수차', bg:'#121312', surface:'#1A1C1A', raised:'#202320', text:'#C9CCC5', muted:'#8A8F86', accent:'#C6F24E', border:'#2E312D', user:'#202320', ai:'#1A1C1A', shadow:'rgba(0,0,0,.45)', font:'ibmplex'},
  yeobaek: {name:'여백 · Yeobaek', description:'흰 한지 여백에 모란 선화 한 가지와 은은한 낙관', bg:'#FAFAF8', surface:'#FFFFFF', raised:'#F2F2EF', text:'#2E3232', muted:'#666A68', accent:'#264A40', border:'#E2E1DC', user:'#F5F5F2', ai:'#FFFFFF', shadow:'rgba(40,60,50,.10)', font:'gowunbatang'},
  stamp: {name:'우표 · Postage', description:'흰 편지지에 톱니 우표와 동그란 소인, 물결 소인선', bg:'#F1EFE9', surface:'#FDFCF9', raised:'#EBE9E3', text:'#3B3631', muted:'#76726C', accent:'#6E6457', border:'#DFDDD7', user:'#F8F6F0', ai:'#FDFCF9', shadow:'rgba(60,50,40,.10)', font:'nanummyeongjo'},
  journal: {name:'정크 저널 · Journal', description:'줄 노트와 폴라로이드, 크라프트 이름표를 겹친 콜라주', bg:'#F1EFE9', surface:'#FAF7EF', raised:'#EAE8E2', text:'#2F2B27', muted:'#6D6A65', accent:'#9C8763', border:'#DEDCD6', user:'#F8F6F0', ai:'#FAF7EF', shadow:'rgba(60,50,40,.12)', font:'gowunbatang'},
  mirror: {name:'거울 · Mirror', description:'금빛 천사와 붉은 악마, 가는 선의 거울 한 쌍', bg:'#141014', surface:'#1B151B', raised:'#292329', text:'#E9E2E4', muted:'#9C9699', accent:'#D9B867', border:'#9C2A36', user:'#24161D', ai:'#1B151B', shadow:'rgba(0,0,0,.5)', font:'nanummyeongjo'},
  veil: {name:'베일 · Veil', description:'사진 위로 내려앉은 얇은 베일과 은은한 양각 번호', bg:'#F0EBE3', surface:'#FBF8F3', raised:'#EAE5DD', text:'#3A332C', muted:'#756E67', accent:'#B59A6A', border:'#DED9D1', user:'#F7F2EA', ai:'#FBF8F3', shadow:'rgba(90,70,50,.10)', font:'gowunbatang'},
  nightcap: {name:'나이트캡 · Nightcap', description:'네온 아치·전구 간판·네온 링 — 바 세 가지(칵테일 바·아메리칸 펍·심야 주점)', bg:'#100D15', surface:'#201823', raised:'#30202E', text:'#F1E6E9', muted:'#BFA9B6', accent:'#FF84AB', border:'#49303E', user:'#211922', ai:'#1A141D', shadow:'rgba(0,0,0,.40)', font:'gowunbatang'},
  instant: {name:'즉석 사진 · Instant', description:'핑크 가죽 즉석카메라에서 막 나온 사진과 말풍선', bg:'#F9E7DA', surface:'#FBF1E9', raised:'#FFDDC2', text:'#4A3433', muted:'#8A6D67', accent:'#D34E72', border:'#EBCFC2', user:'#FDF5EF', ai:'#FBF1E9', shadow:'rgba(176,106,80,.18)', font:'pretendard'},
  film: {name:'필름 한 통 · Film', description:'35mm 필름 칸에 담은 사진과 필름통, 빛바랜 크림 종이', bg:'#DDD2BD', surface:'#F2EADA', raised:'#E6DBC6', text:'#2A231D', muted:'#73675A', accent:'#B5301C', border:'#CFC2AA', user:'#F4EDDF', ai:'#F2EADA', shadow:'rgba(74,56,34,.20)', font:'hahmlet'},
  digicam: {name:'디카 재생 화면 · Digicam', description:'은색 디카 뒷면 — 액정에 뜬 사진과 비즈 스트랩', bg:'#D3D7E0', surface:'#EDEFF4', raised:'#DDE1EA', text:'#2B2E38', muted:'#646977', accent:'#D83C74', border:'#C1C7D3', user:'#E8EBF2', ai:'#E4E7EE', shadow:'rgba(58,66,88,.20)', font:'pretendard'},
  viewfinder: {name:'뷰파인더 · Viewfinder', description:'조준 원 한가운데 사진, 촬영 정보와 검은 이름 띠', bg:'#D9D9DA', surface:'#F1F1F1', raised:'#E2E2E3', text:'#111111', muted:'#66666A', accent:'#D8221B', border:'#C6C6C8', user:'#F6F6F6', ai:'#F1F1F1', shadow:'rgba(0,0,0,.14)', font:'pretendard'},
  hkplate: {name:'접시와 티켓 · Kowloon Ticket', description:'붉은 식탁 위 초록 테 접시 사진과 구룡성채 판화가 찍힌 청록 티켓', bg:'#EBE3D4', surface:'#FBF8F1', raised:'#F2ECDF', text:'#1D1A17', muted:'#6B6359', accent:'#C8141F', border:'#1E9C82', user:'#F8F3E8', ai:'#FBF8F1', shadow:'rgba(60,20,15,.14)', font:'nanumgothic'},
  hkprint: {name:'목판 첩과 티켓 · Kowloon Print', description:'검은 테 칸에 성채 그림·간판·티켓을 이어 붙인 목판 인쇄 첩', bg:'#E2D9C6', surface:'#F5EEDF', raised:'#EBE2CF', text:'#1D1A17', muted:'#686052', accent:'#BE3A32', border:'#1E9C82', user:'#F1E9D7', ai:'#F5EEDF', shadow:'rgba(50,40,25,.14)', font:'nanumgothic'},
  advent: {name:'어드벤트 하우스 · Advent', description:'눈 쌓인 집의 창문 24개가 메시지 날짜만큼 열리는 달력', bg:'#EEF1F6', surface:'#FFF8F6', raised:'#F6ECEA', text:'#4A3A3C', muted:'#806F76', accent:'#C2586C', border:'#EBD9D8', user:'#FBF1EF', ai:'#FFF8F6', shadow:'rgba(120,80,90,.12)', font:'gowunbatang'},
  xstitch: {name:'십자수 · Stitch', description:'아이다 천에 빨간 실로 수놓은 이름과 겨울 무늬 띠', bg:'#EFE7DA', surface:'#FBF6EC', raised:'#F2EADC', text:'#3A2E26', muted:'#7A6A5C', accent:'#B3232D', border:'#E2D6C2', user:'#F7F0E3', ai:'#FBF6EC', shadow:'rgba(80,50,30,.12)', font:'gowunbatang'},
  xcard: {name:'크리스마스 카드 · Card', description:'체크 천 위에 놓은 금박 테 카드와 글자로 쌓은 트리', bg:'#E9E2D2', surface:'#FBF5E8', raised:'#F2EADA', text:'#2E2A24', muted:'#6E6658', accent:'#C2302B', border:'#DCD2BE', user:'#F6EEDD', ai:'#FBF5E8', shadow:'rgba(40,40,20,.12)', font:'gowunbatang'},
  dotsim: {name:'ST.exe', description:'옅은 바탕화면에 띄운 하얀 창들 — 도트 아이콘과 하늘 그림, 창 위로 고개 내민 고양이', bg:'#FDF3F8', surface:'#FFFFFF', raised:'#FCE6EF', text:'#5A4A55', muted:'#8A6D7D', accent:'#C2698F', border:'#F6CADB', user:'#FFF6FA', ai:'#FFFFFF', shadow:'rgba(47,56,96,.16)', font:'nanumgothic'},
  lace: {name:'레이스 룸 · Lace Room', description:'도트로 그린 밤의 방과 덩굴 액자, 레이스 대사창', bg:'#D7E3FC', surface:'#F5F8FD', raised:'#EDF2FB', text:'#1F2B57', muted:'#4C64AB', accent:'#5570BF', border:'#B6CCFE', user:'#F2F6FC', ai:'#FAFBFE', shadow:'rgba(47,56,96,.16)', font:'nanumgothic'},
  circuit: {name:'바다 신호 · Sea Signal', description:'한 색으로 빛나는 단말기 — 그물 점으로 찍힌 달밤 바다와 칩 도면, 파형, 기록 표', bg:'#09080E', surface:'#12101C', raised:'#1D1A2C', text:'#E3E1F5', muted:'#9F9ABF', accent:'#9C93FF', border:'#37325A', user:'#15121F', ai:'#0E0C15', shadow:'rgba(0,0,0,.45)', font:'nanumgothic'},
  holo: {name:'홀로그램 98 · Hologram 98', description:'옛날 컴퓨터의 각진 창에 띄운 조각난 해와 밤바다 — 메시지로 그린 소리 결, 작업 표시줄', bg:'#08090B', surface:'#111418', raised:'#1B2025', text:'#E8ECEC', muted:'#98A3A5', accent:'#6CCBC8', border:'#2B4648', user:'#0E1114', ai:'#0B0D0F', shadow:'rgba(0,0,0,.45)', font:'nanumgothic'},
});
// v0.12.0: previous default palettes (exact values only) are upgraded to the new concept palettes; personalised ones are kept.
const LEGACY_DEFAULTS=Object.freeze([
  {paper:{bg:'#FAF9F6',surface:'#FFFFFF',raised:'#F8F6F2',text:'#332D28',muted:'#746B62',accent:'#86664E',border:'#DCD3C5',user:'#F5F1EA',ai:'#FFFFFF'},
   nocturne:{bg:'#161C25',surface:'#222A36',raised:'#2A3442',text:'#E5E8ED',muted:'#AFBACB',accent:'#A9BEDB',border:'#465366',user:'#29384B',ai:'#202936'},
   porcelain:{bg:'#FFFFFF',surface:'#FFFFFF',raised:'#F5F8FC',text:'#263548',muted:'#617285',accent:'#2F5F9C',border:'#BCD0E4',user:'#F4F8FD',ai:'#FFFFFF'},
   studio:{bg:'#E6EAE4',surface:'#F9FBF7',raised:'#EFF3EC',text:'#303C35',muted:'#59685F',accent:'#4C6B59',border:'#C4D0C4',user:'#DEE8DE',ai:'#F9FBF7'}},
  {paper:{bg:'#F3EFE6',surface:'#FFFCF6',raised:'#F8F3E9',text:'#332D28',muted:'#746B62',accent:'#86664E',border:'#D9CDBE',user:'#EAE0D3',ai:'#FFFCF6'}},
]);
// v0.3.14: every typeface is a remotely hosted web font. Nothing is bundled, and a
// stylesheet is requested only while its font is selected and the design module is ON.
const GF=q=>`https://fonts.googleapis.com/css2?family=${q}&display=swap`;
const JSD='https://cdn.jsdelivr.net/gh/';
// v1.1.0: 굵기 9단계를 모두 가진 눈누 글꼴(페이퍼로지·프리젠테이션). 선언만 해 두고, 쓰는 굵기 파일만 내려받는다.
const NINE=[[100,'1Thin'],[200,'2ExtraLight'],[300,'3Light'],[400,'4Regular'],[500,'5Medium'],[600,'6SemiBold'],[700,'7Bold'],[800,'8ExtraBold'],[900,'9Black']];
const GOTHIC='"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const SERIF='"AppleMyungjo", "Noto Serif KR", "Batang", serif';
export const FONTS = {
 nanummyeongjo:{name:'나눔명조',category:'serif',source:'web',css:GF('Nanum+Myeongjo:wght@400;700;800'),family:`"Nanum Myeongjo", ${SERIF}`},
 nanumbarun:{name:'나눔바른고딕',category:'gothic',source:'web',css:JSD+'moonspam/NanumBarunGothic@1.2/nanumbarungothicsubset.css',family:`"NanumBarunGothic", ${GOTHIC}`},
 nanumgothic:{name:'나눔고딕',category:'gothic',source:'web',css:GF('Nanum+Gothic:wght@400;700;800'),family:`"Nanum Gothic", ${GOTHIC}`},
 pretendard:{name:'프리텐다드',category:'gothic',source:'web',css:JSD+'orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.css',family:`"Pretendard", ${GOTHIC}`},
 kopubdotum:{name:'KoPub 돋움',category:'gothic',source:'web',css:JSD+'adrinerDP/font-kopubworld@28997aceeb0fa6322357b03b63aaf292e74868f4/css/dotum.css',family:`"KoPubWorld Dotum", ${GOTHIC}`},
 nanumsquareround:{name:'나눔스퀘어라운드',category:'gothic',source:'web',css:JSD+'innks/NanumSquareRound@1c6bf0ee5e0e17e2552311aac31ba157dcb805e8/nanumsquareround.min.css',family:`"NanumSquareRound", ${GOTHIC}`},
 notoserif:{name:'Noto Serif KR',category:'serif',source:'web',css:GF('Noto+Serif+KR:wght@200..900'),family:`"Noto Serif KR", ${SERIF}`},
 nanumgothiccoding:{name:'나눔고딕코딩',category:'gothic',source:'web',css:GF('Nanum+Gothic+Coding:wght@400;700'),family:`"Nanum Gothic Coding", "D2Coding", monospace`},
 ibmplex:{name:'IBM Plex Sans KR',category:'gothic',source:'web',css:GF('IBM+Plex+Sans+KR:wght@100;200;300;400;500;600;700'),family:`"IBM Plex Sans KR", ${GOTHIC}`},
 ridibatang:{name:'리디바탕',category:'serif',source:'web',face:{family:'RIDIBatang',url:JSD+'projectnoonnu/noonfonts_twelve@1.0/RIDIBatang.woff',format:'woff'},family:`"RIDIBatang", ${SERIF}`},
 kopubbatang:{name:'KoPub 바탕',category:'serif',source:'web',css:JSD+'adrinerDP/font-kopubworld@28997aceeb0fa6322357b03b63aaf292e74868f4/css/batang.css',family:`"KoPubWorld Batang", ${SERIF}`},
 hahmlet:{name:'함렡',category:'serif',source:'web',css:GF('Hahmlet:wght@100..900'),family:`"Hahmlet", ${SERIF}`},
 busandandi:{name:'부산단디명조',category:'serif',source:'web',face:[300,500,700].map((weight,i)=>({family:'BusanDandiMyeongjo',url:JSD+`Project-Noonnu/2610132210@l-2/l/부산단디명조${'LMB'[i]}.woff2`,format:'woff2',weight})),family:`"BusanDandiMyeongjo", ${SERIF}`},
 zenserif:{name:'Zen Old Mincho',category:'serif',source:'web',css:GF('Zen+Old+Mincho:wght@400;500;600;700;900'),family:`"Zen Old Mincho", ${SERIF}`},
 paperlogy:{name:'페이퍼로지',category:'gothic',source:'web',face:NINE.map(([weight,f])=>({family:'Paperozi',url:JSD+`projectnoonnu/2408-3@1.0/Paperlogy-${f}.woff2`,format:'woff2',weight})),family:`"Paperozi", ${GOTHIC}`},
 suit:{name:'수트 (SUIT)',category:'gothic',source:'web',css:JSD+'sun-typeface/SUIT@2/fonts/static/woff2/SUIT.css',family:`"SUIT", ${GOTHIC}`},
 freesentation:{name:'프리젠테이션',category:'gothic',source:'web',face:NINE.map(([weight,f])=>({family:'Presentation',url:JSD+`projectnoonnu/2404@1.0/Freesentation-${f}.woff2`,format:'woff2',weight})),family:`"Presentation", ${GOTHIC}`},
 maruburi:{name:'마루 부리',category:'serif',source:'web',face:[[400,'Regular'],[700,'Bold']].map(([weight,f])=>({family:'MaruBuri',url:`https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-${f}.woff2`,format:'woff2',weight})),family:`"MaruBuri", ${SERIF}`},
 gowunbatang:{name:'고운바탕',category:'serif',source:'web',css:GF('Gowun+Batang:wght@400;700'),family:`"Gowun Batang", ${SERIF}`},
 bookendbatang:{name:'북엔드 바탕',category:'serif',source:'web',face:[[400,'R'],[700,'SB']].map(([weight,f])=>({family:'BookendBatang',url:JSD+`projectnoonnu/2410-2@1.0/TTBookendBatang${f}.woff2`,format:'woff2',weight})),family:`"BookendBatang", ${SERIF}`},
 hwalkong:{name:'HS활공명조',category:'serif',source:'web',face:{family:'HsGlidingSerif',url:JSD+'projectnoonnu/2604-1@1.0/HSHwalkongSerif-Regular.woff2',format:'woff2'},family:`"HsGlidingSerif", ${SERIF}`},
 gmarket:{name:'G마켓 산스',category:'decor',source:'web',face:[[300,'Light'],[500,'Medium'],[700,'Bold']].map(([weight,f])=>({family:'GmarketSans',url:JSD+`projectnoonnu/noonfonts_2001@1.1/GmarketSans${f}.woff`,format:'woff',weight})),family:`"GmarketSans", ${GOTHIC}`},
 surroundair:{name:'카페24 써라운드에어',category:'decor',source:'web',face:{family:'Cafe24SurroundAir',url:JSD+'projectnoonnu/noonfonts_2105_2@1.0/Cafe24SsurroundAir.woff',format:'woff'},family:`"Cafe24SurroundAir", ${GOTHIC}`},
 levelup:{name:'레벨업',category:'decor',source:'web',face:[[400,'regular','Regular'],[700,'regular','Bold'],[400,'italic','Italic']].map(([weight,tag,f])=>({family:'LevelUp',url:JSD+`Project-Noonnu/2610132210@levelup-${tag}/levelup-${tag}/LevelUp-${f}.woff2`,format:'woff2',weight,style:tag==='italic'?'italic':'normal'})),family:`"LevelUp", ${GOTHIC}`},
 bookkmyungjo:{name:'부크크 명조',category:'serif',source:'web',face:[[400,'Lt'],[700,'Bd']].map(([weight,f])=>({family:'BookkMyungjo',url:JSD+`projectnoonnu/noonfonts_2302@1.0/BookkMyungjo-${f}.woff2`,format:'woff2',weight})),family:`"BookkMyungjo", ${SERIF}`},
 bookkgothic:{name:'부크크 고딕',category:'gothic',source:'web',face:[[300,'Lt'],[700,'Bd']].map(([weight,f])=>({family:'BookkGothic',url:JSD+`projectnoonnu/noonfonts_2302@1.0/BookkGothic-${f}.woff2`,format:'woff2',weight})),family:`"BookkGothic", ${GOTHIC}`},
 joseongulim:{name:'조선굴림체',category:'gothic',source:'web',face:[{family:'JoseonGulim',url:JSD+'projectnoonnu/noonfonts_20-04@1.0/ChosunGu.woff',format:'woff',weight:400}],family:`"JoseonGulim", ${GOTHIC}`},
 galmuri14:{name:'갈무리14 (도트)',category:'decor',source:'web',face:[{family:'Galmuri14',url:JSD+'projectnoonnu/2506-1@1.0/Galmuri14.woff2',format:'woff2',weight:400}],family:`"Galmuri14", ${GOTHIC}`},
 badasseugi:{name:'학교안심 받아쓰기',category:'hand',source:'web',face:{family:'SchoolSafeDictation',url:JSD+'projectnoonnu/2408-5@1.0/HakgyoansimBadasseugiTTF-L.woff2',format:'woff2'},family:`"SchoolSafeDictation", ${GOTHIC}`},
 mona12:{name:'모나12',category:'decor',source:'web',css:JSD+'MonadABXY/mona-font@2026.10.09/web/mona.css',family:`"Mona12", ${GOTHIC}`},
 sanhayeop:{name:'산하엽',category:'decor',source:'web',face:{family:'Sanhayeop',url:JSD+'projectnoonnu/noonfonts_JAMO@1.0/Diphylleia-Regular.woff2',format:'woff2'},family:`"Sanhayeop", ${SERIF}`},
 gangwon:{name:'강원교육새음체',category:'decor',source:'web',face:{family:'GangwonEduSaeeum',url:JSD+'projectnoonnu/noonfonts_2201-2@1.0/GangwonEduSaeeum_OTFMediumA.woff',format:'woff'},family:`"GangwonEduSaeeum", ${GOTHIC}`},
 geulbang:{name:'그리운X국한박 글방구리체',category:'decor',source:'web',face:{family:'GeuriunXGukhanbakGeulbangGuri',url:JSD+'Project-Noonnu/2607161334@x-4/x/GriunXHangeul_Banguri-Rg.woff2',format:'woff2'},family:`"GeuriunXGukhanbakGeulbangGuri", ${GOTHIC}`},
 oswald:{name:'Oswald (영문·숫자)',category:'decor',source:'web',css:GF('Oswald:wght@200..700'),family:'"Oswald", sans-serif'},
 playfair:{name:'Playfair Display (영문·숫자)',category:'decor',source:'web',css:GF('Playfair+Display:wght@400..900'),family:'"Playfair Display", Georgia, serif'},
 specialelite:{name:'Special Elite (영문·숫자)',category:'decor',source:'web',css:GF('Special+Elite'),family:'"Special Elite", "Courier New", monospace'},
 pirataone:{name:'Pirata One (영문·숫자)',category:'decor',source:'web',css:GF('Pirata+One'),family:'"Pirata One", Georgia, serif'},
 cormorant:{name:'Cormorant Garamond (영문·숫자)',category:'decor',source:'web',css:GF('Cormorant+Garamond:ital,wght@0,400;0,600;1,400;1,500'),family:'"Cormorant Garamond", Georgia, serif'},
 system:{name:'기본 시스템 글꼴',category:'gothic',source:'system',family:'system-ui, sans-serif'},
};
export const FONT_GROUPS = Object.freeze({user:'내 글꼴',gothic:'고딕',serif:'명조·바탕',decor:'꾸밈',hand:'손글씨'});
// v1.1.0: 글꼴마다 실제로 가진 굵기. @font-face 글꼴은 선언한 파일에서 읽고, CSS 주소 글꼴은 직접 확인한 값을 적어 둔다.
const range=(a,b)=>{const r=[];for(let w=a;w<=b;w+=100)r.push(w);return r;};
const CSS_WEIGHTS={notoserif:range(200,900),nanumgothiccoding:[400,700],nanummyeongjo:[400,700,800],nanumbarun:[200,300,400,700],nanumgothic:[400,700,800],pretendard:range(100,900),kopubdotum:[300,400,700],nanumsquareround:[300,400,700,800],ibmplex:range(100,700),kopubbatang:[300,400,700],hahmlet:range(100,900),zenserif:[400,500,600,700,900],suit:range(100,900),gowunbatang:[400,700],mona12:[400,700],oswald:range(200,700),playfair:range(400,900),specialelite:[400],pirataone:[400],cormorant:[400,600]};
for(const [id,w] of Object.entries(CSS_WEIGHTS))if(FONTS[id])FONTS[id].weights=w;
// @font-face 코드에서 굵기를 읽는다. normal=400, bold=700, 'a b' 범위는 100 단위로 펼치고, 기울임 블록은 제외한다.
export function weightsFromFaceCss(css){
 const out=new Set();
 for(const m of String(css||'').matchAll(/@font-face\s*\{([^{}]*)\}/gi)){
  if(/font-style\s*:\s*(italic|oblique)/i.test(m[1]))continue;
  const v=(m[1].match(/font-weight\s*:\s*([^;}]+)/i)?.[1]||'400').trim().toLowerCase();
  if(v==='normal'){out.add(400);continue;}
  if(v==='bold'){out.add(700);continue;}
  const n=v.match(/^(\d{1,4})(?:\s+(\d{1,4}))?$/);if(!n)continue;
  const a=Number(n[1]),b=n[2]?Number(n[2]):a;if(a<1||b>1000||b<a)continue;
  if(!n[2]){out.add(a);continue;}
  for(const w of range(Math.ceil(a/100)*100,Math.floor(b/100)*100))out.add(w);
 }
 return out.size?[...out].sort((x,y)=>x-y):null;
}
// 글꼴이 가진 굵기 목록. null이면 알 수 없음(시스템 글꼴, 주소 방식 내 글꼴)이라 흐리게 표시하지 않는다.
export function fontWeights(id){
 const f=FONTS[id];if(!f)return null;
 if(f.weights)return f.weights;
 if(f.face)return [...new Set([].concat(f.face).filter(x=>x.style!=='italic').map(x=>Number(x.weight)||400))].sort((a,b)=>a-b);
 return null;
}
// 굵기 단계는 숫자 하나가 아니라 구간이다. 구간 안에 글꼴이 가진 굵기가 있으면 그걸 쓰고, 없으면 흐리게(exact:false) 표시한다.
export const WEIGHT_STEPS=Object.freeze([['auto','기본'],['thin','얇게'],['regular','보통'],['semi','조금 굵게'],['bold','굵게']]);
export const UNDERLINES=Object.freeze([['none','없음'],['solid','실선'],['dotted','점선'],['marker','형광펜']]);
const BANDS={thin:[300,200,100],regular:[400],semi:[600,500],bold:[700,800,900]};
const NOMINAL={thin:300,regular:400,semi:600,bold:700};
export function resolveWeight(fontId,step){
 if(!step||step==='auto')return {value:null,exact:true};
 const ws=fontWeights(fontId);
 if(!ws)return {value:NOMINAL[step],exact:true};
 const hit=BANDS[step].find(w=>ws.includes(w));
 return hit?{value:hit,exact:true}:{value:NOMINAL[step],exact:false};
}
// 강조(*…*)는 기울임 + 지문보다 한 단계 굵게. 더 굵게 할 수 있는 굵기가 없으면(이미 굵게이거나 굵기가 하나뿐인 글꼴) 포인트 색으로 구분한다.
export function emphasisOf(fontId,narrationStep){
 const order=['thin','regular','semi','bold'];
 const i=order.indexOf(!narrationStep||narrationStep==='auto'?'regular':narrationStep);
 for(let j=i+1;j<order.length;j++){const r=resolveWeight(fontId,order[j]);if(r.exact)return {mode:'weight',value:r.value};}
 return {mode:'color',value:null};
}
// v0.24.0: 사용자가 직접 더하는 웹폰트(최대 20개). CSS 주소 / @font-face 코드 / 글꼴 파일 주소 세 가지.
export const USER_FONT_MAX=20;
const FACE_PROPS=new Set(['font-family','src','font-weight','font-style','font-display','unicode-range','font-stretch']);
const okUrl=u=>/^https:\/\/[^\s'")(]+$/i.test(u)&&u.length<=500;
const cleanName=v=>String(v||'').replace(/[\u0000-\u001f<>{}"'`\\;]/g,'').trim().slice(0,60);
// @font-face 코드를 안전한 항목만 남겨 다시 만듭니다. 외부 @import, javascript:, 비 https 주소는 모두 버립니다.
export function sanitizeFontFaceCode(code){
 const out=[];let family='';
 for(const m of String(code||'').slice(0,20000).matchAll(/@font-face\s*\{([^{}]*)\}/gi)){
  const decls=[];
  for(const d of m[1].split(';')){
   const i=d.indexOf(':');if(i<0)continue;
   const prop=d.slice(0,i).trim().toLowerCase();let val=d.slice(i+1).trim();
   if(!FACE_PROPS.has(prop)||!val||/[<>{}\\]|expression|javascript:/i.test(val))continue;
   if(prop==='src'){
    const parts=[...val.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)(\s*format\(\s*(['"]?)([a-z0-9-]+)\4\s*\))?/gi)].filter(x=>okUrl(x[2].trim()));
    if(!parts.length)continue;
    val=parts.map(x=>`url('${x[2].trim()}')${x[5]?` format('${x[5]}')`:''}`).join(',');
   }
   if(prop==='font-family'){const f=cleanName(val.replace(/^["']|["']$/g,''));if(!f)continue;family=family||f;val=`'${f}'`;}
   decls.push(`${prop}:${val}`);
  }
  if(decls.some(x=>x.startsWith('src:'))&&decls.some(x=>x.startsWith('font-family:'))){if(!decls.some(x=>x.startsWith('font-display:')))decls.push('font-display:swap');out.push(`@font-face{${decls.join(';')}}`);}
 }
 return out.length?{css:out.join('\n'),family}:null;
}
const FILE_FORMAT={woff2:'woff2',woff:'woff',ttf:'truetype',otf:'opentype'};
// 저장된 목록을 검사해 정돈합니다. 잘못된 항목은 조용히 버립니다.
export function normalizeUserFonts(raw){
 const list=[];const ids=new Set();
 for(const r of Array.isArray(raw)?raw:[]){
  if(list.length>=USER_FONT_MAX)break;
  const kind=['css','face','file'].includes(r?.kind)?r.kind:null;if(!kind)continue;
  let id=String(r.id||'');if(!/^u[0-9a-z]{1,10}$/.test(id)||ids.has(id))id='u'+Math.random().toString(36).slice(2,8);
  const name=cleanName(r.name),family=cleanName(r.family);
  if(kind==='face'){const f=sanitizeFontFaceCode(r.code);if(!f)continue;list.push({id,kind,name:name||f.family||'내 글꼴',family:f.family||family,code:f.css});}
  else{if(!okUrl(String(r.url||'').trim())||!family)continue;if(kind==='file'&&!FILE_FORMAT[String(r.url).split(/[?#]/)[0].split('.').pop().toLowerCase()])continue;list.push({id,kind,name:name||family,family,url:String(r.url).trim()});}
  ids.add(id);
 }
 return list;
}
export const userFontId=u=>`user-${u.id}`;
// FONTS에 내 글꼴을 등록합니다. normalizeDesign보다 먼저 불러야 고른 글꼴이 유지됩니다.
export function setUserFonts(list){
 for(const k of Object.keys(FONTS))if(k.startsWith('user-'))delete FONTS[k];
 for(const u of list){
  const base={name:u.name,category:'user',source:'web',family:`"${u.family}", ${GOTHIC}`,userFont:true};
  if(u.kind==='css')FONTS[userFontId(u)]={...base,css:u.url};
  else if(u.kind==='face')FONTS[userFontId(u)]={...base,cssText:u.code,weights:weightsFromFaceCss(u.code)};
  else FONTS[userFontId(u)]={...base,face:[{family:u.family,url:u.url,format:FILE_FORMAT[u.url.split(/[?#]/)[0].split('.').pop().toLowerCase()]}]};
 }
}

const clamp = (v,min,max,fallback) => v!==undefined && v!==null && v!=='' && Number.isFinite(Number(v))? Math.min(max,Math.max(min,Number(v))): fallback;
const safeHex=(v, fallback)=>typeof v==='string' && /^#[0-9a-fA-F]{6}$/.test(v)?v:fallback;
const PALETTE_KEYS=['bg','surface','raised','text','muted','accent','border','user','ai'];
export const DIALOGUE_FOLLOW=new Set(['paper','porcelain','studio','yuanchuang','onebit','neon','yeobaek','stamp','journal','veil','nightcap','instant','film','digicam','viewfinder','hkplate','hkprint','advent','xstitch','xcard','dotsim','lace','circuit','holo']);
// v1.17.1: 대사 색 '따라가기'(null)일 때 실제로 쓰는 색. 네온은 어두운 바탕 위 대사가 본문보다 밝게 읽히도록 강조색을 흰색 쪽으로 70% 섞는다.
// v1.21.0: 정크 저널·베일은 강조색이 옅은 종이색이라 대사는 강조색을 검은색 쪽으로 32%·36% 섞어 읽히게 한다. 어드벤트 하우스는 10%.
const FOLLOW_DARKEN={journal:.32,veil:.36,advent:.1,dotsim:.14,lace:.14};
export function followDialogue(theme,accent){if(FOLLOW_DARKEN[theme]&&/^#[0-9a-f]{6}$/i.test(accent||'')){const k=1-FOLLOW_DARKEN[theme],m=i=>Math.round(parseInt(accent.slice(i,i+2),16)*k).toString(16).padStart(2,'0');return `#${m(1)}${m(3)}${m(5)}`.toUpperCase();}if(theme!=='neon'||!/^#[0-9a-f]{6}$/i.test(accent||''))return accent;const m=i=>Math.round(parseInt(accent.slice(i,i+2),16)*.3+255*.7).toString(16).padStart(2,'0');return `#${m(1)}${m(3)}${m(5)}`.toUpperCase();}
const DEFAULT={theme:'paper',dialogueColors:{},font:'nanummyeongjo',dialogueFont:'nanummyeongjo',size:17,lineHeight:1.85,letterSpacing:0,paragraphSpacing:14,palettes:{},iconStyle:'outline',iconTone:'neutral'};
// v1.1.0: 지문·대사 각각의 굵기(기본=테마 기본 그대로)·기울임·밑줄. 강조 서식은 기본 꺼짐.
export function normalizeTextStyle(raw){return {weight:WEIGHT_STEPS.some(([v])=>v===raw?.weight)?raw.weight:'auto',italic:raw?.italic===true,underline:UNDERLINES.some(([v])=>v===raw?.underline)?raw.underline:'none'};}
function normalizePalette(raw,theme){const palette={};for(const key of PALETTE_KEYS)palette[key]=safeHex(raw?.[key],THEMES[theme][key]);return palette;}
// v1.9.0: 내 컬러 프리셋. 테마별 팔레트 9색 + 대사·형광펜 색(null=강조색 따라가기)을 이름 붙여 저장해 두고 갈아끼운다.
export const MY_PALETTE_MAX=40;
const PRESET_NAME_MAX=24;
const SHARE_PREFIX='DARAK-COLOR-1:';
function presetId(){return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2,7)}`;}
export const MARKER_PCT_DEFAULT=16,MARKER_PCT_MIN=4,MARKER_PCT_MAX=40;
// 형광펜 농도: 숫자면 4~40 사이 정수, 아니면 null(기본값 사용).
export function markerPctOf(v){const n=Number(v);return v===null||v===undefined||v===''||!Number.isFinite(n)?null:Math.round(Math.min(MARKER_PCT_MAX,Math.max(MARKER_PCT_MIN,n)));}
export function normalizePreset(raw){
 if(!raw||typeof raw!=='object'||!Object.hasOwn(THEMES,raw.theme))return null;
 const name=String(raw.name??'').replace(/\s+/g,' ').trim().slice(0,PRESET_NAME_MAX)||'이름 없음';
 // v1.16.0: 그라데이션도 프리셋에 담는다. 예전 프리셋(gradient 없음)은 null이라 적용해도 지금 그라데이션을 건드리지 않는다.
 return {id:typeof raw.id==='string'&&/^[\w-]{1,40}$/.test(raw.id)?raw.id:presetId(),name,theme:raw.theme,palette:normalizePalette(raw.palette,raw.theme),dialogue:safeHex(raw.dialogue,null),marker:safeHex(raw.marker,null),markerStrength:markerPctOf(raw.markerStrength),gradient:raw.gradient&&typeof raw.gradient==='object'?normalizeThemeGradient(raw.gradient):null};
}
export function normalizeSavedPalettes(list){
 const out=[],seen=new Set();
 for(const item of Array.isArray(list)?list:[]){const p=normalizePreset(item);if(!p)continue;if(seen.has(p.id))p.id=presetId();seen.add(p.id);out.push(p);if(out.length>=MY_PALETTE_MAX)break;}
 return out;
}
// 지금 보고 있는 테마의 색을 프리셋 하나로 만든다(아직 목록에 넣지 않음).
export function presetFromDesign(raw,name){const d=normalizeDesign(raw);return normalizePreset({name,theme:d.theme,palette:d.palettes[d.theme],dialogue:d.dialogueColors[d.theme]||null,marker:d.markerColors[d.theme]||null,markerStrength:d.markerStrength[d.theme],gradient:d.gradients[d.theme]});}
// 프리셋을 그 테마에 입힌다. 현재 테마와 다르면 그 테마로 바꾼다.
export function applyPreset(raw,preset){
 const p=normalizePreset(preset);const current=normalizeDesign(raw);if(!p)return current;
 return normalizeDesign({...current,theme:p.theme,palettes:{...current.palettes,[p.theme]:{...p.palette}},dialogueColors:{...current.dialogueColors,[p.theme]:p.dialogue},markerColors:{...current.markerColors,[p.theme]:p.marker},markerStrength:{...current.markerStrength,[p.theme]:p.markerStrength},gradients:p.gradient?{...current.gradients,[p.theme]:p.gradient}:current.gradients});
}
// 그라데이션이 없는 구형 프리셋은 적용 시 현재 값을 유지하므로 명시적인 끄기와 구분한다.
export function samePreset(a,b){if(!a||!b||a.theme!==b.theme)return false;return PALETTE_KEYS.every(k=>a.palette[k].toLowerCase()===b.palette[k].toLowerCase())&&(a.dialogue||'').toLowerCase()===(b.dialogue||'').toLowerCase()&&(a.marker||'').toLowerCase()===(b.marker||'').toLowerCase()&&(a.markerStrength??null)===(b.markerStrength??null)&&JSON.stringify(a.gradient??null)===JSON.stringify(b.gradient??null);}
const b64urlEncode=str=>{const bytes=new TextEncoder().encode(str);let bin='';for(const b of bytes)bin+=String.fromCharCode(b);return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
const b64urlDecode=str=>{const bin=atob(str.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((str.length+3)%4));return new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0)));};
// 공유 코드: 한 줄짜리 글자. 게시판·메신저에 그대로 붙여 넣을 수 있다.
export function encodePreset(preset){const p=normalizePreset(preset);if(!p)return '';return SHARE_PREFIX+b64urlEncode(JSON.stringify({n:p.name,t:p.theme,p:PALETTE_KEYS.map(k=>p.palette[k].slice(1)),d:p.dialogue?.slice(1)||null,m:p.marker?.slice(1)||null,...(p.markerStrength!=null?{ms:p.markerStrength}:{}),...(p.gradient?{g:p.gradient}:{})}));}
// 붙여 넣은 글 안의 공유 코드를 모두 찾아 읽는다(앞뒤에 다른 글이 있어도 된다). 읽지 못한 코드 수도 돌려준다.
export function decodePresets(text){
 const found=[];let bad=0;
 for(const m of String(text??'').matchAll(/DARAK-COLOR-1:([A-Za-z0-9_-]{8,2000})/g)){
  try{const v=JSON.parse(b64urlDecode(m[1]));if(!Array.isArray(v.p)||v.p.length!==PALETTE_KEYS.length)throw Error();const hex=x=>typeof x==='string'&&/^[0-9a-fA-F]{6}$/.test(x)?`#${x.toUpperCase()}`:null;if(v.p.some(x=>!hex(x)))throw Error();
   const p=normalizePreset({name:v.n,theme:v.t,palette:Object.fromEntries(PALETTE_KEYS.map((k,i)=>[k,hex(v.p[i])])),dialogue:hex(v.d),marker:hex(v.m),markerStrength:v.ms,gradient:v.g&&typeof v.g==='object'?v.g:null});if(!p)throw Error();found.push(p);}
  catch{bad++;}
 }
 return {presets:found,bad};
}
// 미리보기와 가져오기가 같은 기준을 쓰도록, 확인 전에는 저장 목록을 바꾸지 않는다.
export function planPresetImport(text,saved=[]){
 const {presets,bad}=decodePresets(text),list=[...saved],added=[],byTheme=new Map();
 let dup=0,full=0;
 for(const p of presets){
  const existing=list.find(q=>samePreset(q,p));
  if(existing)dup++;
  else if(list.length>=MY_PALETTE_MAX){full++;byTheme.set(p.theme,null);continue;}
  else {list.push(p);added.push(p);}
  // 같은 테마에 서로 다른 프리셋이 들어오면 적용할 색은 직접 고른다.
  const item=existing||p;
  if(!byTheme.has(p.theme))byTheme.set(p.theme,item);
  else if(byTheme.get(p.theme)!==item)byTheme.set(p.theme,null);
 }
 const auto=[...byTheme.values()].filter(p=>{
  const g=p?.gradient;
  return g?.on && g.mode==='part' && Object.values(g.parts).some(part=>part.on);
 });
 return {presets,bad,added,dup,full,auto};
}
export function normalizeDesign(raw={}){
 const theme=Object.hasOwn(THEMES,raw.theme)?raw.theme:(raw.theme==='midnight'?'nocturne':raw.theme==='sage'?'studio':'paper');
 const legacyFont={noto:'nanumgothic',nanum:'nanummyeongjo',gowun:'gowunbatang',basicgothic:'nanumgothic',seoulhangang:'nanummyeongjo',yeonseong:'nanumgothic'};
 const candidate=legacyFont[raw.font]||raw.font;
 const font=Object.hasOwn(FONTS,candidate)?candidate:THEMES[theme].font;
 const dialogueCandidate=legacyFont[raw.dialogueFont]||raw.dialogueFont;
 const dialogueFont=Object.hasOwn(FONTS,dialogueCandidate)?dialogueCandidate:font;
 const palettes={};for(const id of Object.keys(THEMES))palettes[id]=normalizePalette(raw.palettes?.[id]||(id===theme?raw.custom:undefined),id);
 // v0.12.0: upgrade only exact legacy defaults (older low-contrast fixes are covered because those values are legacy defaults too).
 const sameHex=(p,q)=>Object.keys(q).every(k=>p[k]?.toLowerCase()===q[k].toLowerCase());
 for(const set of LEGACY_DEFAULTS)for(const [id,old] of Object.entries(set))if(sameHex(palettes[id],old))palettes[id]=normalizePalette(null,id);
 const lowContrast={paper:{border:['#E5DED3','#E0DACB']},porcelain:{muted:['#697C91','#5A6683']},studio:{muted:['#66786D','#5F6776'],accent:['#547662','#46627F']},yuanchuang:{muted:['#857C71','#6E665C']},yeobaek:{muted:['#7E8280','#666A68']}};
 for(const [id,keys] of Object.entries(lowContrast))for(const [k,[from,to]] of Object.entries(keys))if(palettes[id][k].toLowerCase()===from.toLowerCase())palettes[id][k]=to;
 // v1.18.1: 여백 기본 바탕을 한지 미색에서 흰색 계열로 바꿨다. 바탕 6칸이 예전 기본값 그대로면(컬러칩으로 강조색만 바꾼 경우 포함) 한 번만 새 바탕으로 옮기고, 강조색·글자색은 그대로 둔다.
 if(raw.yeobaekBg!==2){const old={bg:'#F3EFE7',surface:'#FAF7F1',raised:'#EEEAE1',border:'#DDD7CB',user:'#F1EDE4',ai:'#F7F3EB'};if(sameHex(palettes.yeobaek,old))for(const k of Object.keys(old))palettes.yeobaek[k]=THEMES.yeobaek[k];}
 const dialogueDefaults={paper:'#7A5C44',nocturne:'#F6F8FB',porcelain:'#2A4E9C',studio:'#46627F',mukun:'#161512',yuanchuang:'#B23A33',najeon:'#BFE0D5',onebit:'#1C1C1C',neon:'#EEF7D8',yeobaek:'#264A40',stamp:'#6E6457',journal:'#6A5C43',mirror:'#DE5C68',veil:'#746344',nightcap:'#FF84AB',instant:'#D34E72',film:'#B5301C',digicam:'#D83C74',viewfinder:'#D8221B',hkplate:'#C8141F',hkprint:'#BE3A32',advent:'#AF4F61',xstitch:'#B3232D',xcard:'#C2302B',dotsim:'#566794',lace:'#5570BF',circuit:'#9C93FF',holo:'#6CCBC8'};
 const legacyDialogue={paper:'#79543B',nocturne:'#9EC5FF',porcelain:'#315F95',studio:'#396750',mukun:'#161512',yuanchuang:'#B23A33',najeon:'#BFE0D5',onebit:'#1C1C1C',neon:'#EEF7D8',yeobaek:'#264A40',stamp:'#6E6457',journal:'#6A5C43',mirror:'#DE5C68',veil:'#746344',nightcap:'#FF84AB',instant:'#D34E72',film:'#B5301C',digicam:'#D83C74',viewfinder:'#D8221B',hkplate:'#C8141F',hkprint:'#BE3A32',advent:'#AF4F61',xstitch:'#B3232D',xcard:'#C2302B',dotsim:'#566794',lace:'#5570BF',circuit:'#9C93FF',holo:'#6CCBC8'};
 const dialogueColors={};for(const id of Object.keys(THEMES))dialogueColors[id]=raw.dialogueColors?.[id]===null?null:safeHex(raw.dialogueColors?.[id],dialogueDefaults[id]);
 // v0.3.14: the old Nocturne dialogue default was indistinguishable from body text (1.19:1). Move only that exact default.
 if(dialogueColors.nocturne?.toUpperCase()==='#CAD6F1')dialogueColors.nocturne=dialogueDefaults.nocturne;
 for(const id of Object.keys(THEMES))if(dialogueColors[id]&&dialogueColors[id].toUpperCase()===legacyDialogue[id].toUpperCase())dialogueColors[id]=dialogueDefaults[id];
 // v1.6.0: 대사 색은 기본으로 컬러칩의 강조색을 따라간다(null). 테마 기본값과 같은 값은 '따라가기'로 옮기고, 직접 고른 색만 남긴다.
 // Nocturne은 기본이 흰 대사 + 자막 배경이라 처음엔 따라가지 않지만, 사용자가 켜면(null) 따라간다(v1.15.2).
 for(const id of DIALOGUE_FOLLOW)if(dialogueColors[id]&&dialogueColors[id].toUpperCase()===dialogueDefaults[id].toUpperCase())dialogueColors[id]=null;
 // v1.4.0: 형광펜 색은 테마별로 따로 고른다. 비어 있으면(null) 예전처럼 그 테마의 강조색을 따라간다.
 const markerColors={};for(const id of Object.keys(THEMES))markerColors[id]=safeHex(raw.markerColors?.[id],null);
 // v1.18.0: 형광펜 농도(%)도 테마별. 비어 있으면(null) 기본 16%. Nocturne 대사는 이 값의 절반을 쓴다.
 const markerStrength={};for(const id of Object.keys(THEMES))markerStrength[id]=markerPctOf(raw.markerStrength?.[id]);
 return {replyDuration:raw.replyDuration===true,replyPair:raw.replyPair===true,replyPersonaFirst:raw.replyPersonaFirst===true,nightcap:['club','pub','late'].includes(raw.nightcap)?raw.nightcap:'club',yeobaekBg:2,photoFx:{onebit:raw.photoFx?.onebit==='orig'?'orig':'mono',neon:raw.photoFx?.neon==='orig'?'orig':'glitch',journal:raw.photoFx?.journal==='orig'?'orig':'fade'},vnBox:normalizeVnBoxes(raw.vnBox),grain:raw.grain===true,vignette:raw.vignette===true,entrance:['fade','rise'].includes(raw.entrance)?raw.entrance:'off',theme,font,dialogueFont,dialogueColors,markerColors,markerStrength,size:clamp(raw.size,10,23,DEFAULT.size),lineHeight:clamp(raw.lineHeight,1.4,2.4,DEFAULT.lineHeight),letterSpacing:clamp(raw.letterSpacing,-.6,1.8,DEFAULT.letterSpacing),paragraphSpacing:clamp(raw.paragraphSpacing,0,32,DEFAULT.paragraphSpacing),palettes,custom:palettes[theme],iconStyle:['outline','soft','minimal'].includes(raw.iconStyle)?raw.iconStyle:DEFAULT.iconStyle,iconTone:['neutral','accent'].includes(raw.iconTone)?raw.iconTone:DEFAULT.iconTone,dropCap:raw.dropCap!==false,typing:raw.typing!==false,photoSize:['off','sm','md','lg'].includes(raw.photoSize)?raw.photoSize:'md',narrationStyle:normalizeTextStyle(raw.narrationStyle),dialogueStyle:normalizeTextStyle(raw.dialogueStyle),emphasis:raw.emphasis===true,dialogueBg:raw.dialogueBg!==false,savedPalettes:normalizeSavedPalettes(raw.savedPalettes),gradients:normalizeGradients(raw.gradients,Object.keys(THEMES))};
}
// A theme switch changes only the palette + layout. Typography and all theme palettes survive.
// v1.27.0: 비주얼노벨 테마의 대사창 모양. 비어 있는 값(null)은 테마 기본을 따른다.
export const VN_BOX_THEMES=['dotsim','lace','circuit','holo'];
export const VN_BORDERS=[['theme','테마 기본'],['line','한 줄'],['double','두 줄'],['round','둥근 줄'],['none','없음']];
export function normalizeVnBox(b){const font=b?.font;return {color:safeHex(b?.color,null),ink:safeHex(b?.ink,null),alpha:Math.round(clamp(b?.alpha,30,100,100)),border:VN_BORDERS.some(([k])=>k===b?.border)?b.border:'theme',font:font&&Object.hasOwn(FONTS,font)?font:null,size:Math.round(clamp(b?.size,80,150,100)/5)*5};}
function normalizeVnBoxes(raw){return Object.fromEntries(VN_BOX_THEMES.map(id=>[id,normalizeVnBox(raw?.[id])]));}
const mixTo=(hex,to,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*(1-k)+parseInt(to.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('').toUpperCase();
const ratioOf=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
// 창 색을 바꿔도 글자가 읽히게: 글자색을 직접 고르지 않았고 대비가 모자라면 검은색이나 흰색 쪽으로 옮긴다.
const readable=(hex,on,min)=>{if(ratioOf(hex,on)>=min)return hex;const to=luminance(on)>.35?'#000000':'#FFFFFF';for(let k=.2;k<1;k+=.2){const c=mixTo(hex,to,k);if(ratioOf(c,on)>=min)return c;}return to;};
export function vnBoxVars(d){
 if(!VN_BOX_THEMES.includes(d.theme))return {};
 const b=d.vnBox[d.theme],p=d.custom,own=b.color||p.ai,talk=d.dialogueColors[d.theme]||followDialogue(d.theme,p.accent);
 const vars={vnInk:mixTo(p.accent,schemeOf(p)==='dark'?'#000000':'#1E2540',.45),vnAlpha:`${b.alpha}%`};
 const pair=pairOf(d.theme,p.accent);if(pair)vars.vnPair=pair;
 if(b.color)vars.vnColor=b.color;
 // 비치는 창은 뒤의 배경색이 섞인 색을 기준으로 잰다.
 const on=mixTo(p.bg,own,b.alpha/100);
 if(b.color||b.ink||b.alpha<100){vars.vnText=b.ink||readable(p.text,on,7);vars.vnTalk=readable(talk,on,4.5);vars.vnMuted=readable(p.muted,on,4.5);}
 if(b.font)vars.vnFont=FONTS[b.font].family;
 if(b.size!==100)vars.vnSize=String(b.size/100);
 return vars;
}
export function selectTheme(raw,id){if(!THEMES[id])return normalizeDesign(raw);return normalizeDesign({...normalizeDesign(raw),theme:id});}
export function resetPalette(raw,id){const current=normalizeDesign(raw);if(!THEMES[id])return current;return normalizeDesign({...current,palettes:{...current.palettes,[id]:normalizePalette(null,id)},gradients:{...current.gradients,[id]:defaultThemeGradient()}});}
const STYLE_ID='ttk-full-theme-runtime';
const FONT_ATTR='data-ttk-font';
// Keeps exactly the stylesheets of the fonts in use. Idempotent, so live slider/colour edits never re-request a font.
export function syncFontSources(ids=[]){
 const wanted=new Set(ids.filter(id=>FONTS[id]&&(FONTS[id].css||FONTS[id].face||FONTS[id].cssText)));
 for(const node of document.head.querySelectorAll(`[${FONT_ATTR}]`)){if(wanted.has(node.getAttribute(FONT_ATTR)))wanted.delete(node.getAttribute(FONT_ATTR));else node.remove();}
 for(const id of wanted){
  const f=FONTS[id];let node;
  if(f.css){node=document.createElement('link');node.rel='stylesheet';node.href=f.css;node.crossOrigin='anonymous';}
  else{node=document.createElement('style');node.textContent=fontFaceCss(f);}
  node.setAttribute(FONT_ATTR,id);document.head.append(node);
 }
}
// v0.23: font picker previews. Separate attribute so syncFontSources never removes a preview the list still shows.
const PREVIEW_ATTR='data-ttk-font-pv';
export function fontPreviewNode(id){
 const f=FONTS[id];if(!f||!(f.css||f.face||f.cssText))return;
 if(document.head.querySelector(`[${PREVIEW_ATTR}="${id}"]`))return;
 let node;
 if(f.css){node=document.createElement('link');node.rel='stylesheet';node.href=f.css;node.crossOrigin='anonymous';}
 else{node=document.createElement('style');node.textContent=fontFaceCss(f);}
 node.setAttribute(PREVIEW_ATTR,id);document.head.append(node);
}
export function clearFontPreviews(){document.head.querySelectorAll(`[${PREVIEW_ATTR}]`).forEach(n=>n.remove());}
function fontFaceCss(f){if(f.cssText)return f.cssText;return [].concat(f.face).map(face=>`@font-face{font-family:'${face.family}';src:url('${encodeURI(face.url)}') format('${face.format}');font-weight:${face.weight||400};font-style:${face.style||'normal'};font-display:swap}`).join('\n');}
function luminance(hex){const v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];}
export function schemeOf(palette){return luminance(palette.bg)<.3?'dark':'light';}
const ROOT_ATTRS=['data-ttk-theme','data-ttk-icon-style','data-ttk-icon-tone','data-ttk-scheme','data-ttk-dropcap','data-ttk-photo','data-ttk-narr-w','data-ttk-dlg-w','data-ttk-narr-i','data-ttk-dlg-i','data-ttk-narr-u','data-ttk-dlg-u','data-ttk-emph','data-ttk-grain','data-ttk-vignette','data-ttk-enter','data-ttk-dlg-bg','data-ttk-grad','data-ttk-photo-fx','data-ttk-nightcap','data-ttk-persona-first','data-ttk-vn-border','data-ttk-vn-narrow'];
export const PHOTO_SIZES=[['off','끄기'],['sm','작게'],['md','기본'],['lg','크게']];
// v0.11.0: while the design is ON, the original ST theme's user CSS (#custom-style) is switched off so it
// cannot decide avatar size/position or message structure. media="not all" survives ST rewriting the
// style's contents on a theme switch; it is removed again when the design is turned off.
const ORIGINAL_CSS_ID='custom-style', MUTE_ATTR='data-ttk-muted';
let originalObserver=null;
function muteOriginal(node){if(!node||node.hasAttribute(MUTE_ATTR))return;node.setAttribute(MUTE_ATTR,node.getAttribute('media')??'');node.setAttribute('media','not all');}
export function setOriginalThemeCss(muted){
 const node=document.getElementById(ORIGINAL_CSS_ID);
 if(muted){
  muteOriginal(node);
  if(!originalObserver&&typeof MutationObserver!=='undefined'){originalObserver=new MutationObserver(()=>muteOriginal(document.getElementById(ORIGINAL_CSS_ID)));originalObserver.observe(document.head,{childList:true});}
 }else{
  originalObserver?.disconnect();originalObserver=null;
  if(node?.hasAttribute(MUTE_ATTR)){const prev=node.getAttribute(MUTE_ATTR);if(prev)node.setAttribute('media',prev);else node.removeAttribute('media');node.removeAttribute(MUTE_ATTR);}
 }
}
function syncFx(id,on){let n=document.getElementById(id);if(on&&!n){n=document.createElement('div');n.id=id;n.setAttribute('aria-hidden','true');document.body?.append(n);}else if(!on)n?.remove();}
let enterObs=null;
function syncEnter(mode){
 if(enterObs){enterObs.disconnect();enterObs=null;}
 const chat=document.getElementById('chat');if(!mode||!chat||typeof MutationObserver==='undefined')return;
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
 // 채팅을 불러올 때처럼 한꺼번에 많이 들어올 때는 건너뛰고, 새 메시지 1~2개만 등장 효과를 준다.
 enterObs=new MutationObserver(list=>{const add=list.flatMap(m=>[...m.addedNodes]).filter(n=>n.nodeType===1&&n.classList?.contains('mes'));if(!add.length||add.length>2)return;for(const n of add){n.classList.add('ttk-enter');n.addEventListener('animationend',()=>n.classList.remove('ttk-enter'),{once:true});}});
 enterObs.observe(chat,{childList:true});
}
// v1.17.1: 나전 자개에 컬러칩 강조색을 입힌다. 자개 무늬의 밝기(결)는 그대로 두고 색만 강조색 쪽으로 75% 옮기는 SVG 필터를 만들어
// 가지·틀·사진 틀·메타 줄이 filter:url(#ttk-nj-tint)로 쓴다. 테두리 그림(border-image)에도 먹도록 필터로 처리한다.
const NJ_TINT_ID='ttk-nj-tint';
function syncPearlTint(accent){
 let svg=document.getElementById(`${NJ_TINT_ID}-svg`);
 if(!accent||!/^#[0-9a-f]{6}$/i.test(accent)){svg?.remove();return;}
 const a=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16)/255),w=[.2126,.7152,.0722],L=Math.max(.05,a[0]*w[0]+a[1]*w[1]+a[2]*w[2]),s=.75;
 const rows=a.map((c,r)=>[...w.map((wi,k)=>((r===k?1-s:0)+s*(c/L)*wi).toFixed(4)),'0','0'].join(' '));
 const values=`${rows.join(' ')} 0 0 0 1 0`;
 if(!svg){const NS='http://www.w3.org/2000/svg';svg=document.createElementNS(NS,'svg');svg.id=`${NJ_TINT_ID}-svg`;svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.style.cssText='position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';const f=document.createElementNS(NS,'filter');f.id=NJ_TINT_ID;f.setAttribute('color-interpolation-filters','sRGB');const m=document.createElementNS(NS,'feColorMatrix');m.setAttribute('type','matrix');f.append(m);svg.append(f);document.body.append(svg);}
 const m=svg.querySelector('feColorMatrix');if(m.getAttribute('values')!==values)m.setAttribute('values',values);
}
export function teardownDesign(){shownTheme=null;keepThemeCss();setLayoutPin(false);syncHiresAvatars(false);syncPearlTint(null);syncArtTint(null);syncEnter(false);syncFx('ttk-fx-grain',false);syncFx('ttk-fx-vig',false);setOriginalThemeCss(false);clearFontPreviews();document.getElementById(STYLE_ID)?.remove();syncFontSources([]);for(const a of ROOT_ATTRS)document.documentElement.removeAttribute(a);}
// v1.22.3: 새 테마의 CSS가 준비될 때까지 지금 테마(shownTheme)를 그대로 보여 주고, 준비되면 한 번에 바꾼다.
// 그 사이에 바꾼 글자 크기 같은 값은 지금 테마에 바로 반영된다. 준비가 끝나면 hooks.ready()가 최신 설정으로 다시 적용한다.
let shownTheme=null,swapToken=0,hooks={ready(){},failed(){}};
const waiting=new Map();
export const displayedTheme=()=>shownTheme;
export function setThemeHooks(h){hooks={...hooks,...h};}
const themeFonts=id=>[...(id==='studio'?['playfair']:[]),...(id==='nocturne'||id==='neon'?['oswald']:[]),...(id==='najeon'?['sanhayeop']:[]),...(id==='yeobaek'?['hahmlet','gowunbatang']:[]),...({stamp:['nanummyeongjo','specialelite'],journal:['gowunbatang','specialelite'],mirror:['nanummyeongjo','playfair','pirataone','cormorant'],veil:['gowunbatang','playfair','cormorant'],advent:['gowunbatang']}[id]||[]),...(id==='nightcap'?['gowunbatang']:[])];
const NC_NAME_FONT={club:'NC Grace Serif',pub:'NC Bombaram',late:'NC Dacapo'};
const EXTRA_WAIT=500; // 글꼴과 장식 그림 색을 기다리는 한도. 넘으면 먼저 바꾸고 나중에 채워진다.
function warmUp(d,file){
 if(!file)return;
 const names=[...document.querySelectorAll('#chat .name_text')].slice(-8).map(n=>n.textContent).join('')||'가';
 const fonts=file.webfonts.then(()=>Promise.all(file.fonts.filter(f=>!f.startsWith('NC ')||f===NC_NAME_FONT[d.nightcap]).map(f=>document.fonts.load(`400 20px "${f}"`,`${names}0123456789`).catch(()=>{}))));
 return Promise.race([Promise.all([fonts,prepareArtTint(d.theme,d.custom.accent,file.text).catch(()=>{})]),new Promise(done=>setTimeout(done,EXTRA_WAIT))]);
}
function requestTheme(d){
 const id=d.theme;if(themeFailed(id))return;
 const job=prepareTheme(id,file=>warmUp(d,file));
 if(waiting.get(id)===job)return;waiting.set(id,job);
 const end=()=>{if(waiting.get(id)===job)waiting.delete(id);};
 job.then(()=>{end();if(themeReady(id))hooks.ready(id);},error=>{end();console.warn('[DARAK] 테마 CSS를 받지 못했습니다',error);hooks.failed(id,shownTheme);});
}
// 바뀌는 순간에 SillyTavern의 전환 효과(사진 크기 등)가 이전 테마에서 새 테마로 늘어나는 것처럼 보이지 않게 한다.
function holdTransitions(root){const token=++swapToken;root.setAttribute('data-ttk-swap','');setTimeout(()=>{if(token===swapToken)root.removeAttribute('data-ttk-swap');},120);}
export function applyDesign(enabled,raw){
 if(!enabled){teardownDesign();return;}
 let d=normalizeDesign(raw);const next=d.theme;
 if(!themeReady(next)){requestTheme(d);if(shownTheme&&shownTheme!==next)d=normalizeDesign({...d,theme:shownTheme});}
 const p=d.custom,root=document.documentElement;
 if(root.dataset.ttkTheme&&(root.dataset.ttkTheme!==d.theme||d.theme==='nightcap'&&root.dataset.ttkNightcap!==d.nightcap))holdTransitions(root);
 shownTheme=d.theme;keepThemeCss(d.theme,next);
 root.dataset.ttkTheme=d.theme;root.dataset.ttkIconStyle=d.iconStyle;root.dataset.ttkIconTone=d.iconTone;root.dataset.ttkScheme=schemeOf(p);root.dataset.ttkDropcap=d.dropCap?'on':'off';root.dataset.ttkPhoto=d.photoSize;
 // v1.21.0: 나이트캡 바 스타일(칵테일 바·아메리칸 펍·심야 주점)과 두 장일 때 사진 좌우 바꾸기.
 if(d.theme==='nightcap')root.dataset.ttkNightcap=d.nightcap;else root.removeAttribute('data-ttk-nightcap');
 if(d.replyPair&&d.replyPersonaFirst&&d.photoSize!=='off')root.setAttribute('data-ttk-persona-first','on');else root.removeAttribute('data-ttk-persona-first');
 // v1.17.0: 1비트(흑백/원본)·네온(색수차/원본) 사진 처리. 그 테마일 때만 속성을 둔다.
 // v1.29.2: SillyTavern이 메시지에 쓰는 96px 미리보기는 어느 테마에서나 흐려서 원본을 쓴다. 비주얼노벨 테마는 장면이 원본을 따로 쓴다.
 syncHiresAvatars(d.photoSize!=='off'&&!VN_BOX_THEMES.includes(d.theme));syncPearlTint(d.theme==='najeon'?p.accent:null);syncArtTint(d.theme,p.accent);{const fx=d.theme==='onebit'?d.photoFx.onebit:d.theme==='neon'?d.photoFx.neon:d.theme==='journal'?d.photoFx.journal:null;if(fx)root.dataset.ttkPhotoFx=fx;else root.removeAttribute('data-ttk-photo-fx');}
 // v1.1.0: 지문·대사 서식. 값이 '기본'이면 속성을 두지 않아 기존 화면이 그대로 유지된다.
 const ns=d.narrationStyle,ds=d.dialogueStyle,nw=resolveWeight(d.font,ns.weight),dw=resolveWeight(d.dialogueFont,ds.weight),emph=emphasisOf(d.font,ns.weight);
 const flag=(name,on)=>{if(on)root.setAttribute(name,typeof on==='string'?on:'on');else root.removeAttribute(name);};
 flag('data-ttk-narr-w',nw.value!==null);flag('data-ttk-dlg-w',dw.value!==null);flag('data-ttk-narr-i',ns.italic);flag('data-ttk-dlg-i',ds.italic);
 flag('data-ttk-narr-u',ns.underline!=='none'&&ns.underline);flag('data-ttk-dlg-u',ds.underline!=='none'&&ds.underline);flag('data-ttk-emph',d.emphasis&&emph.mode);flag('data-ttk-grain',d.grain);flag('data-ttk-vignette',d.vignette);flag('data-ttk-enter',d.entrance!=='off'&&d.entrance);flag('data-ttk-dlg-bg',!d.dialogueBg&&'off');syncEnter(d.entrance!=='off'&&d.entrance);syncFx('ttk-fx-grain',d.grain);syncFx('ttk-fx-vig',d.vignette);
 setOriginalThemeCss(true);setLayoutPin(true);
 // Studio's cover numerals are set in Playfair Display; it is requested only while Studio is active.
 syncFontSources([d.font,d.dialogueFont,...(d.vnBox[d.theme]?.font?[d.vnBox[d.theme].font]:[]),...themeFonts(d.theme),...(next!==d.theme?themeFonts(next):[])]);
 const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(',');
 const vars={...p,rgbAccent:hexRgb(p.accent),dialogueBg:!d.dialogueBg?'transparent':d.theme==='nocturne'?`rgba(${hexRgb(p.accent)},.26)`:d.theme==='paper'?`rgba(${hexRgb(p.accent)},.12)`:'transparent',shadow:THEMES[d.theme].shadow,dialogue:d.dialogueColors[d.theme]||followDialogue(d.theme,p.accent),marker:d.markerColors[d.theme]||p.accent,markerPct:`${d.markerStrength[d.theme]??MARKER_PCT_DEFAULT}%`,markerDlgPct:`${Math.round((d.markerStrength[d.theme]??MARKER_PCT_DEFAULT)/2)}%`,font:FONTS[d.font].family,dialogueFont:FONTS[d.dialogueFont].family,size:`${d.size}px`,line:d.lineHeight,tracking:`${d.letterSpacing}px`,para:`${d.paragraphSpacing}px`,narrWeight:nw.value,dlgWeight:dw.value,emphWeight:emph.value,...vnBoxVars(d)};flag('data-ttk-vn-border',d.vnBox[d.theme]?.border||false);
 // v1.16.0: 그라데이션. 켜진 칸만 --ttk-g-<칸> 변수와 data-ttk-grad 목록에 넣는다. 단색 변수는 그대로 두고 테두리 그라데이션도 별도 변수로 전달한다.
 const grad=gradientTargets(d.gradients[d.theme],p);for(const [k,v] of Object.entries(grad))vars[`g-${k}`]=v;flag('data-ttk-grad',Object.keys(grad).join(' ')||false);
 for(const k of Object.keys(vars))if(vars[k]===null||vars[k]===undefined)delete vars[k];
 let node=document.getElementById(STYLE_ID);
 if(!node){node=document.createElement('style');node.id=STYLE_ID;document.head.append(node);}
 const css=`html[data-ttk-theme] {${Object.entries(vars).map(([k,v])=>`--ttk-${k}:${v};`).join('\n')}}`;
 if(node.textContent!==css)node.textContent=css;
}
