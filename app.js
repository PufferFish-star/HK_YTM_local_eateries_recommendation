
(function () {
  const DATA = window.APP_DATA || { stores: [], cuisineList: [], clusterMeta: {}, rewardItems: {} };
  const STORAGE_KEY = 'traditional_eatery_compass_state_v3';
  const launchFlags = getLaunchFlags();

  const defaultState = {
    lang: 'en',
    page: 'home',
    prefs: {
      cuisines: [],
      budget: 'any',
      time: 'any',
      mode: 'casual',
      acceptance: 'both',
      hasSaved: false
    },
    homePromptOpen: false,
    homeShortage: null,
    favorites: [],
    history: [],
    completedTasks: [],
    redeemed: [],
    points: 80,
    routeUnlocked: [],
    mapFilters: {
      search: '',
      cluster: 'all',
      cuisines: [],
      sort: 'personal'
    },
    selectedStoreId: null
  };

  const sidebarEl = document.getElementById('sidebar');
  const mainEl = document.getElementById('mainContent');
  const modalRoot = document.getElementById('modalRoot');

  let state = loadState();
  let leafletMap = null;
  let markerLayer = null;
  let markerRefs = {};
  let currentMapStores = [];
  let homeSuggestionCache = null;

  const UI = {
    zhHans: {
      brand: 'Traditional Eatery Compass',
      brandSub: '油尖旺區傳統食肆發現工具。先用首頁做決策，再到地圖頁繼續瀏覽。',
      language: '语言',
      nav: { home: '首頁', map: '地圖找店', favorites: '收藏與路線', profile: '個人中心', rewards: '勳章與禮遇' },
      clusterLegend: '聚類圖例',
      stats: {
        sample: '樣本 {n} 家',
        onlineAvg: '線上均值 {v}',
        offlineAvg: '線下均值 {v}',
        potentialAvg: '潛力均值 {v}%'
      },
      home: {
        title: '首頁',
        sub: '先看個性化推薦，再進入地圖頁找店。',
        sectionLabel: '個性化推薦',
        heading: '根據你的偏好，先看這幾家',
        sub2: '先按菜系、預算、時段硬篩，再給你三種不同類型的推薦。',
        selectPrefs: '選擇偏好',
        clearPrefs: '清空偏好',
        pills: {
          cuisines: '菜系',
          budget: '預算',
          time: '時段',
          mode: '模式',
          acceptance: '嚐鮮傾向'
        },
        cardTitles: { best: '最適合你', safe: '穩妥首選', explore: '值得嚐鮮' },
        metrics: { rating: '店鋪平均分', review: '評論', mtr: 'MTR', bus: '巴士' },
        goMap: '去地圖頁看',
        discoverTitle: '發現入口',
        discoverSub: '點擊下面的入口，會直接帶著對應排序進入地圖頁。',
        entries: {
          popular: ['熱門人氣榜', '優先看評論量高、討論度高的傳統店。'],
          rated: ['食客心選榜', '優先看評分穩、口碑成熟的店。'],
          easy: ['一去即達榜', '優先看更容易到達、不易錯過的店。'],
          explore: ['嚐鮮有禮', '優先看潛力高、值得多給一次曝光的店。']
        },
        clusterTitle: '六類聚類速覽',
        shortageTitle: '符合你目前條件的店較少',
        shortageText: '可以放寬預算或時段，再看看更多候選店。',
        loosenBudget: '只放寬預算',
        loosenTime: '只放寬時段',
        keepCurrent: '保持目前條件',
        reasons: {
          best: (tag) => `符合你這次想吃的方向，作為${tag}情境下的第一推薦。`,
          safe: '口碑更成熟，較適合想先穩穩試一次的情境。',
          explore: '潛力較高，還未被充分看見，適合把一次評論留給它。'
        }
      },
      modal: {
        label: '首頁偏好設置',
        title: '今天吃什麼？',
        sub: '先選幾個偏好，我們會先縮小範圍，再給你三種不同類型的推薦。',
        cuisines: '今天更想吃哪類？',
        budgets: '這次預算大概多少？',
        time: '這次想什麼時候吃？',
        mode: '這次你更看重什麼？',
        acceptance: '你對嚐鮮的接受度如何？',
        multiHint: '可多選；不選則默認都可以。',
        skip: '先跳過',
        apply: '更新首頁推薦',
        close: '關閉',
        budgetOptions: { any: '不限', p1: '$50 以下', p2: '$51-100', p3: '$101-200', p4: '$201-400', p5: '$400 以上' },
        timeOptions: { any: '不限', breakfast: '早餐', lunch: '午餐', tea: '下午茶', dinner: '晚餐', late: '宵夜', open: '只看現在營業' },
        modeOptions: { safe: '穩妥吃，不想踩雷', easy: '方便快到，好找最重要', explore: '想試點沒那麼熱門的', casual: '先隨便看看' },
        acceptanceOptions: { mature: '只看口碑成熟的店', both: '口碑和嚐鮮都可以', adventurous: '願意優先看潛力店' }
      },
      map: {
        title: '地圖找店',
        sub: '支持综合推荐、按评论数、按评分、按线下可见性和尝鲜有礼排序。',
        filterTitle: '篩選與排序',
        search: '搜索店名、地址或菜系標籤',
        cluster: '全部聚類說明',
        cuisine: '菜系選擇',
        sort: '綜合推薦',
        resultTitle: '結果',
        resultHint: '點擊左側卡片會同步定位地圖',
        sortOptions: {
          personal: '綜合推薦',
          popular: '按評論數',
          rated: '按評分',
          easy: '按線下可見性',
          explore: '嚐鮮有禮'
        },
        noResult: '沒有符合條件的店，可以試著清空部分篩選。',
        detailPlaceholder: '點擊左側店鋪卡，即可查看該店的詳細信息、嚐鮮任務與 AI 評論推薦。',
        cards: { reviews: '評論數', transit: '公交 / 地鐵站時間', rating: '店鋪平均分', price: '價格區間' },
        detailTitles: { guide: '到店引導', mission: '嚐鮮任務', summary: 'AI 嚐鮮推薦', comments: '食客評論' },
        street: '街邊店',
        mall: '商場 / 非街邊店',
        openHours: '營業時段',
        belongStreet: '屬於街邊店，更適合順路發現。',
        belongMall: '屬於商場店，建議先看樓層與到店時間。',
        completeTask: '完成一次嚐鮮任務',
        favorited: '已收藏',
        favorite: '收藏',
        nowOpen: '現在營業',
        closedNow: '目前休息',
        viewMore: '展開更多評論',
        viewLess: '收起評論',
        transitText: (mtr, bus) => `MTR 步行 ${mtr} 分鐘 ｜ 巴士 ${bus} 分鐘`,
        rewardText: (pts) => `+${pts} 分`,
        mapNote: '地圖使用 OpenStreetMap 底圖。建議使用附帶的本地服務器腳本啟動，以減少瀏覽器對本地文件的限制。'
      },
      favorites: {
        title: '收藏與路線',
        sub: '把感興趣的店先收起來，再慢慢挑選路線。',
        empty: '你還沒有收藏店鋪。可以先去地圖頁把喜歡的店加進來。',
        section: '已收藏店鋪',
        routeTitle: '主題路線推薦',
        routeSub: '從默認推薦靠前的店裡，挑出三組更適合直接照著走的四站路線。',
        stopMain: '主食',
        stopSnack: '小吃 / 點心 / 甜品'
      },
      profile: {
        title: '個人中心',
        sub: '查看積分、嚐鮮進度、路線與勳章的累積情況。',
        cards: ['當前積分', '已完成嚐鮮任務', '已收藏店鋪', '已解鎖勳章'],
        progress: '最近進度',
        progressEmpty: '你還沒有完成嚐鮮任務。可以先去地圖頁試試「嚐鮮有禮」。',
        portrait: '你的嚐鮮畫像',
        favCuisine: '你最常嘗試的菜系',
        highPotential: '高潛力店完成數',
        firstReview: '首評召集完成數',
        routes: '路線解鎖數',
        notFormed: '尚未形成'
      },
      rewards: {
        title: '勳章與禮遇',
        sub: '這裡既能看勳章收集夾，也能兌換不同類型的獎勵。',
        cards: ['可用積分', '已解鎖勳章', '已兌換禮遇'],
        badges: '勳章收集夾',
        unlocked: '已解鎖',
        locked: '未解鎖',
        shop: '禮遇商店',
        categories: { coupon: '優惠券', physical: '實物獎勵', site: '網站小周邊', merchant: '店主小禮物' },
        redeem: '立即兌換',
        redeemed: '已兌換',
        badgeTip: '完成收藏、嚐鮮、路線等動作後，會自動解鎖相應勳章。'
      },
      common: {
        all: '全部',
        noData: '未提供',
        yes: '是',
        no: '否',
        current: '目前',
        priceAny: '不限',
        selected: '已選',
        unselected: '未選',
        countStores: (n) => `樣本 ${n} 家`,
        openNowCount: (n) => `當前時段營業中的店 ${n} 家`,
        missionCount: (n) => `適合「嚐鮮有禮」的店 ${n} 家`,
        lateCount: (n) => `可作宵夜選擇的店 ${n} 家`
      }
    },
    zhHant: {
      brand: 'Traditional Eatery Compass',
      brandSub: '油尖旺區傳統食肆發現工具。先用首頁做決策，再到地圖頁繼續瀏覽。',
      language: '語言',
      nav: { home: '首頁', map: '地圖找店', favorites: '收藏與路線', profile: '個人中心', rewards: '勳章與禮遇' },
      clusterLegend: '聚類圖例',
      stats: {
        sample: '樣本 {n} 家',
        onlineAvg: '線上均值 {v}',
        offlineAvg: '線下均值 {v}',
        potentialAvg: '潛力均值 {v}%'
      },
      home: {
        title: '首頁',
        sub: '先看個性化推薦，再進入地圖頁找店。',
        sectionLabel: '個性化推薦',
        heading: '根據你的偏好，先看這幾家',
        sub2: '先按菜系、預算、時段硬篩，再給你三種不同類型的推薦。',
        selectPrefs: '選擇偏好',
        clearPrefs: '清空偏好',
        pills: { cuisines: '菜系', budget: '預算', time: '時段', mode: '模式', acceptance: '嚐鮮傾向' },
        cardTitles: { best: '最適合你', safe: '穩妥首選', explore: '值得嚐鮮' },
        metrics: { rating: '店鋪平均分', review: '評論', mtr: 'MTR', bus: '巴士' },
        goMap: '去地圖頁看',
        discoverTitle: '發現入口',
        discoverSub: '點擊下面的入口，會直接帶著對應排序進入地圖頁。',
        entries: {
          popular: ['熱門人氣榜', '優先看評論量高、討論度高的傳統店。'],
          rated: ['食客心選榜', '優先看評分穩、口碑成熟的店。'],
          easy: ['一去即達榜', '優先看更容易到達、不易錯過的店。'],
          explore: ['嚐鮮有禮', '優先看潛力高、值得多給一次曝光的店。']
        },
        clusterTitle: '六類聚類速覽',
        shortageTitle: '符合你目前條件的店較少',
        shortageText: '可以放寬預算或時段，再看看更多候選店。',
        loosenBudget: '只放寬預算',
        loosenTime: '只放寬時段',
        keepCurrent: '保持目前條件',
        reasons: {
          best: (tag) => `符合你這次想吃的方向，作為${tag}情境下的第一推薦。`,
          safe: '口碑更成熟，較適合想先穩穩試一次的情境。',
          explore: '潛力較高，還未被充分看見，適合把一次評論留給它。'
        }
      },
      modal: {
        label: '首頁偏好設定',
        title: '今天吃什麼？',
        sub: '先選幾個偏好，我們會先縮小範圍，再給你三種不同類型的推薦。',
        cuisines: '今天更想吃哪類？',
        budgets: '這次預算大概多少？',
        time: '這次想什麼時候吃？',
        mode: '這次你更看重什麼？',
        acceptance: '你對嚐鮮的接受度如何？',
        multiHint: '可多選；不選則默認都可以。',
        skip: '先跳過',
        apply: '更新首頁推薦',
        close: '關閉',
        budgetOptions: { any: '不限', p1: '$50 以下', p2: '$51-100', p3: '$101-200', p4: '$201-400', p5: '$400 以上' },
        timeOptions: { any: '不限', breakfast: '早餐', lunch: '午餐', tea: '下午茶', dinner: '晚餐', late: '宵夜', open: '只看現在營業' },
        modeOptions: { safe: '穩妥吃，不想踩雷', easy: '方便快到，好找最重要', explore: '想試點沒那麼熱門的', casual: '先隨便看看' },
        acceptanceOptions: { mature: '只看口碑成熟的店', both: '口碑和嚐鮮都可以', adventurous: '願意優先看潛力店' }
      },
      map: {
        title: '地圖找店',
        sub: '支援綜合推薦、按評論數、按評分、按線下可見性和嚐鮮有禮排序。',
        filterTitle: '篩選與排序',
        search: '搜尋店名、地址或菜系標籤',
        cluster: '全部聚類說明',
        cuisine: '菜系選擇',
        sort: '綜合推薦',
        resultTitle: '結果',
        resultHint: '點擊左側卡片會同步定位地圖',
        sortOptions: { personal: '綜合推薦', popular: '按評論數', rated: '按評分', easy: '按線下可見性', explore: '嚐鮮有禮' },
        noResult: '沒有符合條件的店，可以試著清空部分篩選。',
        detailPlaceholder: '點擊左側店鋪卡，即可查看該店的詳細資訊、嚐鮮任務與 AI 評論推薦。',
        cards: { reviews: '評論數', transit: '公交 / 地鐵站時間', rating: '店鋪平均分', price: '價格區間' },
        detailTitles: { guide: '到店引導', mission: '嚐鮮任務', summary: 'AI 嚐鮮推薦', comments: '食客評論' },
        street: '街邊店',
        mall: '商場 / 非街邊店',
        openHours: '營業時段',
        belongStreet: '屬於街邊店，更適合順路發現。',
        belongMall: '屬於商場店，建議先看樓層與到店時間。',
        completeTask: '完成一次嚐鮮任務',
        favorited: '已收藏',
        favorite: '收藏',
        nowOpen: '現在營業',
        closedNow: '目前休息',
        viewMore: '展開更多評論',
        viewLess: '收起評論',
        transitText: (mtr, bus) => `MTR 步行 ${mtr} 分鐘 ｜ 巴士 ${bus} 分鐘`,
        rewardText: (pts) => `+${pts} 分`,
        mapNote: '地圖使用 OpenStreetMap 底圖。建議使用附帶的本地服務器腳本啟動，以減少瀏覽器對本地文件的限制。'
      },
      favorites: { title: '收藏與路線', sub: '把感興趣的店先收起來，再慢慢挑選路線。', empty: '你還沒有收藏店鋪。可以先去地圖頁把喜歡的店加進來。', section: '已收藏店鋪', routeTitle: '主題路線推薦', routeSub: '從默認推薦靠前的店裡，挑出三組更適合直接照著走的四站路線。', stopMain: '主食', stopSnack: '小吃 / 點心 / 甜品' },
      profile: {
        title: '個人中心',
        sub: '查看積分、嚐鮮進度、路線與勳章的累積情況。',
        cards: ['當前積分', '已完成嚐鮮任務', '已收藏店鋪', '已解鎖勳章'],
        progress: '最近進度',
        progressEmpty: '你還沒有完成嚐鮮任務。可以先去地圖頁試試「嚐鮮有禮」。',
        portrait: '你的嚐鮮畫像',
        favCuisine: '你最常嘗試的菜系',
        highPotential: '高潛力店完成數',
        firstReview: '首評召集完成數',
        routes: '路線解鎖數',
        notFormed: '尚未形成'
      },
      rewards: {
        title: '勳章與禮遇',
        sub: '這裡既能看勳章收集夾，也能兌換不同類型的獎勵。',
        cards: ['可用積分', '已解鎖勳章', '已兌換禮遇'],
        badges: '勳章收集夾',
        unlocked: '已解鎖',
        locked: '未解鎖',
        shop: '禮遇商店',
        categories: { coupon: '優惠券', physical: '實物獎勵', site: '網站小周邊', merchant: '店主小禮物' },
        redeem: '立即兌換',
        redeemed: '已兌換',
        badgeTip: '完成收藏、嚐鮮、路線等動作後，會自動解鎖相應勳章。'
      },
      common: {
        all: '全部',
        noData: '未提供',
        yes: '是',
        no: '否',
        current: '目前',
        priceAny: '不限',
        selected: '已選',
        unselected: '未選',
        countStores: (n) => `樣本 ${n} 家`,
        openNowCount: (n) => `當前時段營業中的店 ${n} 家`,
        missionCount: (n) => `適合「嚐鮮有禮」的店 ${n} 家`,
        lateCount: (n) => `可作宵夜選擇的店 ${n} 家`
      }
    },
    en: {
      brand: 'Traditional Eatery Compass',
      brandSub: 'Find local traditional eateries in Yau Tsim Mong, then keep exploring on the map.',
      language: 'Language',
      nav: { home: 'Home', map: 'Explore Map', favorites: 'Saved Places & Routes', profile: 'Profile', rewards: 'Badges & Rewards' },
      clusterLegend: 'Place Types',
      stats: {
        sample: '{n} places',
        onlineAvg: 'Avg. digital visibility {v}',
        offlineAvg: 'Avg. physical visibility {v}',
        potentialAvg: 'Avg. hidden gems {v}%'
      },
      home: {
        title: 'Home',
        sub: 'Start with personalized picks, then continue browsing on the map.',
        sectionLabel: 'Personalized Picks',
        heading: 'Recommended for you',
        sub2: 'We filter by cuisine, budget, and time first, then show three types of recommendations.',
        selectPrefs: 'Set preferences',
        clearPrefs: 'Clear preferences',
        pills: { cuisines: 'Cuisine', budget: 'Budget', time: 'Time', mode: 'Priority', acceptance: 'Discovery' },
        cardTitles: { best: 'Best Match', safe: 'Safe Bet', explore: 'Worth Trying' },
        metrics: { rating: 'Rating', review: 'Reviews', mtr: 'MTR', bus: 'Bus' },
        goMap: 'View on map',
        discoverTitle: 'Browse by category',
        discoverSub: 'Use these shortcuts to open the map with the matching sort order.',
        entries: {
          popular: ['Most Reviewed', 'See places with the most reviews first.'],
          rated: ['Top Rated', 'See the highest-rated places first.'],
          easy: ['Easy to Get To', 'See places that are easier to get to and easier to spot.'],
          explore: ['Hidden Gems', 'See promising spots with fewer reviews first.']
        },
        clusterTitle: 'Six place types',
        shortageTitle: 'Too few places match your current filters',
        shortageText: 'You can loosen budget or time to see more candidates.',
        loosenBudget: 'Loosen budget only',
        loosenTime: 'Loosen time only',
        keepCurrent: 'Keep current filters',
        reasons: {
          best: () => 'Best match for your current preferences and a reliable pick.',
          safe: 'A reliable pick with strong ratings and plenty of reviews.',
          explore: 'A promising spot that still feels under the radar.'
        }
      },
      modal: {
        label: 'Personalized picks',
        title: 'What would you like to eat today?',
        sub: 'Choose a few preferences. We will narrow the options first, then show three recommendation types.',
        cuisines: 'What are you in the mood for?',
        budgets: 'What is your budget this time?',
        time: 'When do you want to eat?',
        mode: 'Priority',
        acceptance: 'Discovery',
        multiHint: 'Select as many as you like. Leave blank if you have no strong preferences.',
        skip: 'Skip for now',
        apply: 'Update recommendations',
        close: 'Close',
        budgetOptions: { any: 'Any', p1: 'Under $50', p2: '$51-100', p3: '$101-200', p4: '$201-400', p5: '$400+' },
        timeOptions: { any: 'Any', breakfast: 'Breakfast', lunch: 'Lunch', tea: 'Afternoon tea', dinner: 'Dinner', late: 'Late night', open: 'Open now only' },
        modeOptions: { safe: 'I want a safe bet', easy: 'Easy to get to', explore: 'Show me something less popular', casual: "I'm open to anything" },
        acceptanceOptions: { mature: 'Only well-known places', both: 'A mix of popular picks and hidden gems', adventurous: 'Prioritize hidden gems' }
      },
      map: {
        title: 'Explore Map',
        sub: 'Browse by recommendations, popularity, rating, convenience, and hidden potential.',
        filterTitle: 'Filters & Sort',
        search: 'Search by name, address, or cuisine',
        cluster: 'All place types',
        cuisine: 'Cuisine',
        sort: 'Recommended',
        sortLabel: 'Sort by',
        resultTitle: 'Results',
        resultHint: 'Click a result to sync the map and details',
        sortOptions: { personal: 'Recommended', popular: 'Most Reviewed', rated: 'Top Rated', easy: 'Easy to Get To', explore: 'Hidden Gems' },
        noResult: 'No places match your current filters. Try clearing some filters.',
        detailPlaceholder: 'Select a place on the left to view details, the challenge, and review highlights.',
        cards: { reviews: 'Reviews', transit: 'Travel time', rating: 'Rating', price: 'Price' },
        detailTitles: { guide: 'Good to Know', mission: 'Discovery Challenge', summary: 'AI Review Summary', comments: 'Customer Reviews' },
        street: 'Street-front',
        mall: 'Mall / Indoor',
        openHours: 'Opening hours',
        belongStreet: 'Street-front location; easy to spot as you pass by.',
        belongMall: 'Located inside a mall; check the floor and access details before you go.',
        completeTask: 'Complete this challenge',
        favorited: 'Saved',
        favorite: 'Save',
        nowOpen: 'Open now',
        closedNow: 'Closed now',
        viewMore: 'Show more comments',
        viewLess: 'Show fewer comments',
        transitText: (mtr, bus) => `MTR ${mtr} min ｜ Bus ${bus} min`,
        rewardText: (pts) => `+${pts} pts`,
        mapNote: 'Map data comes from OpenStreetMap. For smoother local loading, use the bundled local server.'
      },
      favorites: { title: 'Saved Places & Routes', sub: 'Save places here before planning a route.', empty: "You haven't saved any places yet. Start on the map.", section: 'Saved Places', routeTitle: 'Suggested themed routes', routeSub: 'Three four-stop routes, picked mainly from the top of the default recommendation list.', stopMain: 'Main dish', stopSnack: 'Snack / dim sum / dessert' },
      profile: {
        title: 'Profile',
        sub: 'Track your points, progress, routes, and badges.',
        cards: ['Current points', 'Completed challenges', 'Saved places', 'Unlocked badges'],
        progress: 'Recent progress',
        progressEmpty: 'No challenges completed yet. Try one from the map.',
        portrait: 'Your taste profile',
        favCuisine: 'Most explored cuisine',
        highPotential: 'Hidden gems tried',
        firstReview: 'First-review challenges completed',
        routes: 'Unlocked routes',
        notFormed: 'Not enough data yet'
      },
      rewards: {
        title: 'Badges & Rewards',
        sub: 'Track badges and redeem rewards here.',
        cards: ['Available points', 'Unlocked badges', 'Redeemed rewards'],
        badges: 'Badge collection',
        unlocked: 'Unlocked',
        locked: 'Locked',
        shop: 'Reward shop',
        categories: { coupon: 'Coupons', physical: 'Physical rewards', site: 'Brand merchandise', merchant: 'Partner perks' },
        redeem: 'Redeem now',
        redeemed: 'Redeemed',
        badgeTip: 'Badges unlock automatically as you save places, complete challenges, and unlock routes.'
      },
      common: {
        all: 'All',
        noData: 'Not available',
        yes: 'Yes',
        no: 'No',
        current: 'Current',
        priceAny: 'Any',
        selected: 'Selected',
        unselected: 'Not selected',
        countStores: (n) => `${n} places`,
        openNowCount: (n) => `${n} places open now`,
        missionCount: (n) => `${n} places eligible for rewards`,
        lateCount: (n) => `${n} late-night options`
      }
    }
  };

  const BADGES = [
    { id: 'first-discovery', icon: '🥢', nameHans: '首個嚐鮮家', nameHant: '首個嚐鮮家', nameEn: 'First Discovery', descHans: '完成 1 次嚐鮮任務', descHant: '完成 1 次嚐鮮任務', descEn: 'Complete 1 discovery challenge', unlocked: (m) => m.tasks >= 1 },
    { id: 'first-review', icon: '🌟', nameHans: '首評發動機', nameHant: '首評發動機', nameEn: 'Early Explorer', descHans: '完成 1 次首評召集任務', descHant: '完成 1 次首評召集任務', descEn: 'Complete 1 hidden-gem challenge', unlocked: (m) => m.firstReview >= 1 },
    { id: 'collector', icon: '📌', nameHans: '老味收藏員', nameHant: '老味收藏員', nameEn: 'Saved Places Collector', descHans: '收藏 5 家店', descHant: '收藏 5 家店', descEn: 'Save 5 places', unlocked: (m) => m.favorites >= 5 },
    { id: 'potential', icon: '🚀', nameHans: '潛力伯樂', nameHant: '潛力伯樂', nameEn: 'Hidden Gem Scout', descHans: '完成 3 家高潛力店嚐鮮任務', descHant: '完成 3 家高潛力店嚐鮮任務', descEn: 'Complete 3 hidden-gem challenges', unlocked: (m) => m.highPotential >= 3 },
    { id: 'route', icon: '🗺️', nameHans: '街區漫遊者', nameHant: '街區漫遊者', nameEn: 'Neighborhood Explorer', descHans: '解鎖 2 條街區路線', descHant: '解鎖 2 條街區路線', descEn: 'Unlock 2 routes', unlocked: (m) => m.routes >= 2 },
    { id: 'menu', icon: '🏅', nameHans: '老味開箱王', nameHant: '老味開箱王', nameEn: 'Variety Explorer', descHans: '完成 4 個不同菜系標籤的嚐鮮任務', descHant: '完成 4 個不同菜系標籤的嚐鮮任務', descEn: 'Complete challenges across 4 cuisine types', unlocked: (m) => m.cuisineKinds >= 4 }
  ];

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    state = loadState();
    if (!state.prefs.hasSaved) state.homePromptOpen = true;
    renderShell();
    renderCurrentPage();
    renderModal();
    document.addEventListener('click', handleClicks);
    document.addEventListener('change', handleChanges);
    document.addEventListener('input', handleInputs);
  }

  function loadState() {
    try {
      if (launchFlags.resetState) {
        localStorage.removeItem(STORAGE_KEY);
      }
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      const nextState = saved
        ? normalizeState(deepMerge(structuredClone(defaultState), saved))
        : normalizeState(structuredClone(defaultState));
      if (launchFlags.forceOnboarding) {
        nextState.page = 'home';
        nextState.prefs = structuredClone(defaultState.prefs);
        nextState.homePromptOpen = true;
        nextState.homeShortage = null;
        nextState.mapFilters = structuredClone(defaultState.mapFilters);
        nextState.selectedStoreId = null;
      }
      return nextState;
    } catch (e) {
      const fallbackState = normalizeState(structuredClone(defaultState));
      if (launchFlags.forceOnboarding) fallbackState.homePromptOpen = true;
      return fallbackState;
    }
  }

  function getLaunchFlags() {
    const params = new URLSearchParams(window.location.search || '');
    const truthy = new Set(['1', 'true', 'yes']);
    const demo = (params.get('demo') || '').toLowerCase();
    const onboarding = (params.get('onboarding') || '').toLowerCase();
    const reset = (params.get('reset') || '').toLowerCase();
    return {
      forceOnboarding: truthy.has(demo) || truthy.has(onboarding),
      resetState: truthy.has(reset)
    };
  }

  function normalizeState(nextState) {
    if (!nextState || typeof nextState !== 'object') return structuredClone(defaultState);
    const normalizeCuisineList = (list) => {
      const seen = new Set();
      return (Array.isArray(list) ? list : []).map(tag => tag === '廣府菜' ? '粵菜' : tag).filter(tag => {
        if (!tag || seen.has(tag)) return false;
        seen.add(tag);
        return true;
      });
    };
    if (!nextState.prefs) nextState.prefs = structuredClone(defaultState.prefs);
    nextState.prefs.cuisines = normalizeCuisineList(nextState.prefs.cuisines);
    if (!nextState.mapFilters) nextState.mapFilters = structuredClone(defaultState.mapFilters);
    nextState.mapFilters.cuisines = normalizeCuisineList(nextState.mapFilters.cuisines);
    return nextState;
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function deepMerge(base, extra) {
    for (const key in extra) {
      if (extra[key] && typeof extra[key] === 'object' && !Array.isArray(extra[key])) {
        base[key] = deepMerge(base[key] || {}, extra[key]);
      } else {
        base[key] = extra[key];
      }
    }
    return base;
  }


  const hansPhraseMap = [
    ['勳章與禮遇','勋章与礼遇'], ['個人中心','个人中心'], ['收藏與路線','收藏与路线'], ['地圖找店','地图找店'],
    ['首頁','首页'], ['個性化推薦','个性化推荐'], ['今天吃什麼？','今天吃什么？'], ['今天更想吃哪類？','今天更想吃哪类？'],
    ['這次預算大概多少？','这次预算大概多少？'], ['這次想什麼時候吃？','这次想什么时候吃？'], ['這次你更看重什麼？','这次你更看重什么？'],
    ['你對嚐鮮的接受度如何？','你对尝鲜的接受度如何？'], ['可多選；不選則默認都可以。','可多选；不选则默认都可以。'],
    ['先跳過','先跳过'], ['更新首頁推薦','更新首页推荐'], ['關閉','关闭'], ['穩妥吃，不想踩雷','稳妥吃，不想踩雷'],
    ['方便快到，好找最重要','方便快到，好找最重要'], ['想試點沒那麼熱門的','想试点没那么热门的'], ['先隨便看看','先随便看看'],
    ['只看口碑成熟的店','只看口碑成熟的店'], ['口碑和嚐鮮都可以','口碑和尝鲜都可以'], ['願意優先看潛力店','愿意优先看潜力店'],
    ['熱門人氣榜','热门人气榜'], ['食客心選榜','食客心选榜'], ['一去即達榜','一去即达榜'], ['嚐鮮有禮','尝鲜有礼'],
    ['樣本 ','样本 '], ['線上均值','线上均值'], ['線下均值','线下均值'], ['潛力均值','潜力均值'],
    ['先看個性化推薦，再進入地圖頁找店。','先看个性化推荐，再进入地图页找店。'], ['先按菜系、預算、時段硬篩，再給你三種不同類型的推薦。','先按菜系、预算、时段硬筛，再给你三种不同类型的推荐。'],
    ['選擇偏好','选择偏好'], ['清空偏好','清空偏好'], ['最適合你','最适合你'], ['穩妥首選','稳妥首选'], ['值得嚐鮮','值得尝鲜'],
    ['店鋪平均分','店铺平均分'], ['點擊下面的入口，會直接帶著對應排序進入地圖頁。','点击下面的入口，会直接带着对应排序进入地图页。'],
    ['六類聚類速覽','六类聚类速览'], ['符合你目前條件的店較少','符合你目前条件的店较少'], ['可以放寬預算或時段，再看看更多候選店。','可以放宽预算或时段，再看看更多候选店。'],
    ['只放寬預算','只放宽预算'], ['只放寬時段','只放宽时段'], ['保持目前條件','保持目前条件'], ['收藏與路線','收藏与路线'],
    ['你還沒有收藏店鋪。可以先去地圖頁把喜歡的店加進來。','你还没有收藏店铺。可以先去地图页把喜欢的店加进来。'],
    ['搜尋店名、地址或菜系標籤','搜索店名、地址或菜系标签'], ['全部聚類說明','全部聚类说明'], ['菜系選擇','菜系选择'],
    ['綜合推薦','综合推荐'], ['點擊左側卡片會同步定位地圖','点击左侧卡片会同步定位地图'], ['街邊店','街边店'], ['評論數','评论数'],
    ['公交 / 地鐵站時間','公交 / 地铁站时间'], ['價格區間','价格区间'], ['聚類說明','聚类说明'], ['到店引導','到店引导'],
    ['營業時段','营业时段'], ['屬於街邊店，更適合順路發現。','属于街边店，更适合顺路发现。'], ['屬於商場店，建議先看樓層與到店時間。','属于商场店，建议先看楼层与到店时间。'],
    ['完成一次嚐鮮任務','完成一次尝鲜任务'], ['已收藏','已收藏'], ['現在營業','现在营业'], ['目前休息','目前休息'], ['展開更多評論','展开更多评论'],
    ['收起評論','收起评论'], ['地圖使用 OpenStreetMap 底圖。建議使用附帶的本地服務器腳本啟動，以減少瀏覽器對本地文件的限制。','地图使用 OpenStreetMap 底图。建议使用附带的本地服务器脚本启动，以减少浏览器对本地文件的限制。'],
    ['查看積分、嚐鮮進度、路線與勳章的累積情況。','查看积分、尝鲜进度、路线与勋章的累积情况。'], ['當前積分','当前积分'], ['已完成嚐鮮任務','已完成尝鲜任务'], ['已收藏店鋪','已收藏店铺'],
    ['已解鎖勳章','已解锁勋章'], ['最近進度','最近进度'], ['你還沒有完成嚐鮮任務。可以先去地圖頁試試「嚐鮮有禮」。','你还没有完成尝鲜任务。可以先去地图页试试“尝鲜有礼”。'],
    ['你的嚐鮮畫像','你的尝鲜画像'], ['你最常嘗試的菜系','你最常尝试的菜系'], ['高潛力店完成數','高潜力店完成数'], ['首評召集完成數','首评召集完成数'], ['路線解鎖數','路线解锁数'],
    ['尚未形成','尚未形成'], ['這裡既能看勳章收集夾，也能兌換不同類型的獎勵。','这里既能看勋章收集夹，也能兑换不同类型的奖励。'], ['可用積分','可用积分'], ['已兌換禮遇','已兑换礼遇'],
    ['勳章收集夾','勋章收集夹'], ['已解鎖','已解锁'], ['未解鎖','未解锁'], ['禮遇商店','礼遇商店'], ['優惠券','优惠券'], ['實物獎勵','实物奖励'], ['網站小周邊','网站小周边'], ['店主小禮物','店主小礼物'],
    ['立即兌換','立即兑换'], ['已兌換','已兑换'], ['完成收藏、嚐鮮、路線等動作後，會自動解鎖相應勳章。','完成收藏、尝鲜、路线等动作后，会自动解锁相应勋章。'],
    ['語言','语言'], ['聚類圖例','聚类图例'], ['嚐鮮傾向','尝鲜倾向'], ['時段','时段'], ['預算','预算'], ['菜系','菜系'], ['模式','模式']
  ];

  const hansCharMap = {
    '區':'区','與':'与','體':'体','圖':'图','頁':'页','這':'这','個':'个','種':'种','類':'类','選':'选','關':'关','閉':'闭','預':'预','算':'算','時':'时','麼':'么',
    '對':'对','嚐':'尝','鮮':'鲜','願':'愿','優':'优','點':'点','沒':'没','評':'评','價':'价','後':'后','帶':'带','進':'进','類':'类','給':'给','發':'发','現':'现','穩':'稳',
    '適':'适','務':'务','線':'线','勳':'勋','禮':'礼','獎':'奖','換':'换','積':'积','當':'当','鎖':'锁','畫':'画','嘗':'尝','風':'风','條':'条','還':'还','見':'见','開':'开',
    '營':'营','業':'业','說':'说','導':'导','屬':'属','議':'议','層':'层','幾':'几','擇':'择','輯':'辑','標':'标','籤':'签','圍':'围','單':'单','廣':'广','東':'东','麵':'面',
    '點':'点','湯':'汤','氣':'气','價':'价','邊':'边','頭':'头','龍':'龙','湊':'凑','廳':'厅','鍋':'锅','檔':'档','舖':'铺','鐵':'铁','屬':'属','壓':'压','徑':'径','覺':'觉',
    '稱':'称','總':'总','釋':'释','爐':'炉','魚':'鱼','腸':'肠','滷':'卤','涼':'凉','豐':'丰','萬':'万','條':'条','覽':'览','礙':'碍','嚮':'向','餘':'余','徑':'径','區':'区'
  };

  function toHansText(text) {
    if (typeof text !== 'string') return text;
    let out = text;
    hansPhraseMap.forEach(([from, to]) => { out = out.split(from).join(to); });
    out = out.split('').map(ch => hansCharMap[ch] || ch).join('');
    return out;
  }

  function convertHansObject(value) {
    if (typeof value === 'function') return value;
    if (Array.isArray(value)) return value.map(convertHansObject);
    if (value && typeof value === 'object') {
      const obj = {};
      Object.keys(value).forEach(k => { obj[k] = convertHansObject(value[k]); });
      return obj;
    }
    if (typeof value === 'string') return toHansText(value);
    return value;
  }

  UI.zhHans = convertHansObject(UI.zhHans);

  const cuisineHansMap = {};
  (DATA.cuisineList || []).forEach(tag => { cuisineHansMap[tag] = toHansText(tag); });

  const cuisineEnMap = {
    '粵菜': 'Cantonese',
    '廣府菜': 'Cantonese',
    '潮州菜': 'Teochew',
    '客家菜': 'Hakka',
    '順德菜': 'Shunde',
    '大排檔': 'Dai Pai Dong',
    '清湯腩': 'Cantonese Soups',
    '清湯類': 'Cantonese Soups',
    '本地海鮮菜': 'Typhoon Shelter Seafood',
    '雲吞麵': 'Wonton Noodles',
    '茶餐廳': 'Cha Chaan Teng',
    '燒味&臘味': 'Roast Meats',
    '港式粥麵': 'Congee & Noodles',
    '冰甜點': 'Traditional Desserts',
    '傳統茶樓': 'Traditional Teahouse',
    '港式火鍋': 'Hot Pot',
    '打邊爐': 'Hot Pot',
    '煲仔菜': 'Clay Pot Dishes',
    '豆製品(豆腐等)': 'Tofu Desserts',
    '涼茶': 'Herbal Tea',
    '手粉': 'Handmade Noodles',
    '腸粉': 'Rice Rolls',
    '咖喱魚蛋': 'Curry Fish Balls',
    '午夜小食': 'Late-Night Eats',
    '宵夜': 'Late-Night Eats',
    '茶樓點心': 'Dim Sum'
  };

  function showCuisineLabel(tag) {
    if (state.lang === 'zhHans') return cuisineHansMap[tag] || toHansText(tag);
    if (state.lang === 'en') return cuisineEnMap[tag] || tag;
    return tag;
  }
  function t() {
    return UI[state.lang] || UI.zhHans;
  }

  function showDistrictLabel(district) {
    if (state.lang === 'en') return ({ '旺角': 'Mong Kok', '油尖': 'Yau Tsim' }[district] || district);
    if (state.lang === 'zhHans') return toHansText(district);
    return district;
  }

  function showAddress(store) {
    if (!store) return '';
    if (state.lang === 'en') return store.addressEn || store.address || '';
    if (state.lang === 'zhHans') return toHansText(store.address || '');
    return store.address || '';
  }

  function getStoreSearchText(store) {
    return [
      store.name || '',
      store.address || '',
      toHansText(store.address || ''),
      store.addressEn || '',
      store.district || '',
      showDistrictLabel(store.district || ''),
      store.cuisines.join(' '),
      store.cuisines.map(tag => cuisineEnMap[tag] || tag).join(' ')
    ].join(' ').toLowerCase();
  }

  function renderShell() {
    const pack = t();
    const stats = getGlobalStats();
    sidebarEl.innerHTML = `
      <div class="brand-block">
        <div class="brand-title">${pack.brand}</div>
        <div class="brand-sub">${pack.brandSub}</div>
      </div>
      <div class="sidebar-lower">
        <div class="sidebar-section">
          <div class="sidebar-title">${pack.language}</div>
          <div class="lang-switch">
            <button class="lang-btn ${state.lang === 'zhHans' ? 'active' : ''}" data-lang="zhHans">简</button>
            <button class="lang-btn ${state.lang === 'zhHant' ? 'active' : ''}" data-lang="zhHant">繁</button>
            <button class="lang-btn ${state.lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
          </div>
        </div>
        <div class="nav-list">
          ${renderNavItem('home', pack.nav.home)}
          ${renderNavItem('map', pack.nav.map)}
          ${renderNavItem('favorites', pack.nav.favorites)}
          ${renderNavItem('profile', pack.nav.profile)}
          ${renderNavItem('rewards', pack.nav.rewards)}
        </div>
      </div>
    `;
    mainEl.innerHTML = `
      <div class="page-wrap">
        <div class="page-top-stats">
          <div class="top-stat">${interpolate(pack.stats.sample,{n:stats.storeCount})}</div>
          <div class="top-stat">${interpolate(pack.stats.onlineAvg,{v:stats.onlineAvg})}</div>
          <div class="top-stat">${interpolate(pack.stats.offlineAvg,{v:stats.offlineAvg})}</div>
          <div class="top-stat">${interpolate(pack.stats.potentialAvg,{v:stats.potentialAvg})}</div>
        </div>
        <div id="pageMount"></div>
      </div>
    `;
  }

  function renderNavItem(page, label) {
    return `<button class="nav-btn ${state.page === page ? 'active' : ''}" data-nav="${page}">${label}</button>`;
  }

  function renderCurrentPage() {
    const mount = document.getElementById('pageMount');
    if (!mount) return;
    if (state.page !== 'map' && leafletMap) {
      destroyMap();
    }
    if (state.page === 'home') mount.innerHTML = renderHomePage();
    if (state.page === 'map') mount.innerHTML = renderMapPage();
    if (state.page === 'favorites') mount.innerHTML = renderFavoritesPage();
    if (state.page === 'profile') mount.innerHTML = renderProfilePage();
    if (state.page === 'rewards') mount.innerHTML = renderRewardsPage();
    if (state.page === 'map') {
      initMap();
      updateMapPage(true);
    }
  }

  function renderModal() {
    const pack = t();
    if (!state.homePromptOpen) {
      modalRoot.innerHTML = '';
      return;
    }
    const p = state.prefs;
    modalRoot.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="modal-card">
        <button class="modal-close" data-modal-close aria-label="${pack.modal.close}">×</button>
        <div class="eyebrow">${pack.modal.label}</div>
        <h2>${pack.modal.title}</h2>
        <p class="modal-sub">${pack.modal.sub}</p>
        <div class="modal-section">
          <h3>${pack.modal.cuisines}</h3>
          <div class="chip-grid">
            ${DATA.cuisineList.map(tag => `
              <button class="choice-chip ${p.cuisines.includes(tag) ? 'active' : ''}" data-cuisine-chip="${escapeAttr(tag)}">${showCuisineLabel(tag)}</button>
            `).join('')}
          </div>
          <div class="hint">${pack.modal.multiHint}</div>
        </div>
        <div class="modal-grid">
          <label>
            <span>${pack.modal.budgets}</span>
            <select id="pref-budget">
              ${Object.entries(pack.modal.budgetOptions).map(([k,v])=>`<option value="${k}" ${p.budget===k?'selected':''}>${v}</option>`).join('')}
            </select>
          </label>
          <label>
            <span>${pack.modal.time}</span>
            <select id="pref-time">
              ${Object.entries(pack.modal.timeOptions).map(([k,v])=>`<option value="${k}" ${p.time===k?'selected':''}>${v}</option>`).join('')}
            </select>
          </label>
          <label>
            <span>${pack.modal.mode}</span>
            <select id="pref-mode">
              ${Object.entries(pack.modal.modeOptions).map(([k,v])=>`<option value="${k}" ${p.mode===k?'selected':''}>${v}</option>`).join('')}
            </select>
          </label>
          <label>
            <span>${pack.modal.acceptance}</span>
            <select id="pref-acceptance">
              ${Object.entries(pack.modal.acceptanceOptions).map(([k,v])=>`<option value="${k}" ${p.acceptance===k?'selected':''}>${v}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="modal-actions">
          <button class="ghost-btn" data-modal-skip>${pack.modal.skip}</button>
          <button class="primary-btn" data-modal-apply>${pack.modal.apply}</button>
        </div>
      </div>
    `;
  }

  function renderHomePage() {
    const pack = t();
    const stats = getGlobalStats();
    const result = getHomeRecommendations();
    homeSuggestionCache = result;
    const pills = renderPreferencePills(pack);
    return `
      <section class="page-header">
        <div>
          <h1>${pack.home.title}</h1>
          <p>${pack.home.sub}</p>
        </div>
      </section>
      <section class="home-grid">
        <div class="home-main card">
          <div class="eyebrow">${pack.home.sectionLabel}</div>
          <div class="card-head-row">
            <div>
              <h2>${pack.home.heading}</h2>
              <p>${pack.home.sub2}</p>
            </div>
            <div class="inline-actions">
              <button class="ghost-btn" data-open-prefs>${pack.home.selectPrefs}</button>
              <button class="ghost-btn" data-clear-prefs>${pack.home.clearPrefs}</button>
            </div>
          </div>
          <div class="pill-row">${pills}</div>
          ${result.shortage ? `
            <div class="shortage-box">
              <h3>${pack.home.shortageTitle}</h3>
              <p>${pack.home.shortageText}</p>
              <div class="inline-actions">
                <button class="ghost-btn" data-loosen="budget">${pack.home.loosenBudget}</button>
                <button class="ghost-btn" data-loosen="time">${pack.home.loosenTime}</button>
                <button class="primary-btn" data-open-prefs>${pack.home.keepCurrent}</button>
              </div>
            </div>
          ` : `
            <div class="recommend-grid">
              ${result.cards.map((card, idx) => renderHomeRecommendationCard(card, idx, pack)).join('')}
            </div>
          `}
        </div>
        <div class="home-side">
          <div class="stat-card card"><div class="stat-num">${stats.storeCount}</div><div class="stat-label">${pack.common.countStores(stats.storeCount)}</div></div>
          <div class="stat-card card"><div class="stat-num">${stats.openNowCount}</div><div class="stat-label">${pack.common.openNowCount(stats.openNowCount)}</div></div>
          <div class="stat-card card"><div class="stat-num">${stats.missionCount}</div><div class="stat-label">${pack.common.missionCount(stats.missionCount)}</div></div>
          <div class="stat-card card"><div class="stat-num">${stats.lateCount}</div><div class="stat-label">${pack.common.lateCount(stats.lateCount)}</div></div>
        </div>
      </section>
      <section class="card section-card">
        <div class="section-head">
          <div>
            <h2>${pack.home.discoverTitle}</h2>
            <p>${pack.home.discoverSub}</p>
          </div>
        </div>
        <div class="shortcut-grid">
          ${Object.entries(pack.home.entries).map(([key,val]) => `
            <div class="shortcut-card">
              <h3>${val[0]}</h3>
              <p>${val[1]}</p>
              <button class="ghost-btn" data-home-entry="${key}">${pack.home.goMap}</button>
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }

  function renderHomeRecommendationCard(card, idx, pack) {
    const titleKey = idx === 0 ? 'best' : idx === 1 ? 'safe' : 'explore';
    const reasonText = idx === 0 ? pack.home.reasons.best(prettyModeText(state.prefs.mode)) : idx === 1 ? pack.home.reasons.safe : pack.home.reasons.explore;
    return `
      <div class="recommend-card card">
        <div class="card-dot-row"><span class="dot ${titleKey}"></span><span class="card-kicker">${pack.home.cardTitles[titleKey]}</span></div>
        <h3>${card.name}</h3>
        <div class="tag-row">
          ${card.cuisines.slice(0,3).map(tag => `<span class="tag green">${showCuisineLabel(tag)}</span>`).join('')}
          <span class="tag blue">${card.priceText}</span>
          <span class="tag gold">${isOpenNow(card.hoursText) ? pack.map.nowOpen : pack.map.closedNow}</span>
        </div>
        <div class="hours-pill">${card.hoursText || t().common.noData}</div>
        <p class="reason-text">${reasonText}</p>
        <div class="metric-line">
          <span>${pack.home.metrics.rating} <strong>${getDisplayRating(card)}</strong></span>
          <span>${pack.home.metrics.review} <strong>${getDisplayReviewCount(card)}</strong></span>
          <span>${pack.home.metrics.mtr} <strong>${card.mtrMin.toFixed(1)} ${state.lang === 'en' ? 'min' : '分鐘'}</strong></span>
          <span>${pack.home.metrics.bus} <strong>${card.busMin.toFixed(1)} ${state.lang === 'en' ? 'min' : '分鐘'}</strong></span>
        </div>
        <button class="ghost-btn" data-open-store="${card.id}" data-target-page="map">${pack.home.goMap}</button>
      </div>
    `;
  }

  function renderMapPage() {
    const pack = t();
    return `
      <section class="page-header">
        <div>
          <h1>${pack.map.title}</h1>
          <p>${pack.map.sub}</p>
        </div>
      </section>
      <section class="map-layout">
        <div class="map-left">
          <div class="card sticky-card">
            <div class="card-head-row">
              <div>
                <h2>${pack.map.filterTitle}</h2>
              </div>
            </div>
            <div class="pill-row map-pref-pills">${renderPreferencePills(pack, { compactCuisine: true })}</div>
            <div class="filter-stack">
              <input id="map-search" value="${escapeAttr(state.mapFilters.search)}" placeholder="${pack.map.search}" />
              <details class="multi-select" ${state.mapFilters.cuisines.length ? 'open' : ''}>
                <summary>${state.mapFilters.cuisines.length ? `${pack.map.cuisine} (${state.mapFilters.cuisines.length})` : pack.map.cuisine}</summary>
                <div class="multi-options">
                  ${DATA.cuisineList.map(tag => `
                    <label class="check-row">
                      <input type="checkbox" data-map-cuisine="${escapeAttr(tag)}" ${state.mapFilters.cuisines.includes(tag)?'checked':''} />
                      <span>${showCuisineLabel(tag)}</span>
                    </label>
                  `).join('')}
                </div>
              </details>
              <label class="filter-label">
                <span>${pack.map.sortLabel}</span>
                <select id="map-sort">
                  ${Object.entries(pack.map.sortOptions).map(([k,v])=>`<option value="${k}" ${state.mapFilters.sort===k?'selected':''}>${v}</option>`).join('')}
                </select>
              </label>
            </div>
          </div>
          <div class="card sticky-card result-card">
            <div class="result-head"><h2>${pack.map.resultTitle}</h2><span>${pack.map.resultHint}</span></div>
            <div id="map-results"></div>
          </div>
        </div>
        <div class="map-center">
          <div class="card sticky-card">
            <div id="mapCanvas"></div>
            <div class="map-note">${pack.map.mapNote}</div>
          </div>
        </div>
        <div class="map-right">
          <div id="map-detail" class="card sticky-card detail-card">${pack.map.detailPlaceholder}</div>
        </div>
      </section>
    `;
  }

  function renderFavoritesPage() {
    const pack = t();
    const favorites = DATA.stores.filter(s => state.favorites.includes(s.id));
    const routeThemes = getThemedRouteSuggestions();
    return `
      <section class="page-header">
        <div><h1>${pack.favorites.title}</h1><p>${pack.favorites.sub}</p></div>
      </section>
      <section class="card section-card">
        <h2>${pack.favorites.section}</h2>
        ${favorites.length ? `<div class="favorite-grid">${favorites.map(store => renderMiniStore(store)).join('')}</div>` : `<p>${pack.favorites.empty}</p>`}
      </section>
      <section class="card section-card">
        <div class="section-head">
          <div>
            <h2>${pack.favorites.routeTitle}</h2>
            <p>${pack.favorites.routeSub}</p>
          </div>
        </div>
        <div class="route-theme-grid">
          ${routeThemes.map(theme => renderRouteThemeCard(theme, pack)).join('')}
        </div>
      </section>
    `;
  }

  function renderProfilePage() {
    const pack = t();
    const metrics = getProgressMetrics();
    const topCuisine = getTopCuisine();
    return `
      <section class="page-header">
        <div><h1>${pack.profile.title}</h1><p>${pack.profile.sub}</p></div>
      </section>
      <section class="profile-top-grid">
        ${pack.profile.cards.map((label, idx) => {
          const values = [state.points, metrics.tasks, state.favorites.length, metrics.badges];
          return `<div class="card profile-stat"><div class="stat-num">${values[idx]}</div><div class="stat-label">${label}</div></div>`;
        }).join('')}
      </section>
      <section class="profile-main-grid">
        <div class="card section-card">
          <h2>${pack.profile.progress}</h2>
          ${metrics.tasks ? `
            <div class="timeline">
              ${state.completedTasks.slice(-6).reverse().map(id => {
                const store = getStore(id);
                return `<div class="timeline-item"><strong>${store ? store.name : id}</strong><span>+${store ? store.rewardPoints : 0} pts</span></div>`;
              }).join('')}
            </div>
          ` : `<div class="empty-box">${pack.profile.progressEmpty}</div>`}
        </div>
        <div class="portrait-column">
          <div class="card portrait-box"><h3>${pack.profile.favCuisine}</h3><p>${topCuisine ? showCuisineLabel(topCuisine) : pack.profile.notFormed}</p></div>
          <div class="card portrait-box"><h3>${pack.profile.highPotential}</h3><p>${metrics.highPotential} ${state.lang==='en'?'places':'家'}</p></div>
          <div class="card portrait-box"><h3>${pack.profile.firstReview}</h3><p>${metrics.firstReview} ${state.lang==='en'?'places':'家'}</p></div>
          <div class="card portrait-box"><h3>${pack.profile.routes}</h3><p>${metrics.routes} ${state.lang==='en'?'routes':'條'}</p></div>
        </div>
      </section>
    `;
  }

  function renderRewardsPage() {
    const pack = t();
    const metrics = getProgressMetrics();
    const cat = state.rewardCategory || 'coupon';
    const items = DATA.rewardItems[cat] || [];
    return `
      <section class="page-header">
        <div><h1>${pack.rewards.title}</h1><p>${pack.rewards.sub}</p></div>
      </section>
      <section class="profile-top-grid rewards-top">
        ${pack.rewards.cards.map((label, idx) => {
          const values = [state.points, metrics.badges, state.redeemed.length];
          return `<div class="card profile-stat"><div class="stat-num">${values[idx]}</div><div class="stat-label">${label}</div></div>`;
        }).join('')}
      </section>
      <section class="section-card card">
        <div class="section-head">
          <h2>${pack.rewards.badges}</h2>
          <span class="muted">${pack.rewards.badgeTip}</span>
        </div>
        <div class="badge-grid">
          ${BADGES.map(b => {
            const unlocked = b.unlocked(metrics);
            return `
              <div class="badge-card ${unlocked ? 'unlocked' : 'locked'}">
                <div class="badge-icon">${b.icon}</div>
                <div class="badge-name">${state.lang==='en'?b.nameEn:state.lang==='zhHant'?b.nameHant:b.nameHans}</div>
                <div class="muted">${state.lang==='en'?b.descEn:state.lang==='zhHant'?b.descHant:b.descHans}</div>
                <span class="status-pill ${unlocked ? 'on' : 'off'}">${unlocked ? pack.rewards.unlocked : pack.rewards.locked}</span>
              </div>
            `;
          }).join('')}
        </div>
      </section>
      <section class="section-card card">
        <div class="section-head">
          <h2>${pack.rewards.shop}</h2>
        </div>
        <div class="pill-row reward-tabs">
          ${Object.entries(pack.rewards.categories).map(([key,label]) => `
            <button class="tab-btn ${cat===key ? 'active' : ''}" data-reward-cat="${key}">${label}</button>
          `).join('')}
        </div>
        <div class="reward-grid">
          ${items.map(item => {
            const redeemed = state.redeemed.includes(item.id);
            const desc = state.lang==='en'?item.descEn:state.lang==='zhHant'?item.descHant:item.descHans;
            return `
              <div class="reward-card">
                <div class="tag blue">${pack.rewards.categories[cat]}</div>
                <h3>${state.lang==='en' ? (item.nameEn || item.name) : item.name}</h3>
                <div class="reward-points">${item.points} ${state.lang==='en'?'pts':'分'}</div>
                <p>${desc}</p>
                <button class="ghost-btn" data-redeem="${item.id}" ${redeemed || state.points < item.points ? 'disabled' : ''}>${redeemed ? pack.rewards.redeemed : pack.rewards.redeem}</button>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;
  }

  function handleClicks(e) {
    const langBtn = e.target.closest('[data-lang]');
    if (langBtn) {
      state.lang = langBtn.dataset.lang;
      saveState();
      renderShell();
      renderCurrentPage();
      renderModal();
      return;
    }

    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      state.page = navBtn.dataset.nav;
      saveState();
      renderShell();
      renderCurrentPage();
      renderModal();
      return;
    }

    const openPrefs = e.target.closest('[data-open-prefs]');
    if (openPrefs) {
      state.homePromptOpen = true;
      renderModal();
      return;
    }

    const clearPrefs = e.target.closest('[data-clear-prefs]');
    if (clearPrefs) {
      state.prefs = structuredClone(defaultState.prefs);
      state.homePromptOpen = true;
      saveState();
      renderShell();
      renderCurrentPage();
      renderModal();
      return;
    }

    const closeModal = e.target.closest('[data-modal-close]');
    if (closeModal) {
      state.homePromptOpen = false;
      saveState();
      renderModal();
      return;
    }

    if (e.target.classList && e.target.classList.contains('modal-backdrop')) {
      state.homePromptOpen = false;
      saveState();
      renderModal();
      return;
    }

    const skipModal = e.target.closest('[data-modal-skip]');
    if (skipModal) {
      state.homePromptOpen = false;
      saveState();
      renderModal();
      return;
    }

    const applyModal = e.target.closest('[data-modal-apply]');
    if (applyModal) {
      state.prefs.hasSaved = true;
      state.homePromptOpen = false;
      saveState();
      renderShell();
      renderCurrentPage();
      renderModal();
      return;
    }

    const cuisineChip = e.target.closest('[data-cuisine-chip]');
    if (cuisineChip) {
      const tag = cuisineChip.dataset.cuisineChip;
      toggleArrayItem(state.prefs.cuisines, tag);
      renderModal();
      return;
    }

    const loosenBtn = e.target.closest('[data-loosen]');
    if (loosenBtn) {
      if (loosenBtn.dataset.loosen === 'budget') state.prefs.budget = 'any';
      if (loosenBtn.dataset.loosen === 'time') state.prefs.time = 'any';
      saveState();
      renderShell();
      renderCurrentPage();
      return;
    }

    const homeEntry = e.target.closest('[data-home-entry]');
    if (homeEntry) {
      const key = homeEntry.dataset.homeEntry;
      state.page = 'map';
      state.mapFilters.sort = key === 'popular' ? 'popular' : key === 'rated' ? 'rated' : key === 'easy' ? 'easy' : 'explore';
      saveState();
      renderShell();
      renderCurrentPage();
      return;
    }

    const openStore = e.target.closest('[data-open-store]');
    if (openStore) {
      state.page = openStore.dataset.targetPage || 'map';
      state.selectedStoreId = openStore.dataset.openStore;
      saveState();
      renderShell();
      renderCurrentPage();
      return;
    }

    const storeCard = e.target.closest('[data-store-card]');
    if (storeCard) {
      state.selectedStoreId = storeCard.dataset.storeCard;
      state.expandedComments = false;
      saveState();
      updateMapDetailAndSelection(true);
      return;
    }

    const favBtn = e.target.closest('[data-favorite-store]');
    if (favBtn) {
      const id = favBtn.dataset.favoriteStore;
      toggleArrayItem(state.favorites, id);
      saveState();
      if (state.page === 'map') updateMapDetailAndSelection(false);
      else { renderShell(); renderCurrentPage(); }
      return;
    }

    const taskBtn = e.target.closest('[data-complete-task]');
    if (taskBtn) {
      const id = taskBtn.dataset.completeTask;
      if (!state.completedTasks.includes(id)) {
        state.completedTasks.push(id);
        const store = getStore(id);
        if (store) state.points += store.rewardPoints;
      }
      saveState();
      if (state.page === 'map') updateMapDetailAndSelection(false);
      else { renderShell(); renderCurrentPage(); }
      return;
    }

    const toggleComments = e.target.closest('[data-toggle-comments]');
    if (toggleComments) {
      state.expandedComments = !state.expandedComments;
      saveState();
      updateMapDetailAndSelection(false);
      return;
    }

    const rewardTab = e.target.closest('[data-reward-cat]');
    if (rewardTab) {
      state.rewardCategory = rewardTab.dataset.rewardCat;
      saveState();
      renderShell();
      renderCurrentPage();
      return;
    }

    const redeemBtn = e.target.closest('[data-redeem]');
    if (redeemBtn) {
      const id = redeemBtn.dataset.redeem;
      const item = Object.values(DATA.rewardItems).flat().find(x => x.id === id);
      if (item && state.points >= item.points && !state.redeemed.includes(id)) {
        state.points -= item.points;
        state.redeemed.push(id);
        saveState();
        renderShell();
        renderCurrentPage();
      }
      return;
    }
  }

  function handleChanges(e) {
    if (e.target.id === 'pref-budget') state.prefs.budget = e.target.value;
    if (e.target.id === 'pref-time') state.prefs.time = e.target.value;
    if (e.target.id === 'pref-mode') state.prefs.mode = e.target.value;
    if (e.target.id === 'pref-acceptance') state.prefs.acceptance = e.target.value;

    if (e.target.id === 'map-sort') { state.mapFilters.sort = e.target.value; updateMapPage(false); saveState(); }
    if (e.target.matches('[data-map-cuisine]')) {
      toggleArrayItem(state.mapFilters.cuisines, e.target.dataset.mapCuisine);
      updateMapPage(false);
      saveState();
    }
  }

  function handleInputs(e) {
    if (e.target.id === 'map-search') {
      state.mapFilters.search = e.target.value;
      updateMapPage(false);
      saveState();
    }
  }

  function initMap() {
    const mapEl = document.getElementById('mapCanvas');
    if (!mapEl || typeof L === 'undefined') return;
    destroyMap();
    leafletMap = L.map('mapCanvas', { zoomControl: true }).setView([22.317, 114.17], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(leafletMap);
    markerLayer = L.layerGroup().addTo(leafletMap);
    setTimeout(() => {
      if (leafletMap) leafletMap.invalidateSize();
    }, 60);
  }

  function destroyMap() {
    if (leafletMap) {
      leafletMap.off();
      leafletMap.remove();
      leafletMap = null;
      markerLayer = null;
      markerRefs = {};
    }
  }

  function updateMapPage(initial) {
    const displayed = getMapStores();
    currentMapStores = displayed;
    if (!displayed.length) state.selectedStoreId = null;
    if (!state.selectedStoreId || !displayed.find(s => s.id === state.selectedStoreId)) {
      state.selectedStoreId = displayed[0] ? displayed[0].id : null;
    }
    renderMapResults(displayed);
    renderMapMarkers(displayed, initial);
    updateMapDetailAndSelection(initial);
  }

  function renderMapResults(stores) {
    const box = document.getElementById('map-results');
    const pack = t();
    if (!box) return;
    if (!stores.length) {
      box.innerHTML = `<div class="empty-box">${pack.map.noResult}</div>`;
      return;
    }
    box.innerHTML = stores.map(store => `
      <button class="result-store-card ${state.selectedStoreId===store.id?'active':''}" data-store-card="${store.id}">
        <div class="store-card-top">
          <div>
            <h3>${store.name}</h3>
            <div class="muted">${showDistrictLabel(store.district)} · ${store.priceText} · ${store.isStreet ? pack.map.street : pack.map.mall}</div>
          </div>
        </div>
        <div class="tag-row">
          ${store.cuisines.slice(0,3).map(tag=>`<span class="tag green">${showCuisineLabel(tag)}</span>`).join('')}
        </div>
        <div class="metric-line compact">
          <span>${pack.map.cards.rating} <strong>${getDisplayRating(store)}</strong></span>
          <span>${pack.map.cards.reviews} <strong>${getDisplayReviewCount(store)}</strong></span>
        </div>
        <div class="metric-line compact">
          <span>MTR <strong>${store.mtrMin.toFixed(1)}</strong></span>
          <span>${state.lang==='en'?'Bus':'巴士'} <strong>${store.busMin.toFixed(1)}</strong></span>
        </div>
      </button>
    `).join('');
  }

  function renderMapMarkers(stores, initial) {
    if (!leafletMap || !markerLayer) return;
    markerLayer.clearLayers();
    markerRefs = {};
    if (!stores.length) return;
    let focusStore = stores.find(s => s.id === state.selectedStoreId) || stores[0];
    stores.forEach(store => {
      const selected = state.selectedStoreId === store.id;
      const marker = L.circleMarker([store.lat, store.lng], {
        radius: selected ? 10 : 7,
        color: '#fff',
        weight: selected ? 3 : 2,
        fillColor: selected ? '#8f5e00' : '#e2a619',
        fillOpacity: selected ? 1 : 0.92
      });
      marker.on('click', () => {
        state.selectedStoreId = store.id;
        state.expandedComments = false;
        saveState();
        updateMapDetailAndSelection(true);
      });
      marker.bindPopup(`<strong>${store.name}</strong><br>${store.cuisines.slice(0,2).map(tag=>showCuisineLabel(tag)).join(' · ')}<br>${state.lang==='en'?'Rating':'评分'} ${getDisplayRating(store)}`);
      markerLayer.addLayer(marker);
      markerRefs[store.id] = marker;
    });
    if (focusStore) {
      leafletMap.setView([focusStore.lat, focusStore.lng], Math.max(16, leafletMap.getZoom() || 16), { animate: false });
    } else if (initial) {
      const bounds = L.latLngBounds(stores.map(s => [s.lat, s.lng]));
      leafletMap.fitBounds(bounds.pad(0.1));
    }
    setTimeout(() => leafletMap && leafletMap.invalidateSize(), 10);
  }

  function updateMapDetailAndSelection(focusMap) {
    const detail = document.getElementById('map-detail');
    if (!detail) return;
    const pack = t();
    const store = getStore(state.selectedStoreId);
    renderMapResults(currentMapStores);
    if (!store) {
      detail.innerHTML = pack.map.detailPlaceholder;
      return;
    }
    if (leafletMap) {
      Object.entries(markerRefs).forEach(([id, marker]) => {
        const selected = id === store.id;
        marker.setStyle({ radius: selected ? 10 : 7, weight: selected ? 3 : 2, fillOpacity: selected ? 1 : 0.92 });
        if (!selected) marker.closePopup();
      });
    }
    if (focusMap && leafletMap) {
      leafletMap.setView([store.lat, store.lng], 16, { animate: false });
      setTimeout(() => {
        if (leafletMap) leafletMap.invalidateSize();
        if (markerRefs[store.id]) markerRefs[store.id].openPopup();
      }, 30);
    } else if (markerRefs[store.id]) {
      setTimeout(() => markerRefs[store.id] && markerRefs[store.id].openPopup(), 0);
    }
    const favorited = state.favorites.includes(store.id);
    const doneTask = state.completedTasks.includes(store.id);
    detail.innerHTML = `
      <div class="detail-head">
        <div>
          <h2>${store.name}</h2>
          <div class="muted">${showAddress(store)}</div>
        </div>
        <button class="ghost-btn" data-favorite-store="${store.id}">${favorited ? pack.map.favorited : pack.map.favorite}</button>
      </div>
      <div class="tag-row">
        ${store.cuisines.slice(0,3).map(tag=>`<span class="tag green">${showCuisineLabel(tag)}</span>`).join('')}
      </div>
      <div class="info-grid">
        <div class="info-card"><div class="label">${pack.map.cards.reviews}</div><div class="value">${getDisplayReviewCount(store)}</div></div>
        <div class="info-card"><div class="label">${pack.map.cards.transit}</div><div class="value">${pack.map.transitText(store.mtrMin.toFixed(1), store.busMin.toFixed(1))}</div></div>
        <div class="info-card"><div class="label">${pack.map.cards.rating}</div><div class="value">${getDisplayRating(store)}</div></div>
        <div class="info-card"><div class="label">${pack.map.cards.price}</div><div class="value">${store.priceText}</div></div>
      </div>
      <div class="detail-section">
        <h3>${pack.map.detailTitles.guide}</h3>
        <div class="tag-row">
          <span class="tag blue">${store.isStreet ? pack.map.street : pack.map.mall}</span>
          <span class="tag gold">${pack.map.openHours}: ${store.hoursText || pack.common.noData}</span>
        </div>
        <p>${store.isStreet ? pack.map.belongStreet : pack.map.belongMall}</p>
      </div>
      <div class="detail-section mission-box">
        <h3>${pack.map.detailTitles.mission}</h3>
        <div class="reward-big">${pack.map.rewardText(store.rewardPoints)}</div>
        <p>${store.rewardPoints > 0
          ? (state.lang==='en' ? 'Fewer reviews lead to a stronger discovery reward.' : '評論越少，嚐鮮獎勵會更明顯。')
          : (state.lang==='en' ? 'This place already has enough reviews, so no extra discovery reward is set for now.' : '這家店的評論數已經足夠多，暫不設置額外加分。')}</p>
        ${store.rewardPoints > 0 ? `<button class="primary-btn" data-complete-task="${store.id}" ${doneTask ? 'disabled' : ''}>${doneTask ? pack.rewards.unlocked : pack.map.completeTask}</button>` : ''}
      </div>
      <div class="detail-section">
        <h3>${pack.map.detailTitles.summary}</h3>
        <ul class="summary-list">${buildReviewBullets(store).map(x=>`<li>${x}</li>`).join('')}</ul>
      </div>
      <div class="detail-section">
        <h3>${pack.map.detailTitles.comments}</h3>
        <div id="commentList" class="comment-list ${state.expandedComments ? 'expanded' : ''}">
          ${store.comments.length ? store.comments.slice(0, state.expandedComments ? 6 : 3).map(c=>`<div class="comment-item">${c}</div>`).join('') : `<div class="empty-box">${state.lang==='en' ? 'No review text available.' : '暫時沒有可展示的評論文本。'}</div>`}
        </div>
        ${store.comments.length > 3 ? `<button class="ghost-btn" data-toggle-comments>${state.expandedComments ? pack.map.viewLess : pack.map.viewMore}</button>` : ''}
      </div>
    `;
  }

  function buildReviewBullets(store) {
    const comments = (store.comments || []).join(' ');
    const bullets = [];
    if (!comments.trim() && Number(store.reviewCount || 0) <= 0) {
      bullets.push(state.lang==='en' ? 'There is not enough review text yet to summarize this place.' : '目前沒有足夠的評論文本可供摘要。');
      if (isOpenNow(store.hoursText)) bullets.push(state.lang==='en' ? `It is open now, with a current schedule around ${store.hoursText}.` : `目前屬於營業時段，店鋪開放時間大致為 ${store.hoursText}。`);
      return bullets.slice(0, 2);
    }
    const posWords = ['好食','好味','抵食','香','滑','嫩','推介','正','唔錯','值得','濃'];
    const dishWords = ['奶茶','雲吞','燒味','牛腩','雞','火鍋','甜品','點心','粥','麵','飯','腸粉','海鮮'];
    let hitWord = dishWords.find(w => comments.includes(w));
    if (hitWord) bullets.push(state.lang==='en' ? `Reviews mention ${hitWord} quite often, suggesting it is one of the safer first orders.` : `評論裡較常提到 ${hitWord}，算是這家比較容易留下印象的一項。`);
    const countPos = posWords.filter(w => comments.includes(w)).length;
    if (countPos >= 3) bullets.push(state.lang==='en' ? 'The overall tone is more positive than negative, so it looks safe for a first visit.' : '整體評價偏正面，屬於可以先試一次，再決定要不要回訪的類型。');
    if (store.reviewCount < 50 && store.residualPct < -20) bullets.push(state.lang==='en' ? 'This place still has room to be discovered, which is why its reward is relatively high.' : '這家還有被更多人看見的空間，這也是它嚐鮮分數較高的原因。');
    if (isOpenNow(store.hoursText)) bullets.push(state.lang==='en' ? `It is open now, with a current schedule around ${store.hoursText}.` : `目前屬於營業時段，店鋪開放時間大致為 ${store.hoursText}。`);
    if (!bullets.length) bullets.push(state.lang==='en' ? 'Reviews look mixed but generally workable for a first try.' : '整體評論不算差，適合作為一次先試試看的傳統店選擇。');
    return bullets.slice(0, 4);
  }

  function getHomeRecommendations() {
    const filtered = getHomeCandidates();
    if (filtered.length < 3) {
      return { shortage: true, cards: [] };
    }
    const scored = filtered.map(store => ({ store, score: getPersonalizedTotalScore(store) }))
      .sort((a,b)=> b.score - a.score);
    const best = scored[0].store;
    const remaining = filtered.filter(s => s.id !== best.id);
    const safe = remaining.sort((a,b)=> adjustedMatureScore(b) - adjustedMatureScore(a))[0] || best;
    const remaining2 = remaining.filter(s => s.id !== safe.id);
    const exploreCandidates = remaining2.filter(s => s.reviewCount <= percentile(DATA.stores.map(x=>x.reviewCount), 75)) || remaining2;
    const exploreBase = exploreCandidates.length ? exploreCandidates : remaining2;
    const explore = exploreBase.sort((a,b)=> adjustedExploreScore(b) - adjustedExploreScore(a))[0] || safe || best;
    return { shortage: false, cards: [best, safe, explore] };
  }

  function getHomeCandidates() {
    let pool = DATA.stores.slice();
    if (state.prefs.cuisines.length) {
      pool = pool.filter(store => store.cuisines.some(tag => state.prefs.cuisines.includes(tag)));
    }
    if (state.prefs.budget !== 'any') {
      pool = pool.filter(store => priceBucket(store.priceText) === state.prefs.budget);
    }
    if (state.prefs.time !== 'any') {
      if (state.prefs.time === 'open') pool = pool.filter(store => isOpenNow(store.hoursText));
      else pool = pool.filter(store => store.timeSlots.includes(timeKeyToHans(state.prefs.time)));
    }
    return pool;
  }

  function getMapStores() {
    let pool = DATA.stores.slice();
    const q = state.mapFilters.search.trim().toLowerCase();
    if (q) {
      pool = pool.filter(store => getStoreSearchText(store).includes(q));
    }
    if (state.mapFilters.cuisines.length) {
      pool = pool.filter(store => store.cuisines.some(tag => state.mapFilters.cuisines.includes(tag)));
    }
    const sort = state.mapFilters.sort;
    pool.sort((a,b) => getMapSortScore(b, sort) - getMapSortScore(a, sort));
    return pool;
  }

  function getMapSortScore(store, sort) {
    if (sort === 'popular') return getReviewNorm(store);
    if (sort === 'rated') return getRatingNorm(store);
    if (sort === 'easy') return getAccessScore(store);
    if (sort === 'explore') return getHiddenGemsScore(store);
    return getMapPersonalScore(store);
  }

  function getMapPersonalScore(store) {
    return getPersonalizedTotalScore(store);
  }

  function getPersonalizedTotalScore(store) {
    const base = getBaseScore(store);
    const hasMatch = state.prefs.cuisines.length || state.prefs.budget !== 'any' || state.prefs.time !== 'any';
    const hasPriority = state.prefs.mode !== 'casual';
    const hasDiscovery = state.prefs.acceptance !== 'both';

    let total = base;
    if (hasMatch) total += getMatchScore(store);
    if (hasPriority) total += 2.0 * getPriorityScore(store, state.prefs.mode);
    if (hasDiscovery) total += 1.6 * getDiscoveryScore(store, state.prefs.acceptance);
    return total;
  }

  function getBaseScore(store) {
    return (
      normalize('onlineVis', store.onlineVis) +
      normalize('offlineVis', store.offlineVis) +
      normalize('residualPct', -store.residualPct)
    ) / 3;
  }

  function getMatchScore(store) {
    let parts = [];
    if (state.prefs.cuisines.length) parts.push({ w: 0.45, v: store.cuisines.some(tag => state.prefs.cuisines.includes(tag)) ? 1 : 0 });
    if (state.prefs.budget !== 'any') parts.push({ w: 0.25, v: priceBucket(store.priceText) === state.prefs.budget ? 1 : 0 });
    if (state.prefs.time !== 'any') {
      const timeMatch = state.prefs.time === 'open' ? (isOpenNow(store.hoursText) ? 1 : 0) : (store.timeSlots.includes(timeKeyToHans(state.prefs.time)) ? 1 : 0);
      parts.push({ w: 0.30, v: timeMatch });
    }
    const denom = parts.reduce((s,p)=>s+p.w,0) || 1;
    return parts.reduce((s,p)=>s+p.w*p.v,0) / denom;
  }

  function getPriorityScore(store, mode) {
    const R = getReputationScore(store);
    const A = getAccessScore(store);
    const E = getExploreScore(store);

    if (mode === 'safe') return 0.85 * R + 0.10 * A + 0.05 * E;
    if (mode === 'easy') return 0.05 * R + 0.85 * A + 0.10 * E;
    if (mode === 'explore') return 0.05 * R + 0.10 * A + 0.85 * E;
    return 0.34 * R + 0.33 * A + 0.33 * E;
  }

  function getDiscoveryScore(store, acceptance) {
    const R = getReputationScore(store);
    const E = getExploreScore(store);

    if (acceptance === 'mature') return 0.90 * R + 0.10 * E;
    if (acceptance === 'adventurous') return 0.10 * R + 0.90 * E;
    return 0.50 * R + 0.50 * E;
  }

  function getReputationScore(store) {
    return clamp01(getRatingNorm(store) * 0.60 + getReviewNorm(store) * 0.40);
  }

  function adjustedMatureScore(store) {
    let R = getReputationScore(store);
    if (state.prefs.acceptance === 'mature') R = clamp01(R + 0.30);
    if (state.prefs.acceptance === 'adventurous') R = clamp01(R - 0.30);
    return R;
  }

  function adjustedExploreScore(store) {
    let E = getExploreScore(store);
    if (state.prefs.acceptance === 'mature') E = clamp01(E - 0.30);
    if (state.prefs.acceptance === 'adventurous') E = clamp01(E + 0.30);
    return E;
  }

  function getAccessScore(store) {
    const mtr = 1 - normalize('mtrMin', store.mtrMin);
    const bus = 1 - normalize('busMin', store.busMin);
    const choice = clamp01(store.choiceNorm);
    if (store.isStreet) return clamp01(0.45 * mtr + 0.30 * bus + 0.25 * choice);
    const indoor = 1 - normalize('layer', Math.abs(store.layer));
    return clamp01(0.40 * mtr + 0.25 * bus + 0.20 * choice + 0.15 * indoor);
  }

  function getExploreScore(store) {
    const residual = normalize('residualPct', -store.residualPct);
    const lowReview = 1 - getReviewNorm(store);
    return clamp01(0.60 * residual + 0.40 * lowReview);
  }

  function getCuisinePreferenceBonus(store) {
    return state.prefs.cuisines.length && store.cuisines.some(tag => state.prefs.cuisines.includes(tag)) ? 1 : 0;
  }

  function getHiddenGemsPenalty(store) {
    return Number(store.hiddenGemsPenalty || 0);
  }

  function getHiddenGemsScore(store) {
    return getExploreScore(store) + 0.35 * getCuisinePreferenceBonus(store) - getHiddenGemsPenalty(store);
  }

  function getReviewNorm(store) {
    return normalize('reviewCount', store.reviewCount || 0);
  }

  function getRatingNorm(store) {
    return store.rating == null ? 0 : normalize('rating', store.rating);
  }

  function hasMeaningfulReviewData(store) {
    return Number(store.reviewCount || 0) > 0 && store.rating != null && Number(store.rating || 0) > 0;
  }

  function getDisplayReviewCount(store) {
    return Number(store.reviewCount || 0) > 0 ? String(store.reviewCount) : t().common.noData;
  }

  function getDisplayRating(store) {
    return hasMeaningfulReviewData(store) ? Number(store.rating).toFixed(2) : t().common.noData;
  }

  function normalize(key, value) {
    const vals = DATA.stores.map(s => Number(s[key]) || 0);
    const min = Math.min(...vals), max = Math.max(...vals);
    if (max === min) return 0.5;
    return clamp01((value - min) / (max - min));
  }

  function priceBucket(text) {
    if (!text) return 'any';
    if (text.includes('$0-50') || text.includes('$50以下') || text.includes('Under $50')) return 'p1';
    if (text.includes('$51-100')) return 'p2';
    if (text.includes('$101-200')) return 'p3';
    if (text.includes('$201-400')) return 'p4';
    if (text.includes('$400') || text.includes('>')) return 'p5';
    return 'any';
  }

  function timeKeyToHans(key) {
    return { breakfast:'早餐', lunch:'午餐', tea:'下午茶', dinner:'晚餐', late:'宵夜' }[key] || '';
  }

  function isOpenNow(hoursText) {
    if (!hoursText) return false;
    const ranges = [...hoursText.matchAll(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g)];
    if (!ranges.length) return false;
    const now = new Date();
    let current = now.getHours() * 60 + now.getMinutes();
    return ranges.some(match => {
      let start = toMinutes(match[1]), end = toMinutes(match[2]);
      if (end <= start) {
        if (current < start) current += 24 * 60;
        end += 24 * 60;
      }
      return current >= start && current < end;
    });
  }

  function toMinutes(t) {
    const [h,m] = t.split(':').map(Number);
    return h*60+m;
  }

  function getStore(id) {
    return DATA.stores.find(s => s.id === String(id));
  }

  function getGlobalStats() {
    const onlineAvg = average(DATA.stores.map(s => s.onlineVis)).toFixed(1);
    const offlineAvg = average(DATA.stores.map(s => s.offlineVis)).toFixed(1);
    const potentialAvg = average(DATA.stores.map(s => -s.residualPct)).toFixed(1);
    return {
      storeCount: DATA.stores.length,
      onlineAvg,
      offlineAvg,
      potentialAvg,
      openNowCount: DATA.stores.filter(s => isOpenNow(s.hoursText)).length,
      missionCount: DATA.stores.filter(s => s.rewardPoints >= 50).length,
      lateCount: DATA.stores.filter(s => s.timeSlots.includes('宵夜') || isLateHourStore(s)).length
    };
  }

  function isLateHourStore(store) {
    const ranges = store.hoursText.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g) || [];
    return ranges.some(range => /22:|23:|00:/.test(range));
  }

  function getProgressMetrics() {
    const completedStores = state.completedTasks.map(getStore).filter(Boolean);
    const highPotential = completedStores.filter(s => s.residualPct < -20).length;
    const firstReview = completedStores.filter(s => s.reviewCount < 20).length;
    const cuisineSet = new Set(completedStores.flatMap(s => s.cuisines));
    const routes = Math.min(2, Math.floor(state.favorites.length / 4));
    const badges = BADGES.filter(b => b.unlocked({
      tasks: completedStores.length,
      firstReview,
      favorites: state.favorites.length,
      highPotential,
      routes,
      cuisineKinds: cuisineSet.size
    })).length;
    return { tasks: completedStores.length, highPotential, firstReview, routes, badges, cuisineKinds: cuisineSet.size };
  }

  function getTopCuisine() {
    const counter = {};
    state.completedTasks.map(getStore).filter(Boolean).forEach(store => {
      store.cuisines.forEach(tag => counter[tag] = (counter[tag] || 0) + 1);
    });
    const sorted = Object.entries(counter).sort((a,b)=>b[1]-a[1]);
    return sorted[0] ? sorted[0][0] : '';
  }

  function renderPreferencePills(pack, options) {
    const opts = options && typeof options === 'object' ? options : {};
    const compactCuisine = !!opts.compactCuisine;
    const cuisineText = state.prefs.cuisines.length ? formatPreferenceCuisineText(state.prefs.cuisines, compactCuisine) : pack.common.priceAny;
    const budgetText = pack.modal.budgetOptions[state.prefs.budget];
    const timeText = pack.modal.timeOptions[state.prefs.time];
    const modeText = pack.modal.modeOptions[state.prefs.mode];
    const acceptanceText = pack.modal.acceptanceOptions[state.prefs.acceptance];
    const pills = [
      `${pack.home.pills.cuisines}: ${cuisineText}`,
      `${pack.home.pills.budget}: ${budgetText}`,
      `${pack.home.pills.time}: ${timeText}`,
      `${pack.home.pills.mode}: ${modeText}`,
      `${pack.home.pills.acceptance}: ${acceptanceText}`
    ];
    return pills.map((x, idx) => `<span class="pill${compactCuisine && idx === 0 ? ' compact-cuisine-pill' : ''}">${x}</span>`).join('');
  }

  function formatPreferenceCuisineText(cuisines, compact) {
    const labels = cuisines.map(showCuisineLabel);
    if (!compact || labels.length <= 1) return labels.join(' / ');
    return state.lang === 'en' ? `${labels[0]}, etc.` : `${labels[0]}等`;
  }

  function renderMiniStore(store) {
    return `
      <div class="reward-card">
        <h3>${store.name}</h3>
        <div class="tag-row">${store.cuisines.slice(0,3).map(tag=>`<span class="tag green">${showCuisineLabel(tag)}</span>`).join('')}</div>
        <p>${showAddress(store)}</p>
        <button class="ghost-btn" data-open-store="${store.id}" data-target-page="map">${t().home.goMap}</button>
      </div>
    `;
  }

  function getThemedRouteSuggestions() {
    const themes = state.lang === 'en' ? [
      {
        title: 'Signature first-taste route',
        sub: 'A safer first pass through classic names, from a full meal to tea, dessert, and noodles.',
        stops: [
          { id: '2261802881', kind: 'main' },
          { id: '2261805330', kind: 'snack' },
          { id: '2962803657', kind: 'snack' },
          { id: '3161806146', kind: 'main' }
        ]
      },
      {
        title: 'Mong Kok street classics',
        sub: 'A more casual loop built around strong default picks in Mong Kok.',
        stops: [
          { id: '2262810342', kind: 'main' },
          { id: '2962800773', kind: 'snack' },
          { id: '3162800109', kind: 'snack' },
          { id: '2262806516', kind: 'main' }
        ]
      },
      {
        title: 'Tea-house comfort loop',
        sub: 'A balanced route for people who want a calmer mix of banquet-style classics and lighter stops.',
        stops: [
          { id: '2261248719', kind: 'main' },
          { id: '2262807810', kind: 'snack' },
          { id: '2162233490', kind: 'snack' },
          { id: '2262301118', kind: 'main' }
        ]
      }
    ] : [
      {
        title: '招牌初訪線',
        sub: '先用一站主食打底，再接茶記、甜品，最後回到經典粉麵。',
        stops: [
          { id: '2261802881', kind: 'main' },
          { id: '2261805330', kind: 'snack' },
          { id: '2962803657', kind: 'snack' },
          { id: '3161806146', kind: 'main' }
        ]
      },
      {
        title: '旺角街頭經典線',
        sub: '從默認推薦靠前的旺角老店裡，拼出一條更輕鬆的四站路線。',
        stops: [
          { id: '2262810342', kind: 'main' },
          { id: '2962800773', kind: 'snack' },
          { id: '3162800109', kind: 'snack' },
          { id: '2262806516', kind: 'main' }
        ]
      },
      {
        title: '茶樓舒適線',
        sub: '更適合想慢慢吃、節奏沒那麼趕的一組主食—點心—點心—主食搭配。',
        stops: [
          { id: '2261248719', kind: 'main' },
          { id: '2262807810', kind: 'snack' },
          { id: '2162233490', kind: 'snack' },
          { id: '2262301118', kind: 'main' }
        ]
      }
    ];

    return themes.map(theme => ({
      ...theme,
      stops: theme.stops.map(stop => ({ ...stop, store: getStore(stop.id) })).filter(stop => stop.store)
    })).filter(theme => theme.stops.length === 4);
  }

  function renderRouteThemeCard(theme, pack) {
    return `
      <div class="route-theme-card">
        <div class="route-theme-head">
          <h3>${theme.title}</h3>
          <p>${theme.sub}</p>
        </div>
        <div class="route-stops-grid">
          ${theme.stops.map((stop, idx) => renderRouteStopCard(stop.store, idx + 1, stop.kind, pack)).join('')}
        </div>
      </div>
    `;
  }

  function renderRouteStopCard(store, order, kind, pack) {
    const kindLabel = kind === 'main' ? pack.favorites.stopMain : pack.favorites.stopSnack;
    return `
      <div class="route-stop-card">
        <div class="route-stop-top">
          <span class="route-order">${order}</span>
          <span class="tag ${kind === 'main' ? 'blue' : 'gold'}">${kindLabel}</span>
        </div>
        <h4>${store.name}</h4>
        <div class="tag-row">${store.cuisines.slice(0,2).map(tag => `<span class="tag green">${showCuisineLabel(tag)}</span>`).join('')}</div>
        <p class="route-stop-meta">${state.lang === 'en' ? store.districtEn : store.district} ｜ ${store.priceText || t().common.noData}</p>
        <button class="ghost-btn" data-open-store="${store.id}" data-target-page="map">${t().home.goMap}</button>
      </div>
    `;
  }

  function getClusterLabel(meta) {
    return state.lang === 'en' ? meta.en : state.lang === 'zhHant' ? meta.zhHant : meta.zhHans;
  }
  function getClusterDesc(meta) {
    return state.lang === 'en' ? meta.descEn : state.lang === 'zhHant' ? meta.descHant : meta.descHans;
  }
  function getClusterTip(meta) {
    return state.lang === 'en' ? meta.tipEn : state.lang === 'zhHant' ? meta.tipHant : meta.tipHans;
  }

  function prettyModeText(mode) {
    const pack = t();
    return pack.modal.modeOptions[mode];
  }

  function toggleArrayItem(arr, item) {
    const idx = arr.indexOf(item);
    if (idx >= 0) arr.splice(idx,1);
    else arr.push(item);
  }

  function interpolate(template, vars) {
    return template.replace(/\{(\w+)\}/g, function (_, key) { return (vars[key] !== undefined && vars[key] !== null) ? vars[key] : ''; });
  }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function average(arr) { return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : 0; }
  function percentile(arr, p) {
    if (!arr.length) return 0;
    const sorted = arr.slice().sort((a,b)=>a-b);
    const idx = Math.floor((p/100) * (sorted.length-1));
    return sorted[idx];
  }
  function escapeAttr(s) {
    return String(s).replace(/"/g, '&quot;');
  }

})();
