/* Từ vựng cho "Dịch video": the words game guide videos of Vạn Tượng Kỳ keep using, Chinese → the Vietnamese a
   Vietnamese player says (not word for word), plus short spoken forms of hero names. Names of cards come from
   vsub-names.js (built from the official data); the user's own list (Từ vựng riêng) comes first, then these, then
   the names. Each entry: [Chinese, Vietnamese] or [Chinese, Vietnamese, 1]. Every entry turns a whole label into
   Vietnamese ("阵容" → "Đội hình"); only those marked 1 are also put into a sentence before it is translated, because
   the translator gets them wrong ("棋手" is not "người chơi cờ") and they do not upset its word order. */
/* names: kept as they are even when the translator gets the rest of the line */
window.VSUB_ALIASES = {
  '王者万象棋': 'Vương Giả Vạn Tượng Kỳ', '万象棋': 'Vạn Tượng Kỳ', '王者荣耀': 'Vương Giả Vinh Diệu',
  '云中君': 'Vân Trung Quân', '东皇': 'Đông Hoàng', '太乙': 'Thái Ất', '干将': 'Can Tương', '莫邪': 'Mạc Tà', '明先生': 'Minh tiên sinh',
  '业火': 'Nghiệp Hỏa', '词条': 'dòng hiệu ứng'
};
window.VSUB_TERMS = [
  // the guide
  ['阵容推荐', 'đội hình gợi ý'], ['装备推荐', 'gợi ý trang bị'], ['天赋推荐', 'gợi ý thiên phú'], ['拍卖推荐', 'gợi ý đấu giá'], ['灼烧升级', 'lên cấp nhờ thiêu đốt'], ['控制升级', 'lên cấp nhờ khống chế'],
  ['供给吸血', 'cung cấp hút máu'], ['提供治疗', 'cung cấp hồi máu'], ['临时等级', 'cấp tạm thời', 1], ['阵容组成', 'đội hình'], ['前言', 'mở đầu'], ['成果', 'thành quả'], ['运营思路图', 'lối vận hành'], ['阵容', 'đội hình'], ['运营思路', 'lối vận hành'], ['运营', 'vận hành'], ['思路', 'lối chơi'], ['玩法', 'lối chơi'],
  ['攻略制作', 'hướng dẫn'], ['攻略', 'hướng dẫn'], ['小技巧', 'mẹo nhỏ'], ['站位参考', 'vị trí đứng tham khảo'], ['站位', 'vị trí đứng'],
  // board, shop, levels
  ['拍卖行', 'sàn đấu giá', 1], ['拍卖', 'đấu giá', 1], ['棋手经验', 'kinh nghiệm kỳ thủ', 1], ['棋手', 'kỳ thủ', 1], ['天赋', 'thiên phú', 1], ['装备', 'trang bị', 1],
  ['效果牌', 'bài hiệu ứng', 1], ['效果卡', 'bài hiệu ứng', 1], ['英雄牌', 'bài tướng', 1], ['英雄卡', 'bài tướng', 1], ['同名卡', 'lá trùng tên', 1], ['英雄', 'tướng', 1],
  ['阵营', 'phe', 1], ['羁绊', 'phe', 1], ['真实等级', 'cấp thật', 1], ['等级转化', 'chuyển hóa cấp'], ['转化等级', 'chuyển hóa cấp'], ['转化', 'chuyển hóa'],
  ['升级', 'lên cấp'], ['等级', 'cấp'], ['商店', 'cửa hàng'], ['刷新', 'làm mới'], ['搜牌', 'tìm bài'], ['D牌', 'roll bài'], ['金币', 'vàng'],
  ['经济', 'kinh tế'], ['经验', 'kinh nghiệm'], ['上场', 'lên sân'], ['上阵', 'ra sân'], ['成型', 'thành hình'], ['过渡', 'chuyển tiếp'],
  // fighting
  ['控制效果', 'hiệu ứng khống chế'], ['控制', 'khống chế'], ['灼烧', 'thiêu đốt', 1], ['燃烧', 'thiêu đốt'], ['吸血', 'hút máu', 1], ['回血', 'hồi máu'],
  ['治疗', 'hồi máu'], ['护盾', 'khiên'], ['减伤', 'giảm sát thương'], ['法术伤害', 'sát thương phép'], ['物理伤害', 'sát thương vật lý'],
  ['真实伤害', 'sát thương chuẩn'], ['伤害', 'sát thương'], ['暴击', 'chí mạng'], ['攻速', 'tốc đánh'], ['攻击力', 'sức công'], ['法强', 'công phép'],
  ['大招', 'chiêu cuối'], ['普攻', 'đánh thường'], ['冷却', 'hồi chiêu'], ['前排', 'tuyến trên'], ['后排', 'tuyến sau'], ['主C', 'chủ lực', 1],
  ['C位', 'chủ lực', 1], ['副C', 'phụ lực', 1], ['坦克', 'đỡ đòn'], ['满血', 'đầy máu'], ['残血', 'ít máu'], ['锁血', 'khóa máu', 1], ['保血', 'giữ máu'],
  ['一打七', '1 đánh 7', 1], ['一打五', '1 đánh 5', 1], ['秒杀', 'hạ ngay lập tức'], ['加时赛', 'hiệp phụ', 1], ['克制', 'khắc chế'], ['翻盘', 'lật kèo'],
  // ranking and the season
  ['吃鸡', 'ăn top 1', 1], ['前四', 'top 4', 1], ['上大分', 'leo điểm vù vù', 1], ['上分', 'leo điểm', 1], ['冲分', 'leo điểm', 1], ['掉分', 'tụt điểm'],
  ['连败', 'chuỗi thua', 1], ['连胜', 'chuỗi thắng', 1], ['新赛季', 'mùa mới'], ['赛季', 'mùa'], ['版本答案', 'bài meta', 1], ['版本', 'phiên bản'],
  ['前期', 'đầu game'], ['中期', 'giữa game'], ['后期', 'cuối game'], ['开局', 'đầu trận'], ['节奏', 'nhịp'], ['强势', 'mạnh'],
  // how players talk
  ['家人们', 'anh em', 1], ['兄弟们', 'anh em', 1], ['老铁们', 'anh em', 1], ['宝子们', 'mọi người', 1], ['大家好', 'chào anh em'], ['记得点赞收藏', 'nhớ like và lưu lại nhé', 1],
  ['点赞', 'like', 1], ['收藏', 'lưu lại', 1], ['关注', 'follow', 1], ['学会了吗', 'học được chưa'], ['白嫖', 'ăn free', 1], ['白给', 'cho không'], ['离谱', 'ảo thật sự'],
  ['绝了', 'đỉnh thật sự'], ['太强了', 'quá mạnh'], ['无敌', 'vô đối'], ['天花板', 'đỉnh của chóp'], ['挂机', 'treo máy'],
  // words that come together
  ['灼烧伤害', 'sát thương thiêu đốt'], ['吸血效果', 'hiệu ứng hút máu'], ['回血效果', 'hiệu ứng hồi máu'], ['团战', 'giao tranh'], ['回合', 'vòng']
];
/* numbers that go with a word: rounds, levels, cards, tiers */
window.VSUB_PATTERNS = [
  [/(\d+)\s*[-~—–至到]\s*(\d+)\s*回合/g, ' vòng $1-$2 '], [/(\d+)\s*回合\s*(?:及以后|以后|之后)/g, ' vòng $1 trở đi '], [/第\s*(\d+)\s*回合/g, ' vòng $1 '],
  [/(\d+)\s*回合/g, ' vòng $1 '], [/第\s*(\d+)\s*[次轮]\s*拍卖\s*推荐/g, ' gợi ý đấu giá vòng $1 '], [/第\s*(\d+)\s*[次轮]\s*拍卖/g, ' đấu giá lần $1 '], [/棋手\s*升至\s*(\d+)\s*级/g, ' kỳ thủ lên cấp $1 '],
  [/升至\s*(\d+)\s*级/g, ' lên cấp $1 '], [/升\s*(\d+)\s*级/g, ' tăng $1 cấp '], [/(\d+)\s*级/g, ' cấp $1 '], [/(\d+)\s*张/g, ' $1 lá '], [/(\d+)\s*阶/g, ' bậc $1 '], [/(\d+)\s*星/g, ' $1 sao ']
];
