export interface HealingScene {
  src: string;
  alt: string;
}

export type HealingQuoteCategory = 'quote' | 'bible';

export interface HealingQuote {
  text: string;
  author: string;
  category: HealingQuoteCategory;
}

export const HEALING_SCENES: HealingScene[] = [
  {
    src: '/src/assets/images/healing_forest_morning_1795414089309.jpg',
    alt: '아침 햇살이 부드럽게 스며드는 고요한 숲길 풍경',
  },
  {
    src: '/src/assets/images/healing_ocean_sunset_1795414089701.jpg',
    alt: '잔잔한 노을빛이 물드는 평온한 바닷가 풍경',
  },
  {
    src: '/src/assets/images/healing_meadow_breeze_1795414089321.jpg',
    alt: '들꽃과 푸른 언덕이 어우러진 맑은 아침 초원',
  },
  {
    src: '/src/assets/images/healing_tea_window_1795414088996.jpg',
    alt: '비 내리는 정원이 보이는 창가의 따뜻한 차 한 잔',
  },
  {
    src: '/src/assets/images/healing_bamboo_path_1795422169288.jpg',
    alt: '아침 안개 사이로 햇살이 비추는 고요한 대나무 숲길',
  },
  {
    src: '/src/assets/images/healing_mountain_dawn_1795422169420.jpg',
    alt: '부드러운 여명과 운해가 감싸는 잔잔한 산 능선',
  },
  {
    src: '/src/assets/images/healing_calm_lake_1795422169618.jpg',
    alt: '산과 하늘을 거울처럼 비추는 고요한 새벽 호수',
  },
  {
    src: '/src/assets/images/healing_autumn_maple_1795422170572.jpg',
    alt: '따뜻한 가을 단풍잎이 소복이 쌓인 공원 산책길',
  },
  {
    src: '/src/assets/images/healing_winter_cabin_1795422169060.jpg',
    alt: '눈 내리는 겨울 숲을 바라보는 따뜻한 창가 풍경',
  },
  {
    src: '/src/assets/images/healing_sunlit_library_1795422168846.jpg',
    alt: '오후의 따스한 햇살이 머무는 조용한 독서 공간',
  },
  {
    src: '/src/assets/images/healing_lavender_field_1795422169223.jpg',
    alt: '황금빛 노을 아래 평온하게 펼쳐진 보랏빛 라벤더 들판',
  },
  {
    src: '/src/assets/images/healing_rainy_cafe_1795422168883.jpg',
    alt: '빗방울 맺힌 창가와 따뜻한 커피 한 잔이 놓인 오후',
  },
  {
    src: '/src/assets/images/healing_starry_sky_1795422169057.jpg',
    alt: '고요한 산과 호수 위로 은하수가 흐르는 맑은 밤하늘',
  },
  {
    src: '/src/assets/images/healing_wheat_field_1795422168908.jpg',
    alt: '따스한 바람에 일렁이는 황금빛 보리밭 저녁 풍경',
  },
  {
    src: '/src/assets/images/healing_glass_conservatory_1795422169100.jpg',
    alt: '푸른 잎과 부드러운 햇빛이 가득한 유리 온실 정원',
  },
  {
    src: '/src/assets/images/healing_linen_morning_1795422169259.jpg',
    alt: '아침 바람에 살랑이는 하얀 린넨 커튼과 들꽃 창가',
  },
  {
    src: '/src/assets/images/healing_pine_mist_1795422168452.jpg',
    alt: '은은한 안개 사이로 빛줄기가 내려앉는 소나무 숲',
  },
  {
    src: '/src/assets/images/healing_sunflower_breeze_1795422223796.jpg',
    alt: '부드러운 아침 햇살을 향해 피어난 해바라기 들판',
  },
  {
    src: '/src/assets/images/healing_misty_pier_1795422228712.jpg',
    alt: '새벽 안개가 잔잔히 내려앉은 호수 위의 나무 부두',
  },
  {
    src: '/src/assets/images/healing_terrace_herbs_1795422228677.jpg',
    alt: '따스한 햇살과 바다가 내려다보이는 허브 테라스의 차 한 잔',
  },
  {
    src: '/src/assets/images/healing_cloud_sea_1795422228808.jpg',
    alt: '여명 빛으로 물든 산 정상 너머 펼쳐진 고요한 운해',
  },
  {
    src: '/src/assets/images/healing_stream_stones_1795422269027.jpg',
    alt: '이끼 낀 돌 사이로 맑게 흘러내리는 숲속 시냇물',
  },
  {
    src: '/src/assets/images/healing_coastal_trail_1795422269026.jpg',
    alt: '푸른 바다와 맞닿은 고요한 해안 절벽 산책로',
  },
  {
    src: '/src/assets/images/healing_waterfall_mist_1795422269055.jpg',
    alt: '안개 피어오르는 숲속 에메랄드빛 폭포와 연못',
  },
  {
    src: '/src/assets/images/healing_moss_garden_1795422269733.jpg',
    alt: '돌다리가 놓인 푸르고 고요한 이끼 정원 풍경',
  },
  {
    src: '/src/assets/images/healing_lotus_pond_1795422269188.jpg',
    alt: '아침 물안개 속에 피어난 은은한 연꽃 연못',
  },
  {
    src: '/src/assets/images/healing_tulip_morning_1795422268744.jpg',
    alt: '아침 햇살이 감싸는 파스텔 톤 튤립 정원 길',
  },
  {
    src: '/src/assets/images/healing_birch_woods_1795422269217.jpg',
    alt: '황금빛 나뭇잎이 물든 고요한 자작나무 숲길',
  },
  {
    src: '/src/assets/images/healing_candle_books_1795422268920.jpg',
    alt: '따뜻한 촛불과 허브차가 놓인 저녁 독서 책상',
  },
  {
    src: '/src/assets/images/healing_cherry_blossom_1795422319271.jpg',
    alt: '강변을 따라 화사하게 피어난 봄날의 벚꽃 산책길',
  },
  {
    src: '/src/assets/images/healing_sand_dunes_1795422319412.jpg',
    alt: '파스텔빛 여명 아래 부드러운 곡선을 그리는 모래 언덕',
  },
  {
    src: '/src/assets/images/healing_country_cottage_1795422320108.jpg',
    alt: '담쟁이덩굴과 꽃밭이 어우러진 햇살 가득한 시골 오두막',
  },
  {
    src: '/src/assets/images/healing_camellia_rain_1795422320839.jpg',
    alt: '맑은 빗방울을 머금은 여린 분홍빛 동백꽃 잎',
  },
  {
    src: '/src/assets/images/healing_reed_sunset_1795422320865.jpg',
    alt: '노을빛 물결 곁에서 바람에 흔들리는 황금빛 억새와 갈대',
  },
  {
    src: '/src/assets/images/healing_alpine_bench_1795422321258.jpg',
    alt: '푸른 산과 설산 능선이 한눈에 내려다보이는 나무 벤치',
  },
  {
    src: '/src/assets/images/healing_pottery_table_1795422321881.jpg',
    alt: '유칼립투스와 수제 도자기 머그가 놓인 햇살 비치는 공방 테이블',
  },
  {
    src: '/src/assets/images/healing_blue_cove_1795422321981.jpg',
    alt: '하얀 절벽과 소나무가 감싸는 맑은 에메랄드빛 바다 만',
  },
  {
    src: '/src/assets/images/healing_ginkgo_path_1795422322326.jpg',
    alt: '노란 은행잎이 비단처럼 깔린 고즈넉한 가을 산책길',
  },
  {
    src: '/src/assets/images/healing_hanok_courtyard_1795422403148.jpg',
    alt: '소나무가 자라는 고요한 한옥 마당과 햇살 머무는 툇마루',
  },
  {
    src: '/src/assets/images/healing_jeju_canola_1795422402876.jpg',
    alt: '돌담 너머 푸른 바다가 펼쳐진 봄날의 노란 유채꽃밭',
  },
  {
    src: '/src/assets/images/healing_hydrangea_lane_1795422402655.jpg',
    alt: '파스텔빛 수국이 흐드러지게 피어난 안개 낀 돌길',
  },
  {
    src: '/src/assets/images/healing_bakery_morning_1795422403060.jpg',
    alt: '정원이 보이는 창가의 따뜻한 라떼와 갓 구운 크루아상',
  },
  {
    src: '/src/assets/images/healing_snow_bridge_1795422402345.jpg',
    alt: '눈 덮인 전나무 숲과 잔잔한 시냇물을 잇는 작은 나무 다리',
  },
  {
    src: '/src/assets/images/healing_daisy_hill_1795422402693.jpg',
    alt: '흰 데이지 꽃이 수놓인 맑은 하늘 아래 초록 언덕길',
  },
  {
    src: '/src/assets/images/healing_rain_garden_1795422402706.jpg',
    alt: '봄비 그친 뒤 촉촉하게 젖은 고요한 돌 정원과 초록 잎',
  },
  {
    src: '/src/assets/images/healing_sailboat_calm_1795422402123.jpg',
    alt: '분홍빛 황혼 바다 위를 잔잔히 떠가는 하얀 돛단배',
  },
  {
    src: '/src/assets/images/healing_matcha_tea_1795422402326.jpg',
    alt: '창호지 그림자가 드리워진 다탁 위의 말차와 동백꽃 한 송이',
  },
  {
    src: '/src/assets/images/healing_cosmos_field_1795422482521.jpg',
    alt: '가을 햇살을 머금고 바람에 일렁이는 분홍빛 코스모스 들판',
  },
  {
    src: '/src/assets/images/healing_tea_hills_1795422483009.jpg',
    alt: '아침 안개와 따스한 햇살이 감싸는 푸른 녹차 밭 언덕',
  },
  {
    src: '/src/assets/images/healing_piano_sunlight_1795422482869.jpg',
    alt: '레이스 커튼 사이로 오후 햇살이 비추는 조용한 원목 피아노',
  },
  {
    src: '/src/assets/images/healing_lighthouse_dawn_1795422483308.jpg',
    alt: '새벽 노을빛 바다를 지키는 언덕 위의 하얀 등대 풍경',
  },
  {
    src: '/src/assets/images/healing_stone_bridge_1795422483569.jpg',
    alt: '초록 숲과 맑은 계곡을 잇는 이끼 낀 고즈넉한 돌다리',
  },
  {
    src: '/src/assets/images/healing_hill_rainbow_1795422483810.jpg',
    alt: '비 갠 뒤 푸른 들판 너머로 부드럽게 떠오른 무지개',
  },
  {
    src: '/src/assets/images/healing_porch_breeze_1795422484462.jpg',
    alt: '나뭇잎 그림자와 허브 화분이 어우러진 포근한 정원 테라스',
  },
];

