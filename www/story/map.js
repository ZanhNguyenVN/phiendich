// Stories behind the festivals: which story goes with which festival, and how to look one up.
// The stories themselves are in s1.js to s4.js (one shared story per festival, plus a note per country).
(function (root) {
  const P = root.PD_STORY = {S: {}, N: {}};
  // add stories and per-country notes
  P.add = (stories, notes) => {
    Object.assign(P.S, stories || {});
    for (const [k, v] of Object.entries(notes || {})) P.N[k] = Object.assign(P.N[k] || {}, v);
  };
  // [countries ('' = any), name pattern, story]
  P.R = [
    // Vietnam
    ['VN', /^Tết Nguyên Đán/, 'tet'], ['VN', /Ông Công Ông Táo/, 'ongtao'], ['VN', /Chùa Hương/, 'chuahuong'],
    ['VN', /Đền Hùng|Hùng Vương/, 'hungvuong'], ['VN', /Hàn thực/, 'hanthuc'], ['VN', /Giải phóng miền Nam/, 'vn304'],
    ['VN', /^Quốc khánh/, 'vn29'], ['VN', /Phụ nữ Việt Nam/, 'vnwomen'], ['VN', /Nhà giáo/, 'vnteacher'],
    ['VN', /Vu Lan/, 'vulan'], ['VN', /Rằm tháng Giêng/, 'nguyentieu'], ['VN', /Thanh minh/, 'qingming'],
    // China, Taiwan, Hong Kong
    ['CN', /^Xuân Tiết/, 'chunjie'], ['TW,HK', /^Tết âm lịch/, 'chunjie'], ['SG,MY,PH,ID,TH', /^Tết Nguyên Đán/, 'chunjie'],
    ['CN,TW', /Nguyên Tiêu/, 'nguyentieu'], ['CN,HK,TW', /Thanh Minh/, 'qingming'], ['', /Đoan Ngọ/, 'duanwu'],
    ['VN,CN,TW', /Thất Tịch/, 'qixi'], ['VN,CN,TW,HK,SG,MY', /Trung Thu/, 'midautumn'], ['', /Trùng Cửu/, 'chongyang'],
    ['CN,HK', /Quốc khánh/, 'cn101'], ['CN', /Độc thân/, 'singles'], ['CN', /băng tuyết/, 'harbin'], ['CN', /520/, 'day520'],
    ['TW', /228/, 'tw228'], ['TW', /Song Thập/, 'tw1010'], ['HK', /Đặc khu/, 'hksar'], ['TW,SG,HK', /Trung Nguyên|Yu Lan/, 'vulan'],
    // Japan
    ['JP', /Shōgatsu/, 'shogatsu'], ['JP', /Ōmisoka/, 'omisoka'], ['JP', /Thành nhân/, 'seijin'], ['JP', /Kenkoku/, 'kenkoku'],
    ['JP', /Thiên hoàng/, 'emperorjp'], ['JP', /Xuân phân|Thu phân/, 'higan'], ['JP', /anh đào/, 'hanami'], ['JP', /Golden Week/, 'goldenweek'],
    ['JP', /Tanabata/, 'tanabata'], ['JP', /Umi no Hi/, 'uminohi'], ['JP', /Obon/, 'obon'], ['JP', /Kính lão/, 'keiro'],
    ['JP', /Thể thao/, 'sportsjp'], ['JP', /Văn hóa/, 'bunka'], ['JP', /Cảm tạ Lao động/, 'kinro'], ['JP', /Setsubun/, 'setsubun'],
    ['JP', /Hinamatsuri/, 'hinamatsuri'], ['JP', /Tsukimi/, 'tsukimi'], ['JP', /Shichi-Go-San/, 'shichigosan'],
    // Korea
    ['KR', /Seollal/, 'seollal'], ['KR', /Samiljeol/, 'samiljeol'], ['KR', /^Ngày Tưởng niệm$/, 'krmemorial'], ['KR', /^Ngày Giải phóng$/, 'krliberation'],
    ['KR', /Chuseok/, 'chuseok'], ['KR', /Lập quốc/, 'gaecheonjeol'], ['KR', /Hangul/, 'hangul'], ['KR', /Pepero/, 'pepero'],
    ['KR', /Black Day/, 'blackday'], ['KR', /Cha Mẹ/, 'parentskr'],
    ['', /White Day/, 'whiteday'],
    // Thailand
    ['TH', /Hiến pháp/, 'thconstitution'], ['TH', /Chakri/, 'chakri'], ['TH', /Songkran/, 'songkran'], ['TH', /Đăng quang/, 'coronation'],
    ['TH', /Hoàng hậu/, 'queensuthida'], ['TH', /^Sinh nhật Quốc vương$/, 'thking'], ['TH', /Bhumibol/, 'bhumibol'],
    ['TH', /Chulalongkorn/, 'chulalongkorn'], ['TH', /Loy Krathong/, 'loykrathong'], ['TH', /Makha/, 'makha'], ['TH', /Asahna/, 'asahna'],
    // Singapore, Malaysia, Indonesia, Philippines
    ['SG', /Quốc khánh Singapore/, 'sgnational'], ['MY', /Merdeka/, 'merdeka'], ['MY', /Ngày Malaysia/, 'malaysiaday'], ['MY', /Agong/, 'agong'],
    ['MY', /Thaipusam/, 'thaipusam'], ['ID', /Nyepi/, 'nyepi'], ['ID', /Pancasila/, 'pancasila'], ['ID', /^Quốc khánh$/, 'idindep'],
    ['ID', /Kartini/, 'kartini'], ['ID', /Batik/, 'batik'],
    ['PH', /Rizal/, 'rizal'], ['PH', /EDSA/, 'edsa'], ['PH', /Dũng cảm/, 'valor'], ['PH', /^Ngày Độc lập$/, 'phindep'], ['PH', /Ninoy/, 'ninoy'],
    ['PH', /Anh hùng dân tộc/, 'phheroes'], ['PH', /Bonifacio/, 'bonifacio'], ['PH', /Sinulog/, 'sinulog'], ['PH', /Simbang Gabi/, 'simbanggabi'],
    // India, Middle East
    ['IN', /^Ngày Cộng hòa$/, 'inrepublic'], ['IN', /^Ngày Độc lập$/, 'inindep'], ['IN', /Gandhi/, 'gandhi'], ['IN', /Pongal/, 'pongal'],
    ['', /Holi/, 'holi'], ['', /Diwali|Deepavali/, 'diwali'],
    ['AE', /^Ngày Tưởng niệm$/, 'aecommemoration'], ['AE', /Quốc khánh UAE/, 'aenational'], ['AE', /mua sắm Dubai/, 'dsf'],
    ['SA', /Ngày Thành lập/, 'safounding'], ['SA', /Quốc khánh/, 'sanational'],
    ['TR', /Chủ quyền & Thiếu nhi/, 'trchildren'], ['TR', /Thanh niên & Thể thao/, 'tryouth'], ['TR', /Dân chủ/, 'trdemocracy'],
    ['TR', /^Ngày Chiến thắng$/, 'trvictory'], ['TR', /^Ngày Cộng hòa$/, 'trrepublic'], ['TR', /Hıdırellez/, 'hidirellez'],
    ['EG', /Cách mạng 25\/1/, 'egjan25'], ['EG', /Sinai/, 'sinai'], ['EG', /Sham el-Nessim/, 'shamnessim'], ['EG', /Cách mạng 30\/6/, 'egjun30'],
    ['EG', /Cách mạng 23\/7/, 'egjul23'], ['EG', /Lực lượng Vũ trang/, 'egarmed'], ['EG', /Abu Simbel/, 'abusimbel'],
    // Islam (all countries)
    ['', /Ramadan/, 'ramadan'], ['', /Eid al-Fitr|Aidilfitri|Hari Raya Puasa|Idul Fitri|Ramazan Bayramı/, 'eidfitr'],
    ['', /Eid al-Adha|Hari Raya Haji|Idul Adha|Kurban Bayramı/, 'eidadha'], ['', /Năm mới Hồi giáo/, 'hijri'],
    ['', /Nhà tiên tri|Maulid/, 'mawlid'], ['', /Isra Mi'raj/, 'isra'], ['', /Arafat/, 'arafat'], ['', /Hajj/, 'hajj'],
    // Buddhism
    ['', /Phật Đản|Vesak|Visakha/, 'vesak'],
    // Europe
    ['GB', /Mothering/, 'mothersday'], ['GB', /^Nghỉ lễ/, 'bankholiday'], ['GB', /Notting Hill/, 'nottinghill'], ['GB', /Burns/, 'burns'],
    ['GB', /Pancake/, 'pancake'], ['', /Guy Fawkes/, 'guyfawkes'], ['GB', /Chủ nhật Tưởng niệm/, 'armistice'], ['CA', /^Ngày Tưởng niệm$/, 'armistice'],
    ['FR', /Đình chiến/, 'armistice'], ['FR', /Chiến thắng 1945/, 'victoryeu'], ['FR', /Musique/, 'fetemusique'], ['FR', /Bastille/, 'bastille'],
    ['FR', /Chandeleur/, 'chandeleur'], ['FR', /Beaujolais/, 'beaujolais'], ['', /Cá tháng Tư/, 'aprilfools'],
    ['DE', /Chợ Giáng sinh/, 'xmasmarket'], ['DE', /Silvester/, 'nye'], ['DE', /Oktoberfest/, 'oktoberfest'], ['DE', /Thống nhất/, 'deunity'],
    ['DE', /Martin/, 'stmartin'], ['DE', /Nikolaus/, 'stnicholas'], ['NL', /Sinterklaas/, 'stnicholas'],
    ['IT', /^Ngày Giải phóng$/, 'itliberation'], ['IT', /^Ngày Cộng hòa$/, 'itrepublic'], ['IT', /Ferragosto/, 'assumption'],
    ['ES', /^Ngày Hiến pháp$/, 'esconstitution'], ['ES', /Las Fallas/, 'fallas'], ['ES', /Hội chợ tháng Tư/, 'feria'], ['ES', /San Fermín/, 'sanfermin'],
    ['ES', /Tomatina/, 'tomatina'], ['ES', /Quốc khánh Tây Ban Nha/, 'esnational'], ['ES', /Sant Jordi/, 'santjordi'], ['ES', /San Juan/, 'sanjuan'],
    ['NL', /tulip/, 'tulip'], ['NL', /King's Day/, 'kingsday'], ['NL', /^Ngày Giải phóng$/, 'nlliberation'],
    ['RU', /Kỳ nghỉ Năm mới/, 'newyear'], ['RU', /Bảo vệ Tổ quốc/, 'defender'], ['RU', /Maslenitsa/, 'maslenitsa'], ['RU', /Mùa xuân & Lao động/, 'mayday'],
    ['RU', /^Ngày Chiến thắng$/, 'victoryeu'], ['RU', /Ngày nước Nga/, 'russiaday'], ['RU', /Đoàn kết dân tộc/, 'unityru'],
    ['RU', /Tatiana/, 'tatiana'], ['RU', /Kupala/, 'kupala'],
    // Americas, Oceania
    ['US', /Martin Luther King/, 'mlk'], ['US', /Super Bowl/, 'superbowl'], ['US', /Tổng thống/, 'presidents'], ['US', /Patrick/, 'stpatrick'],
    ['US', /^Ngày Tưởng niệm$/, 'usmemorial'], ['US', /Juneteenth/, 'juneteenth'], ['US', /Quốc khánh Mỹ/, 'july4'], ['US', /Cựu chiến binh/, 'veterans'],
    ['US', /Chuột chũi/, 'groundhog'], ['US,CA', /Tạ ơn/, 'thanksgiving'],
    ['CA', /Gia đình/, 'familyday'], ['CA', /Victoria/, 'victoriaday'], ['CA', /Quốc khánh Canada/, 'canadaday'], ['CA', /Civic/, 'civic'],
    ['CA', /Sự thật & Hòa giải/, 'truthrecon'],
    ['MX', /Guadalupe/, 'guadalupe'], ['MX', /Las Posadas/, 'posadas'], ['MX', /^Ngày Hiến pháp$/, 'mxconstitution'], ['MX', /Benito Juárez/, 'juarez'],
    ['MX', /Cinco de Mayo/, 'cincodemayo'], ['MX', /Quốc khánh Mexico/, 'mxindep'], ['MX', /Người chết/, 'muertos'], ['MX', /^Ngày Cách mạng$/, 'mxrevolution'],
    ['BR', /Tiradentes/, 'tiradentes'], ['BR', /Mình Máu Thánh/, 'corpus'], ['BR', /Festa Junina/, 'festajunina'], ['BR', /Quốc khánh Brazil/, 'brindep'],
    ['BR', /Aparecida/, 'aparecida'], ['BR', /Tuyên bố Cộng hòa/, 'brrepublic'], ['BR', /Ý thức Da đen/, 'blackconsciousness'], ['BR', /Namorados/, 'namorados'],
    ['BR', /Réveillon/, 'nye'],
    ['AR', /Tưởng niệm 24\/3/, 'armemory'], ['AR', /Malvinas/, 'malvinas'], ['AR', /Cách mạng Tháng Năm/, 'mayrevolution'], ['AR', /Quốc kỳ/, 'flagdayar'],
    ['AR', /^Ngày Độc lập$/, 'arindep'], ['AR', /San Martín/, 'sanmartin'], ['AR', /Dulzura/, 'dulzura'], ['AR', /Día del Amigo/, 'amigo'],
    ['AU', /Quốc khánh Úc/, 'australiaday'], ['AU,NZ', /ANZAC/, 'anzac'], ['AU,NZ', /Sinh nhật Quốc vương/, 'kingsbday'], ['AU', /Melbourne/, 'melbournecup'],
    ['AU', /giao thừa Sydney/, 'nye'], ['NZ', /Waitangi/, 'waitangi'], ['NZ', /Matariki/, 'matariki'],
    // shared by many countries
    ['', /Valentine|Valentin|Amor y la Amistad|Enamorados/, 'valentine'], ['', /Halloween/, 'halloween'],
    ['', /Chính thống giáo Copt|Giáng sinh Chính thống/, 'orthoxmas'], ['', /Giáng sinh|Đêm Bình An/, 'christmas'],
    ['', /Ba Vua|Reyes|Hiển Linh|Epifania/, 'epiphany'], ['', /Phục Sinh|Tuần Thánh/, 'easter'], ['', /Thăng Thiên/, 'ascension'],
    ['', /Ngũ Tuần/, 'pentecost'], ['', /Lên Trời/, 'assumption'], ['', /Các Thánh|Các Đẳng|Finados/, 'allsaints'], ['', /Vô nhiễm/, 'immaculate'],
    ['', /Carnaval|Karneval|Venice/, 'carnival'], ['', /^Đêm giao thừa/, 'nye'], ['', /^Năm mới|^Tết Dương lịch/, 'newyear'],
    ['', /Ngày của Mẹ/, 'mothersday'], ['', /Ngày của Cha/, 'fathersday'], ['', /Quốc tế Phụ nữ/, 'womensday'],
    ['', /Thiếu nhi/, 'childrensday'], ['', /Quốc tế Lao động/, 'mayday'], ['', /^Ngày Lao động$/, 'laborday']
  ];
  // the story for a festival, with the note for its country
  P.find = (cc, name) => {
    for (const [ccs, re, key] of P.R) {
      if ((ccs === '' || ccs.split(',').includes(cc)) && re.test(name)) {
        const s = P.S[key];
        return s ? {key, s, note: (P.N[key] || {})[cc] || ''} : null;
      }
    }
    return null;
  };
  P.keyOf = (cc, name) => { for (const [ccs, re, key] of P.R) if ((ccs === '' || ccs.split(',').includes(cc)) && re.test(name)) return key; return null; };
  // the language people greet each other in, per country
  P.LANG = {VN: 'vi', CN: 'zh', TW: 'zh', HK: 'zh', JP: 'ja', KR: 'ko', TH: 'th', SG: 'en', MY: 'ms', ID: 'id', PH: 'tl', IN: 'hi', AE: 'ar', SA: 'ar', TR: 'tr', EG: 'ar',
    GB: 'en', FR: 'fr', DE: 'de', IT: 'it', ES: 'es', NL: 'nl', RU: 'ru', US: 'en', CA: 'en', MX: 'es', BR: 'pt', AR: 'es', AU: 'en', NZ: 'en'};
  // greeting for a story in this country's language (else English, else the first one given)
  P.greet = (s, cc) => {
    if (!s.g) return null;
    const l = P.LANG[cc], g = s.g;
    const k = g[l] ? l : g.en ? 'en' : Object.keys(g)[0];
    return {lang: k, text: g[k][0], roman: g[k][1] || ''};
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
