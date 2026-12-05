// Static content: languages, phrasebook (Vietnamese source sentences), game dictionary.
const PD = window.PD = {};

PD.LANGS = [
  {c:'en',n:'Tiếng Anh',g:'en',t:'en-US'},{c:'zh',n:'Tiếng Trung',g:'zh-CN',t:'zh-CN'},
  {c:'ja',n:'Tiếng Nhật',g:'ja',t:'ja-JP'},{c:'ko',n:'Tiếng Hàn',g:'ko',t:'ko-KR'},
  {c:'fr',n:'Tiếng Pháp',g:'fr',t:'fr-FR'},{c:'de',n:'Tiếng Đức',g:'de',t:'de-DE'},
  {c:'es',n:'Tiếng Tây Ban Nha',g:'es',t:'es-ES'},{c:'th',n:'Tiếng Thái',g:'th',t:'th-TH'},
  {c:'ru',n:'Tiếng Nga',g:'ru',t:'ru-RU'},{c:'it',n:'Tiếng Ý',g:'it',t:'it-IT'},
  {c:'pt',n:'Tiếng Bồ Đào Nha',g:'pt',t:'pt-BR'},{c:'id',n:'Tiếng Indonesia',g:'id',t:'id-ID'},
  {c:'lo',n:'Tiếng Lào',g:'lo',t:'lo-LA'},{c:'km',n:'Tiếng Khmer',g:'km',t:'km-KH'},
  {c:'ar',n:'Tiếng Ả Rập',g:'ar',t:'ar-SA'},{c:'hi',n:'Tiếng Hindi',g:'hi',t:'hi-IN'},
  {c:'tr',n:'Tiếng Thổ Nhĩ Kỳ',g:'tr',t:'tr-TR'},{c:'nl',n:'Tiếng Hà Lan',g:'nl',t:'nl-NL'},
  {c:'ms',n:'Tiếng Mã Lai',g:'ms',t:'ms-MY'},{c:'tl',n:'Tiếng Philippines',g:'tl',t:'fil-PH'}
];
PD.VI = {c:'vi',n:'Tiếng Việt',g:'vi',t:'vi-VN'};