export const FAMOUS_QUOTES: HealingQuote[] = [
  {
    text: '천 리 길도 한 걸음부터 시작된다.',
    author: '노자',
    category: 'quote',
  },
  {
    text: '우리가 두려워해야 할 유일한 것은 두려움 그 자체다.',
    author: '프랭클린 D. 루즈벨트',
    category: 'quote',
  },
  {
    text: '어둠이 깊을수록 별은 더욱 빛난다.',
    author: '찰스 비어드',
    category: 'quote',
  },
  {
    text: '할 수 있다고 믿는 사람은 결국 해낸다.',
    author: '베르길리우스',
    category: 'quote',
  },
  {
    text: '가장 큰 영광은 넘어지지 않는 데 있는 것이 아니라, 넘어질 때마다 다시 일어나는 데 있다.',
    author: '넬슨 만델라',
    category: 'quote',
  },
  {
    text: '바람이 불지 않을 때 바람개비를 돌리는 방법은 앞으로 달리는 것이다.',
    author: '데일 카네기',
    category: 'quote',
  },
  {
    text: '행복은 완성된 상태로 오는 것이 아니라 당신 자신의 행동에서 비롯된다.',
    author: '달라이 라마',
    category: 'quote',
  },
  {
    text: '인생은 폭풍이 지나가기를 기다리는 것이 아니라 빗속에서 춤추는 법을 배우는 것이다.',
    author: '비비안 그린',
    category: 'quote',
  },
  {
    text: '오늘을 사랑하라. 어제는 지나갔고 내일은 아직 오지 않았다.',
    author: '마더 테레사',
    category: 'quote',
  },
  {
    text: '흔들리지 않고 피는 꽃이 어디 있으랴.',
    author: '도종환',
    category: 'quote',
  },
  {
    text: '어제를 후회하지 말고 오늘을 온전히 살아가라.',
    author: '레오 톨스토이',
    category: 'quote',
  },
  {
    text: '당신이 멈추지 않는 한 얼마나 천천히 가는지는 중요하지 않다.',
    author: '공자',
    category: 'quote',
  },
  {
    text: '어려움의 한가운데에 언제나 기회가 놓여 있다.',
    author: '알베르트 아인슈타인',
    category: 'quote',
  },
  {
    text: '작은 친절과 다정한 말 한마디가 누군가의 하루를 바꾼다.',
    author: '마야 안젤루',
    category: 'quote',
  },
  {
    text: '삶이 그대를 속일지라도 슬퍼하거나 노여워하지 말라.',
    author: '알렉산드르 푸시킨',
    category: 'quote',
  },
  {
    text: '매일 아침 우리는 새롭게 태어난다. 오늘 우리가 무엇을 하느냐가 가장 중요하다.',
    author: '법구경',
    category: 'quote',
  },
  {
    text: '당신의 마음이 향하는 곳에 결국 당신의 삶도 따라간다.',
    author: '랄프 왈도 에머슨',
    category: 'quote',
  },
  {
    text: '희망은 볼 수 없는 것을 보고, 만질 수 없는 것을 느끼며, 불가능한 것을 이루어 낸다.',
    author: '헬렌 켈러',
    category: 'quote',
  },
  {
    text: '진정한 여행은 새로운 풍경을 찾는 것이 아니라 새로운 눈을 갖는 것이다.',
    author: '마르셀 프루스트',
    category: 'quote',
  },
  {
    text: '인생에서 가장 소중한 것은 무엇을 가졌느냐가 아니라 누구와 함께하느냐다.',
    author: '찰리 채플린',
    category: 'quote',
  },
  {
    text: '고통은 지나가지만, 그 시간을 버텨 낸 아름다움은 영원히 남는다.',
    author: '오귀스트 르누아르',
    category: 'quote',
  },
  {
    text: '태양을 향해 얼굴을 돌리면 그림자는 항상 당신 뒤로 떨어진다.',
    author: '월트 휘트먼',
    category: 'quote',
  },
  {
    text: '바꿀 수 없는 것은 평온히 받아들이고, 바꿀 수 있는 것은 용기 있게 바꾸어 나가자.',
    author: '라인홀트 니부어',
    category: 'quote',
  },
  {
    text: '스스로를 믿는 순간, 어떻게 살아가야 할지 길이 보이기 시작한다.',
    author: '요한 볼프강 폰 괴테',
    category: 'quote',
  },
  {
    text: '완벽함이 아니라 매일의 꾸준함이 우리의 하루를 빛나게 만든다.',
    author: '아리스토텔레스',
    category: 'quote',
  },
  {
    text: '비 온 뒤에 땅이 굳고, 시련 뒤에 마음은 더 깊어진다.',
    author: '한국 속담',
    category: 'quote',
  },
  {
    text: '오늘 당신이 심은 작은 씨앗이 언젠가 시원한 그늘이 되어 줄 것이다.',
    author: '워런 버핏',
    category: 'quote',
  },
  {
    text: '마음이 고요하면 세상도 고요해지고, 스스로를 다독이면 길도 열린다.',
    author: '혜민 스님',
    category: 'quote',
  },
  {
    text: '지금 당장 완벽할 필요는 없다. 오늘 한 걸음 나아갔다면 그것으로 충분하다.',
    author: '브레네 브라운',
    category: 'quote',
  },
  {
    text: '가장 어두운 밤도 결국 끝나고, 태양은 반드시 다시 떠오른다.',
    author: '빅토르 위고',
    category: 'quote',
  },
];