// Phrasebook: main topics -> sub-topics -> Vietnamese sentences (translated on demand)
const P = t => t.split('|');
PD.GROUPS = [
 ['game', 'Game Vạn Tượng Kỳ', [
  ['g_quick', 'Chat nhanh', P('Chào mọi người|Chúc may mắn|Đánh hay quá|GG|Xui quá|Bạn may mắn thật|Lag quá|Đợi tôi một chút|Ván sau gặp lại|Cảm ơn nhé|Tôi về nhất rồi|Bạn chơi giỏi lắm')],
  ['g_strat', 'Chiến thuật, đội hình', P('Tôi đang làm mới cửa hàng|Tôi để dành vàng|Tôi sẽ nâng sao tướng chủ lực|Bạn ghép trang bị gì?|Đội hình này khắc chế được không?|Hàng trước của tôi quá yếu|Tôi cần thêm tướng đỡ đòn|Bạn đấu giá cái gì vậy?|Bạn chọn thiên phú nào?|Cho tôi xin cách chơi đội hình này')],
  ['g_hero', 'Tướng, kỳ thủ', P('Bạn hay chơi kỳ thủ nào?|Kỳ thủ này có kỹ năng gì?|Tướng nào đang mạnh nhất?|Tôi cần Lý Bạch|Đừng lấy tướng của tôi nhé|Tướng này nên đặt ở hàng sau|Tướng này cần trang bị gì?|Phe nào dễ chơi cho người mới?')],
  ['g_friend', 'Kết bạn, rủ chơi', P('Kết bạn nhé|Chơi thêm ván nữa không?|Tối nay bạn có chơi không?|Mấy giờ bạn online?|Bạn ở máy chủ nào?|Tôi gửi lời mời cho bạn rồi|Mình chơi cùng nhau nhé|Tôi là người Việt Nam, tiếng Trung chưa giỏi|Tôi phải đi rồi, hẹn gặp lại')],
  ['g_support', 'Báo lỗi, hỗ trợ', P('Game bị lỗi|Tôi bị mất kết nối|Tôi nạp tiền nhưng chưa nhận được|Tài khoản của tôi bị khóa|Làm sao để đổi tên?|Phần thưởng sự kiện ở đâu?|Mùa giải mới bắt đầu khi nào?|Làm sao để leo hạng nhanh?')]
 ]],
 ['greet', 'Chào hỏi, làm quen', [
  ['hello', 'Chào hỏi', P('Xin chào|Chào buổi sáng|Chào buổi tối|Rất vui được gặp bạn|Lâu rồi không gặp|Tạm biệt|Hẹn gặp lại|Chúc ngủ ngon')],
  ['intro', 'Giới thiệu bản thân', P('Tôi tên là Nam|Tôi đến từ Việt Nam|Tôi là sinh viên|Tôi làm nhân viên văn phòng|Tôi sống ở Việt Nam|Sở thích của tôi là du lịch và chơi game|Đây là lần đầu tôi đến đây|Tôi đang học ngoại ngữ')],
  ['ask', 'Hỏi thăm', P('Bạn khỏe không?|Tôi khỏe, cảm ơn|Bạn tên gì?|Bạn đến từ đâu?|Bạn làm nghề gì?|Bạn sống ở đây lâu chưa?|Cuối tuần bạn thường làm gì?|Cho tôi xin liên lạc của bạn nhé')],
  ['polite', 'Cảm ơn, xin lỗi, nhờ vả', P('Cảm ơn rất nhiều|Không có gì|Xin lỗi|Không sao đâu|Làm phiền bạn một chút|Bạn giúp tôi được không?|Xin lỗi, cho tôi đi qua|Tôi rất cảm kích')],
  ['nound', 'Khi không hiểu', P('Tôi không hiểu|Bạn nói chậm lại được không?|Bạn nhắc lại được không?|Bạn viết ra giúp tôi được không?|Bạn nói tiếng Anh được không?|Tôi chỉ nói được một chút|Từ này nghĩa là gì?|Tôi đang dùng ứng dụng dịch')]
 ]],
 ['air', 'Sân bay', [
  ['checkin', 'Làm thủ tục', P('Quầy làm thủ tục của hãng này ở đâu?|Tôi muốn gửi hành lý này|Hành lý xách tay được bao nhiêu ký?|Tôi muốn ngồi gần cửa sổ|Tôi muốn ngồi cạnh lối đi|Hành lý của tôi bị quá cân, phí bao nhiêu?|Tôi có thể làm thủ tục trực tuyến không?')],
  ['board', 'An ninh, lên máy bay', P('Cửa ra máy bay số mấy?|Mấy giờ bắt đầu lên máy bay?|Tôi có phải tháo giày không?|Tôi có thể mang chai nước này không?|Chuyến bay có đúng giờ không?|Chỗ sạc điện thoại ở đâu?|Tôi bị lỡ chuyến bay')],
  ['immig', 'Nhập cảnh, hải quan', P('Tôi đến đây để du lịch|Tôi đến đây để công tác|Tôi sẽ ở lại bảy ngày|Tôi ở khách sạn này|Đây là vé khứ hồi của tôi|Tôi không có gì cần khai báo|Tôi mang theo thuốc cá nhân|Tôi đi một mình')],
  ['lostbag', 'Hành lý, chuyến bay trễ', P('Hành lý của tôi bị thất lạc|Va li của tôi màu đen, cỡ lớn|Va li của tôi bị hỏng|Khi nào tôi nhận lại được hành lý?|Chuyến bay bị hủy, tôi phải làm gì?|Tôi có được đổi sang chuyến khác không?|Hãng có hỗ trợ khách sạn không?|Tôi muốn được hoàn tiền')]
 ]],
 ['move', 'Đi lại', [
  ['taxi', 'Taxi, Grab', P('Làm ơn đưa tôi đến địa chỉ này|Đi đến đó hết bao nhiêu tiền?|Làm ơn bật đồng hồ tính tiền|Mất bao lâu để đến nơi?|Làm ơn dừng ở đây|Cho tôi xuống ở góc đường kia|Làm ơn mở cốp xe giúp tôi|Tôi trả bằng thẻ được không?')],
  ['metro', 'Tàu điện, xe buýt', P('Ga tàu điện gần nhất ở đâu?|Tôi muốn mua một vé|Vé ngày giá bao nhiêu?|Tàu này có đi đến trung tâm không?|Tôi phải xuống ở trạm nào?|Tôi phải đổi tuyến ở đâu?|Xe buýt số mấy đi đến đây?|Chuyến cuối lúc mấy giờ?')],
  ['train', 'Tàu hỏa, xe khách', P('Tôi muốn đặt vé đi thành phố này|Có ghế nằm không?|Tàu khởi hành từ sân ga nào?|Chuyến này mất bao lâu?|Đây có phải chỗ của tôi không?|Tôi muốn đổi vé sang ngày khác|Toa ăn uống ở đâu?')],
  ['rent', 'Thuê xe', P('Tôi muốn thuê một chiếc xe máy|Thuê một ngày giá bao nhiêu?|Có bao gồm bảo hiểm không?|Tôi cần đặt cọc bao nhiêu?|Trạm xăng gần nhất ở đâu?|Tôi có thể đỗ xe ở đây không?|Xe bị hỏng, tôi phải làm gì?')],
  ['road', 'Hỏi đường', P('Nhà ga ở đâu?|Đi bộ đến đó được không?|Có xa không?|Rẽ trái hay rẽ phải?|Đi thẳng phải không?|Làm ơn chỉ trên bản đồ giúp tôi|Tôi bị lạc đường|Gần đây có nhà vệ sinh không?')]
 ]],
 ['stay', 'Lưu trú', [
  ['in', 'Nhận phòng', P('Tôi đã đặt phòng trước|Đây là mã đặt phòng của tôi|Tôi có thể nhận phòng sớm không?|Có bao gồm bữa sáng không?|Bữa sáng phục vụ lúc mấy giờ?|Mật khẩu wifi là gì?|Tôi cần đặt cọc bao nhiêu?|Mấy giờ trả phòng?')],
  ['svc', 'Yêu cầu dịch vụ', P('Cho tôi thêm một cái khăn tắm|Làm ơn dọn phòng giúp tôi|Tôi muốn giặt quần áo|Làm ơn gọi giúp tôi một chiếc taxi|Gọi tôi dậy lúc sáu giờ sáng|Tôi có thể gửi hành lý ở đây không?|Cho tôi thêm một cái gối|Bạn có ổ cắm chuyển đổi không?')],
  ['issue', 'Sự cố, phàn nàn', P('Điều hòa trong phòng bị hỏng|Phòng tôi không có nước nóng|Bồn cầu bị tắc|Wifi không vào được|Phòng quá ồn, tôi có thể đổi phòng không?|Tôi bị khóa ngoài phòng|Thẻ phòng không mở được cửa|Phòng chưa được dọn')],
  ['out', 'Trả phòng', P('Tôi muốn trả phòng|Tôi có thể trả phòng muộn không?|Cho tôi xem hóa đơn|Khoản này là phí gì?|Tôi muốn ở thêm một đêm|Bạn giữ hành lý giúp tôi đến chiều được không?')],
  ['home', 'Thuê nhà', P('Tôi muốn thuê căn hộ này|Giá thuê một tháng bao nhiêu?|Đã bao gồm điện nước chưa?|Tiền đặt cọc là bao nhiêu?|Hợp đồng tối thiểu bao lâu?|Khi nào tôi có thể dọn vào?|Máy giặt bị hỏng, bạn sửa giúp được không?')]
 ]],
 ['food', 'Ăn uống', [
  ['book', 'Đặt bàn', P('Tôi muốn đặt bàn cho bốn người|Tối nay còn bàn không?|Chúng tôi phải đợi bao lâu?|Cho tôi ngồi ngoài trời|Cho tôi ngồi gần cửa sổ|Tôi đã đặt bàn tên Nam')],
  ['order', 'Gọi món', P('Cho tôi xem thực đơn|Bạn có thực đơn tiếng Anh không?|Món nào ngon nhất ở đây?|Tôi muốn gọi món này|Cho tôi hai phần|Món này có cay không?|Làm ơn đừng cho cay|Cho tôi thêm một chén cơm|Món này đủ cho mấy người ăn?')],
  ['diet', 'Dị ứng, ăn kiêng', P('Tôi bị dị ứng đậu phộng|Tôi bị dị ứng hải sản|Tôi ăn chay|Tôi không ăn thịt heo|Món này có sữa không?|Làm ơn không cho bột ngọt|Món này có gì bên trong?')],
  ['drink', 'Cà phê, trà sữa', P('Cho tôi một ly cà phê sữa đá|Cho tôi một ly trà sữa trân châu|Ít đường, ít đá|Không đường|Cho tôi cỡ lớn|Uống tại đây|Mang đi|Cho tôi một chai nước')],
  ['pay', 'Thanh toán', P('Tính tiền giúp tôi|Chúng tôi trả riêng|Tôi trả bằng thẻ được không?|Đã tính phí phục vụ chưa?|Hình như hóa đơn bị sai|Cho tôi mang phần còn lại về|Cảm ơn, đồ ăn rất ngon')]
 ]],
 ['shop', 'Mua sắm, tiền bạc', [
  ['price', 'Hỏi giá, trả giá', P('Cái này bao nhiêu tiền?|Đắt quá|Bớt chút được không?|Tôi mua hai cái thì giảm bao nhiêu?|Giá cuối cùng là bao nhiêu?|Tôi chỉ xem thôi|Tôi lấy cái này|Có khuyến mãi không?')],
  ['clothes', 'Quần áo, giày', P('Có cỡ lớn hơn không?|Có cỡ nhỏ hơn không?|Tôi có thể thử không?|Phòng thử đồ ở đâu?|Có màu khác không?|Cái này hơi chật|Đôi giày này có cỡ bốn mươi hai không?|Chất liệu này là gì?')],
  ['market', 'Siêu thị, chợ', P('Bạn có bán cái này không?|Quầy rau quả ở đâu?|Cho tôi nửa ký|Cái này có tươi không?|Cho tôi một cái túi|Hạn sử dụng đến khi nào?|Quầy thanh toán ở đâu?')],
  ['sim', 'SIM, điện thoại', P('Tôi muốn mua một sim điện thoại|Gói dữ liệu một tuần giá bao nhiêu?|Có eSIM không?|Bạn lắp sim giúp tôi được không?|Làm sao để nạp thêm tiền?|Tôi cần mua sạc điện thoại|Điện thoại của tôi bị vỡ màn hình')],
  ['money', 'Đổi tiền, ATM', P('Tôi muốn đổi tiền|Tỷ giá hôm nay là bao nhiêu?|Có tính phí không?|Cây ATM gần nhất ở đâu?|Thẻ của tôi bị máy nuốt|Thẻ của tôi bị từ chối|Tôi có thể thanh toán bằng mã QR không?')],
  ['refund', 'Đổi trả, hoàn thuế', P('Tôi muốn đổi cái này|Tôi muốn trả lại hàng|Đây là hóa đơn của tôi|Tôi có được hoàn thuế không?|Quầy hoàn thuế ở đâu?|Bạn gửi hàng về Việt Nam được không?')]
 ]],
 ['fun', 'Tham quan, giải trí', [
  ['ticket', 'Mua vé', P('Cho tôi hai vé người lớn|Có giảm giá cho sinh viên không?|Mấy giờ mở cửa?|Mấy giờ đóng cửa?|Có hướng dẫn viên tiếng Anh không?|Tôi có thể đặt vé trực tuyến không?')],
  ['photo', 'Chụp ảnh', P('Bạn chụp giúp tôi một tấm ảnh được không?|Chụp thêm một tấm nữa nhé|Ở đây có được chụp ảnh không?|Tôi chụp ảnh với bạn được không?|Chụp cả phía sau nữa nhé')],
  ['tour', 'Tour, hoạt động', P('Tôi muốn đặt tour này|Tour bao gồm những gì?|Điểm hẹn ở đâu?|Mấy giờ xuất phát?|Có đưa đón ở khách sạn không?|Tôi muốn hủy tour, có được hoàn tiền không?')],
  ['night', 'Vui chơi, lễ hội', P('Gần đây có chỗ nào vui không?|Quán này mở đến mấy giờ?|Có nhạc sống không?|Vé vào cửa bao nhiêu?|Chợ đêm ở đâu?|Tối nay có lễ hội gì không?|Mấy giờ bắn pháo hoa?')]
 ]],
 ['health', 'Sức khỏe, khẩn cấp', [
  ['pharm', 'Nhà thuốc', P('Nhà thuốc gần nhất ở đâu?|Tôi cần thuốc đau đầu|Tôi cần thuốc cảm cúm|Tôi cần thuốc đau bụng|Thuốc này uống thế nào?|Tôi có cần đơn thuốc không?')],
  ['doctor', 'Khám bệnh', P('Tôi cần gặp bác sĩ|Tôi muốn đặt lịch khám|Bệnh viện gần nhất ở đâu?|Bác sĩ có nói tiếng Anh không?|Tôi có bảo hiểm du lịch|Tôi cần giấy xác nhận để làm bảo hiểm')],
  ['symptom', 'Mô tả triệu chứng', P('Tôi bị sốt|Tôi bị ho|Tôi bị đau họng|Tôi bị đau ở đây|Tôi bị chóng mặt|Tôi bị tiêu chảy|Tôi bị dị ứng|Tôi bị đau từ hôm qua')],
  ['emerg', 'Khẩn cấp', P('Cứu tôi với!|Làm ơn gọi cảnh sát|Làm ơn gọi xe cấp cứu|Có cháy!|Có người bị thương|Tôi bị móc túi|Tôi cần giúp đỡ gấp')],
  ['lost', 'Mất đồ', P('Tôi bị mất hộ chiếu|Tôi bị mất ví|Tôi bị mất điện thoại|Đồn cảnh sát gần nhất ở đâu?|Tôi cần giấy xác nhận mất đồ|Tôi cần liên lạc với Đại sứ quán Việt Nam')]
 ]],
 ['work', 'Công việc', [
  ['meet', 'Họp, thuyết trình', P('Chúng ta bắt đầu cuộc họp nhé|Tôi xin trình bày ý kiến|Tôi đồng ý với ý kiến này|Tôi có ý kiến hơi khác|Anh có thể giải thích thêm không?|Chúng ta tóm tắt lại nhé|Bước tiếp theo là gì?|Cảm ơn mọi người đã tham dự')],
  ['nego', 'Đàm phán, báo giá', P('Bạn gửi báo giá cho tôi được không?|Giá này có thể giảm không?|Số lượng tối thiểu là bao nhiêu?|Thời gian giao hàng là bao lâu?|Điều khoản thanh toán như thế nào?|Chúng tôi cần thêm thời gian để xem xét|Chúng ta có thể ký hợp đồng')],
  ['office', 'Văn phòng, đồng nghiệp', P('Bạn giúp tôi việc này được không?|Hạn chót là khi nào?|Tôi đã hoàn thành rồi|Tôi xin nghỉ phép ngày mai|Tôi sẽ đến muộn mười lăm phút|Máy in bị hỏng|Mình đi ăn trưa nhé')],
  ['call', 'Điện thoại, email', P('Xin chào, tôi gọi từ Việt Nam|Tôi có thể nói chuyện với anh Minh không?|Tôi sẽ gọi lại sau|Bạn có thể để lại lời nhắn không?|Tôi sẽ gửi email cho anh|Tôi đã nhận được email của anh|Tôi gửi kèm tài liệu')],
  ['interview', 'Phỏng vấn xin việc', P('Tôi xin tự giới thiệu|Tôi có hai năm kinh nghiệm|Điểm mạnh của tôi là làm việc nhóm|Tôi muốn học hỏi thêm|Khi nào tôi nhận được kết quả?|Tôi có thể bắt đầu từ tuần sau')]
 ]],
 ['study', 'Học tập', [
  ['class', 'Trong lớp', P('Thưa thầy, em có câu hỏi|Thầy nói lại được không ạ?|Bài tập nộp khi nào?|Trang bao nhiêu ạ?|Em chưa hiểu phần này|Bạn cho mình mượn vở được không?')],
  ['campus', 'Thủ tục, thư viện', P('Thư viện mở cửa đến mấy giờ?|Tôi muốn mượn cuốn sách này|Phòng đào tạo ở đâu?|Tôi muốn đăng ký môn học|Tôi cần giấy xác nhận sinh viên|Ký túc xá ở đâu?')],
  ['friends', 'Bạn bè', P('Cuối tuần này đi chơi không?|Mình học nhóm nhé|Mai gặp ở đâu?|Chúc mừng sinh nhật!|Chúc bạn thi tốt|Cảm ơn bạn đã giúp mình')]
 ]]
];

PD.FAC = [
 ['河洛','Hé Luò','Hà Lạc','Heluo','Xoay quanh cổ tệ (古币): Lý Nguyên Phương, Thuẫn Sơn, Trình Giảo Kim, Thượng Quan Uyển Nhi, Võ Tắc Thiên tạo cổ tệ để dồn cho chủ lực'],
 ['逐鹿','Zhú Lù','Trục Lộc','Zhulu',''],
 ['日落海','Rì Luò Hǎi','Nhật Lạc Hải','Sunset Sea','Nhiều thẻ Chỉnh bị (整备), nâng cấp lõi Hải Đô (海都核心)'],
 ['三分之地','Sān Fēn Zhī Dì','Tam Phân Chi Địa','Land of Three Kingdoms','Dựa vào hiệu ứng Ra sân (登场): Tào Tháo có thể đưa tướng Tam Phân ra sân, Tiểu Kiều giúp đồng đội lên cấp'],
 ['大河流域','Dà Hé Liú Yù','Đại Hà Lưu Vực','Great River Basin',''],
 ['无阵营','Wú Zhènyíng','Không phe','No faction','Có thẻ Nhiếp linh (摄灵) hút cấp của đồng đội gần nhất']];

const noTone = s => s.normalize('NFD').replace(/[̀-ͯ]/g,'');
PD.facVi = f => (PD.FAC.find(x=>x[0]===f)||['','',f])[2];