export const BIBLE_VERSES: HealingQuote[] = [
  {
    text: '여호와는 나의 목자시니 내게 부족함이 없으리로다.',
    author: '시편 23:1',
    category: 'bible',
  },
  {
    text: '두려워하지 말라 내가 너와 함께 함이라 놀라지 말라 나는 네 하나님이 됨이라 내가 너를 굳세게 하리라.',
    author: '이사야 41:10',
    category: 'bible',
  },
  {
    text: '내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라.',
    author: '빌립보서 4:13',
    category: 'bible',
  },
  {
    text: '수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라.',
    author: '마태복음 11:28',
    category: 'bible',
  },
  {
    text: '너희를 향한 나의 생각을 내가 아나니 평안이요 재앙이 아니니라 너희에게 미래와 희망을 주는 것이니라.',
    author: '예레미야 29:11',
    category: 'bible',
  },
  {
    text: '사람이 마음으로 자기의 길을 계획할지라도 그의 걸음을 인도하시는 이는 여호와시니라.',
    author: '잠언 16:9',
    category: 'bible',
  },
  {
    text: '네 짐을 여호와께 맡기라 그가 너를 붙드시고 의인의 요동함을 영원히 허락하지 아니하시리로다.',
    author: '시편 55:22',
    category: 'bible',
  },
  {
    text: '오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리가 날개치며 올라감 같을 것이요.',
    author: '이사야 40:31',
    category: 'bible',
  },
  {
    text: '아무 것도 염려하지 말고 다만 모든 일에 기도와 간구로, 너희 구할 것을 감사함으로 하나님께 아뢰라.',
    author: '빌립보서 4:6',
    category: 'bible',
  },
  {
    text: '강하고 담대하라 두려워하지 말며 놀라지 말라 네가 어디로 가든지 네 하나님 여호와가 너와 함께 하느니라.',
    author: '여호수아 1:9',
    category: 'bible',
  },
  {
    text: '내가 산을 향하여 눈을 들리라 나의 도움이 어디서 올까 나의 도움은 천지를 지으신 여호와에게서로다.',
    author: '시편 121:1-2',
    category: 'bible',
  },
  {
    text: '나의 평안을 너희에게 주노라 너희는 마음에 근심하지도 말고 두려워하지도 말라.',
    author: '요한복음 14:27',
    category: 'bible',
  },
  {
    text: '하나님을 사랑하는 자 곧 그의 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라.',
    author: '로마서 8:28',
    category: 'bible',
  },
  {
    text: '항상 기뻐하라 쉬지 말고 기도하라 범사에 감사하라.',
    author: '데살로니가전서 5:16-18',
    category: 'bible',
  },
  {
    text: '너희 염려를 다 주께 맡기라 이는 그가 너희를 돌보심이라.',
    author: '베드로전서 5:7',
    category: 'bible',
  },
  {
    text: '여호와는 마음이 상한 자를 가까이 하시고 충심으로 통회하는 자를 구원하시는도다.',
    author: '시편 34:18',
    category: 'bible',
  },
  {
    text: '구하라 그리하면 너희에게 주실 것이요 찾으라 그리하면 찾아낼 것이요 문을 두드리라 그리하면 너희에게 열릴 것이니라.',
    author: '마태복음 7:7',
    category: 'bible',
  },
  {
    text: '선한 일을 하다가 낙심하지 말지니 포기하지 아니하면 때가 이르매 거두리라.',
    author: '갈라디아서 6:9',
    category: 'bible',
  },
  {
    text: '여호와는 나의 빛이요 나의 구원이시니 내가 누구를 두려워하리요.',
    author: '시편 27:1',
    category: 'bible',
  },
  {
    text: '주의 말씀은 내 발에 등이요 내 길에 빛이니이다.',
    author: '시편 119:105',
    category: 'bible',
  },
  {
    text: '이것은 내게 주신 위로라 주의 말씀이 나를 살리셨기 때문이니이다.',
    author: '시편 119:50',
    category: 'bible',
  },
  {
    text: '소망의 하나님이 모든 기쁨과 평강을 믿음 안에서 너희에게 충만하게 하사 소망이 넘치게 하시기를 원하노라.',
    author: '로마서 15:13',
    category: 'bible',
  },
  {
    text: '저녁에는 울음이 깃들일지라도 아침에는 기쁨이 오리로다.',
    author: '시편 30:5',
    category: 'bible',
  },
  {
    text: '너의 행사를 여호와께 맡기라 그리하면 네가 경영하는 것이 이루어지리라.',
    author: '잠언 16:3',
    category: 'bible',
  },
  {
    text: '내 육체와 마음은 쇠약하나 하나님은 내 마음의 반석이시요 영원한 분깃이시라.',
    author: '시편 73:26',
    category: 'bible',
  },
  {
    text: '너희 하나님 여호와가 너의 가운데에 계시니 그는 구원을 베푸실 전능자이시라 그가 너로 말미암아 기쁨을 이기지 못하시리라.',
    author: '스바냐 3:17',
    category: 'bible',
  },
  {
    text: '네 길을 여호와께 맡기라 그를 의지하면 그가 이루시고.',
    author: '시편 37:5',
    category: 'bible',
  },
  {
    text: '무릇 지킬 만한 것보다 더욱 네 마음을 지키라 생명의 근원이 이에서 남이니라.',
    author: '잠언 4:23',
    category: 'bible',
  },
  {
    text: '네가 물 가운데로 지날 때에 내가 너와 함께 할 것이라 강을 건널 때에 물이 너를 침몰하지 못할 것이라.',
    author: '이사야 43:2',
    category: 'bible',
  },
  {
    text: '사랑 안에 두려움이 없고 온전한 사랑이 두려움을 내쫓나니.',
    author: '요한일서 4:18',
    category: 'bible',
  },
];

export const UPLIFTING_QUOTES: HealingQuote[] = [
  ...FAMOUS_QUOTES,
  ...BIBLE_VERSES,
];