PD.LORDS = '镜|Jìng|Kính;小妲己|Xiǎo Dájǐ|Tiểu Đát Kỷ;嬴律|Yíng Lǜ|Doanh Luật;瑶妹|Yáo Mèi|Dao Muội;弈星|Yì Xīng|Dịch Tinh;孙小宾|Sūn Xiǎobīn|Tôn Tiểu Tân;常小娥|Cháng Xiǎo’é|Thường Tiểu Nga;白歌|Bái Gē|Bạch Ca;闹闹|Nào Nào|Náo Náo;香香|Xiāng Xiāng|Hương Hương;乔汐|Qiáo Xī|Kiều Tịch;庄小鱼|Zhuāng Xiǎoyú|Trang Tiểu Ngư;明先生|Míng Xiānsheng|Minh tiên sinh;玉环|Yùhuán|Ngọc Hoàn;马可|Mǎkě|Marco (Mã Khả);昭君|Zhāojūn|Chiêu Quân;班叔|Bān Shū|Ban thúc;姜导|Jiāng Dǎo|Khương đạo;阿离|Ā Lí|A Ly;安琪拉|Ānqílā|Angela;武凤|Wǔ Fèng|Võ Phượng|Gợi ý cho người mới: thêm 3 ô năng lượng đầu trận và sau mỗi lần đấu giá'
 .split(';').map(l=>{const[zh,py,vi,m]=l.split('|');return{zh,py,vi,en:noTone(py),meta:m||'Kỳ thủ'}});

const RL={'法师':'Pháp sư / Mage','战士':'Đấu sĩ / Fighter','普通射手':'Xạ thủ / Marksman','416射手':'Xạ thủ 416 / Marksman','物理坦克':'Đỡ đòn / Tank','刺客':'Sát thủ / Assassin','辅助':'Hỗ trợ / Support','法坦':'Pháp sư đỡ đòn / Mage tank','法战':'Pháp chiến / Battle mage','法射':'Pháp xạ / Magic marksman','法刺':'Pháp sát / Magic assassin','近战':'cận chiến','远程':'đánh xa'};
const EN_OV={'安琪拉':'Angela','亚瑟':'Arthur','马可波罗':'Marco Polo','米莱狄':'Milady','雅典娜':'Athena','露娜':'Luna','鲁班七号':'Luban No.7','鲁班大师':'Master Luban','艾琳':'Erin','亚连':'Allen'};
PD.HEROES = ('干将莫邪|Gānjiāng Mòyé|Can Tương Mạc Tà|1|大河流域|法师·远程;狂铁|Kuáng Tiě|Cuồng Thiết|1|日落海|战士·近战;李元芳|Lǐ Yuánfāng|Lý Nguyên Phương|1|河洛|普通射手·远程;牛魔|Niú Mó|Ngưu Ma|1|无阵营|物理坦克·近战;苏烈|Sū Liè|Tô Liệt|1|河洛|物理坦克·近战;孙膑|Sūn Bìn|Tôn Tẫn|1|逐鹿|法师·远程;孙尚香|Sūn Shàngxiāng|Tôn Thượng Hương|1|三分之地|416射手·远程;曜|Yào|Diệu|1|逐鹿|战士·近战;弈星|Yì Xīng|Dịch Tinh|1|无阵营|法师·远程;'+
'百里守约|Bǎilǐ Shǒuyuē|Bách Lý Thủ Ước|2|河洛|416射手·远程;百里玄策|Bǎilǐ Xuáncè|Bách Lý Huyền Sách|2|河洛|刺客·近战;蔡文姬|Cài Wénjī|Thái Văn Cơ|2|三分之地|辅助·近战;曹操|Cáo Cāo|Tào Tháo|2|三分之地|战士·近战;大乔|Dà Qiáo|Đại Kiều|2|三分之地|辅助·远程;盾山|Dùn Shān|Thuẫn Sơn|2|河洛|物理坦克·近战;公孙离|Gōngsūn Lí|Công Tôn Ly|2|无阵营|普通射手·远程;鬼谷子|Guǐgǔzǐ|Quỷ Cốc Tử|2|大河流域|辅助·近战;廉颇|Lián Pō|Liêm Pha|2|逐鹿|物理坦克·近战;马可波罗|Mǎkě Bōluó|Marco Polo|2|日落海|416射手·远程;蒙恬|Méng Tián|Mông Điềm|2|逐鹿|物理坦克·近战;梦奇|Mèng Qí|Mộng Kỳ|2|无阵营|法坦·近战;米莱狄|Mǐláidí|Milady|2|日落海|法师·远程;芈月|Mǐ Yuè|Mị Nguyệt|2|逐鹿|法师·近战;墨子|Mòzǐ|Mặc Tử|2|逐鹿|法坦·近战;沈梦溪|Shěn Mèngxī|Thẩm Mộng Khê|2|河洛|法师·远程;项羽|Xiàng Yǔ|Hạng Vũ|2|大河流域|物理坦克·近战;亚连|Yàlián|Allen (Á Liên)|2|日落海|法战·近战;虞姬|Yú Jī|Ngu Cơ|2|大河流域|普通射手·远程;赵云|Zhào Yún|Triệu Vân|2|三分之地|战士·近战;'+
'阿轲|Ā Kē|A Kha|3|无阵营|刺客·近战;安琪拉|Ānqílā|Angela|3|日落海|法师·远程;白起|Bái Qǐ|Bạch Khởi|3|逐鹿|物理坦克·近战;苍|Cāng|Thương|3|无阵营|普通射手·远程;程咬金|Chéng Yǎojīn|Trình Giảo Kim|3|河洛|物理坦克·近战;狄仁杰|Dí Rénjié|Địch Nhân Kiệt|3|河洛|普通射手·远程;貂蝉|Diāochán|Điêu Thuyền|3|三分之地|法师·近战;朵莉亚|Duǒlìyà|Dolia|3|日落海|辅助·远程;姬小满|Jī Xiǎomǎn|Cơ Tiểu Mãn|3|日落海|战士·近战;镜|Jìng|Kính|3|逐鹿|刺客·近战;铠|Kǎi|Khải|3|河洛|战士·近战;老夫子|Lǎo Fūzǐ|Lão Phu Tử|3|逐鹿|战士·近战;刘禅|Liú Shàn|Lưu Thiện|3|三分之地|物理坦克·近战;马超|Mǎ Chāo|Mã Siêu|3|三分之地|战士·近战;明世隐|Míng Shìyǐn|Minh Thế Ẩn|3|无阵营|辅助·远程;裴擒虎|Péi Qínhǔ|Bùi Cầm Hổ|3|无阵营|刺客·近战;少司缘|Shǎo Sīyuán|Thiếu Tư Duyên|3|大河流域|辅助·远程;西施|Xī Shī|Tây Thi|3|逐鹿|法师·远程;亚瑟|Yàsè|Arthur|3|日落海|物理坦克·近战;瑶|Yáo|Dao|3|大河流域|辅助·远程;云中君|Yún Zhōng Jūn|Vân Trung Quân|3|大河流域|刺客·近战;张良|Zhāng Liáng|Trương Lương|3|大河流域|法师·远程;钟馗|Zhōng Kuí|Chung Quỳ|3|河洛|辅助·近战;猪八戒|Zhū Bājiè|Trư Bát Giới|3|无阵营|法坦·近战;'+
'艾琳|Àilín|Erin (Ngải Lâm)|4|日落海|法射·远程;扁鹊|Biǎn Què|Biển Thước|4|逐鹿|辅助·远程;大司命|Dà Sīmìng|Đại Tư Mệnh|4|大河流域|物理坦克·近战;韩信|Hán Xìn|Hàn Tín|4|大河流域|刺客·近战;莱西奥|Láixī’ào|Lai Tây Áo|4|日落海|416射手·远程;李白|Lǐ Bái|Lý Bạch|4|河洛|刺客·近战;李信|Lǐ Xìn|Lý Tín|4|河洛|战士·远程;刘邦|Liú Bāng|Lưu Bang|4|大河流域|法坦·近战;蒙犽|Méng Yá|Mông Nha|4|逐鹿|416射手·远程;上官婉儿|Shàngguān Wǎn’ér|Thượng Quan Uyển Nhi|4|河洛|法师·远程;孙悟空|Sūn Wùkōng|Tôn Ngộ Không|4|无阵营|刺客·近战;太乙真人|Tàiyǐ Zhēnrén|Thái Ất Chân Nhân|4|无阵营|物理坦克·近战;小乔|Xiǎo Qiáo|Tiểu Kiều|4|三分之地|法师·远程;雅典娜|Yǎdiǎnnà|Athena|4|日落海|法坦·近战;嬴政|Yíng Zhèng|Doanh Chính|4|逐鹿|法师·远程;甄姬|Zhēn Jī|Chân Cơ|4|三分之地|法师·远程;诸葛亮|Zhūgě Liàng|Gia Cát Lượng|4|三分之地|法师·远程;庄周|Zhuāng Zhōu|Trang Chu|4|逐鹿|法坦·近战;'+
'敖隐|Áo Yǐn|Ngao Ẩn|5|大河流域|普通射手·远程;东皇太一|Dōnghuáng Tàiyī|Đông Hoàng Thái Nhất|5|大河流域|物理坦克·近战;海诺|Hǎinuò|Hải Nặc|5|日落海|法师·远程;海月|Hǎi Yuè|Hải Nguyệt|5|无阵营|法坦·近战;花木兰|Huā Mùlán|Hoa Mộc Lan|5|河洛|战士·近战;姜子牙|Jiāng Zǐyá|Khương Tử Nha|5|无阵营|法师·远程;鲁班大师|Lǔbān Dàshī|Lỗ Ban Đại Sư|5|逐鹿|辅助·近战;鲁班七号|Lǔbān Qīhào|Lỗ Ban số 7|5|逐鹿|416射手·远程;露娜|Lùnà|Luna|5|日落海|法刺·近战;吕布|Lǚ Bù|Lữ Bố|5|三分之地|战士·近战;司空震|Sīkōng Zhèn|Tư Không Chấn|5|河洛|法师·远程;武则天|Wǔ Zétiān|Võ Tắc Thiên|5|河洛|法师·远程;杨玉环|Yáng Yùhuán|Dương Ngọc Hoàn|5|无阵营|法师·远程;周瑜|Zhōu Yú|Chu Du|5|三分之地|法坦·近战')
 .split(';').map(l=>{const[zh,py,vi,t,fac,role]=l.split('|');const[r1,r2]=role.split('·');return{zh,py,vi,t:+t,fac,en:EN_OV[zh]||noTone(py),meta:'Bậc '+t+' · '+PD.facVi(fac)+' · '+(RL[r1]||r1)+', '+(RL[r2]||r2)}});

PD.TERMS = '英雄牌|yīngxióng pái|thẻ tướng|hero card;棋手|qíshǒu|kỳ thủ|tactician;阵营|zhènyíng|phe|faction;阶|jiē|bậc (độ hiếm 1–5)|tier;商店|shāngdiàn|cửa hàng|shop;刷新|shuāxīn|làm mới cửa hàng|refresh / reroll;能量|néngliàng|năng lượng|energy;古币|gǔbì|cổ tệ (đồng xu cổ)|ancient coin;拍卖|pāimài|đấu giá|auction;天赋|tiānfù|thiên phú|talent;效果牌|xiàoguǒ pái|thẻ hiệu ứng|effect card;战术牌|zhànshù pái|thẻ chiến thuật|tactic card;装备|zhuāngbèi|trang bị|item;合成|héchéng|ghép, hợp thành|merge / combine;觉醒|juéxǐng|thức tỉnh|awaken;登场|dēngchǎng|ra sân|on deploy;整备|zhěngbèi|chỉnh bị (giữa các vòng)|prepare;牺牲|xīshēng|hy sinh|sacrifice;召唤|zhàohuàn|triệu hồi|summon;开团|kāituán|mở giao tranh|on combat start;凯旋|kǎixuán|khải hoàn (sau khi thắng)|triumph;复生|fùshēng|hồi sinh|revive;摄灵|shèlíng|nhiếp linh (hút cấp)|soul siphon;秘技|mìjì|bí kỹ của kỳ thủ|secret skill;临时等级|línshí děngjí|cấp tạm thời|temporary level;永久等级|yǒngjiǔ děngjí|cấp vĩnh viễn|permanent level;阵容|zhènróng|đội hình|line-up / comp;主C|zhǔ C|chủ lực gánh đội|main carry;前排|qiánpái|hàng trước|front row;后排|hòupái|hàng sau|back row;回合|huíhé|vòng đấu|round;血量|xuèliàng|lượng máu|HP;吃鸡|chījī|về nhất|win 1st place;上分|shàngfēn|leo hạng|climb rank'
 .split(';').map(l=>{const[zh,py,vi,en]=l.split('|');return{zh,py,vi,en}});
