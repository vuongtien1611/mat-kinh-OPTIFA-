/**
 * MẮT VIỆT - CONTENT DATA (js/content-data.js)
 * Dữ liệu nội dung: cửa hàng, bài viết, danh bạ thương hiệu.
 * Danh sách cửa hàng và tiêu đề bài viết đối chiếu với matviet.vn ngày 30/11/2026.
 */

// [tên, thành phố, địa chỉ, giờ mở cửa, số máy nhánh]
const STORES_DATA = [
  ['Mắt Việt Aeonmall Bình Dương', 'Hồ Chí Minh', 'Lô G20 Tầng Trệt, TTMS Aeon Bình Dương Canary, Số 01 Đại lộ Bình Dương, Khu phố Bình Giao, Phường Thuận Giao, TP. HCM', '10:00 - 22:00', '3001'],
  ['Mắt Việt Vincom 30/04 Xuân Khánh', 'Cần Thơ', 'PG 102 TTTM Vincom, Số 209 Đường 30/4, Phường Ninh Kiều, TP. Cần Thơ', '10:00 - 21:00', '3005'],
  ['Mắt Việt Vincom Center Đà Nẵng', 'Đà Nẵng', 'L1-K9 Lầu 1, Vincom Center, Số 910A Ngô Quyền, Phường An Hải Bắc, Quận Sơn Trà, TP. Đà Nẵng', '10:00 - 22:00', '2001'],
  ['Mắt Việt Vincom Biên Hòa', 'Đồng Nai', 'L1-K1A, Tầng 1, Vincom Biên Hòa, 1096 Đường Phạm Văn Thuận, TP. Biên Hòa, Đồng Nai', '10:00 - 22:00', '231'],
  ['Hào Phát Bảo Lộc', 'Lâm Đồng', '12 Đường Lê Thị Pha, Phường 1 Bảo Lộc, Tỉnh Lâm Đồng', '8:30 - 21:00', '2002'],
  ['Mắt Việt BigC Mỹ Tho', 'Tiền Giang', 'S10 Tầng trệt, TTTM Big C Mỹ Tho, Số 545 Lê Văn Phẩm, Phường 5, TP. Mỹ Tho, Tỉnh Tiền Giang', '8:00 - 22:00', '3006'],
  ['Mắt Việt Aeonmall Long Biên', 'Hà Nội', 'T213 Lầu 2, AEON MALL Long Biên, Số 27 Cổ Linh, Phường Long Biên, TP. Hà Nội', '10:00 - 22:00', '1003'],
  ['Mắt Việt Vincom Bà Triệu', 'Hà Nội', 'L04-94A Tầng L04, 191 Bà Triệu, Phường Hai Bà Trưng, TP. Hà Nội', '10:00 - 22:00', '114'],
  ['Mắt Việt Vincom Đồng Khởi', 'Hồ Chí Minh', 'B1-18-19 Tầng B1, TTTM Vincom Center Đồng Khởi, 72 Lê Thánh Tôn, Phường Sài Gòn, TP. HCM', '10:00 - 22:00', '227'],
  ['Mắt Việt Cách Mạng Tháng Tám', 'Hồ Chí Minh', '183B Đường Cách Mạng Tháng 8, Phường Bàn Cờ, TP. HCM', '8:30 - 21:00', '5003'],
  ['Mắt Việt SC VivoCity', 'Hồ Chí Minh', 'Số 02-12ab Tầng 2, SC VivoCity, 1058 Đại lộ Nguyễn Văn Linh, Phường Tân Hưng, TP. HCM', '10:00 - 22:00', '5005'],
  ['Mắt Việt Crescent Mall', 'Hồ Chí Minh', '3F-38A Lầu 3, Crescent Mall, 101 Tôn Dật Tiên, Phú Mỹ Hưng, Phường Tân Mỹ, TP. HCM', '10:00 - 22:00', '5006'],
  ['Mắt Việt Ba Tháng Hai', 'Hồ Chí Minh', '175-177 Đường Ba Tháng Hai, Phường Vườn Lài, TP. HCM', '8:30 - 21:00', '3007'],
  ['Mắt Việt Vincom Center Landmark 81', 'Hồ Chí Minh', 'Tầng L1, Vincom Center Landmark 81, 772 Điện Biên Phủ, Phường Thạnh Mỹ Tây, TP. HCM', '10:00 - 22:00', '5011'],
  ['Mắt Việt Hoàng Hoa Thám', 'Hồ Chí Minh', '20 Hoàng Hoa Thám, Phường Bảy Hiền, TP. HCM', '8:30 - 21:00', '5013'],
  ['Mắt Việt Aeonmall Celadon Tân Phú', 'Hồ Chí Minh', 'Lô L1-K1A, Tầng L1 AEON Mall Celadon Tân Phú, 30 Tân Thắng, Phường Tân Sơn Nhì, TP. HCM', '10:00 - 22:00', '5008'],
  ['Mắt Việt Aeonmall Bình Tân', 'Hồ Chí Minh', 'F29A Tầng 1, AEON Mall Bình Tân, Số 1 Đường 17A, Phường An Lạc, TP. HCM', '10:00 - 22:00', '5009'],
  ['Mắt Việt Sense City Phạm Văn Đồng', 'Hồ Chí Minh', 'T-28a Tầng Trệt, Sense City, 240-242 Kha Vạn Cân, Phường Hiệp Bình Chánh, TP. HCM', '9:30 - 22:00', '5016'],
  ['Mắt Việt Hoàng Diệu', 'Hồ Chí Minh', '62 Hoàng Diệu 2, Phường Thủ Đức, TP. HCM', '8:30 - 21:00', '5004'],
  ['Mắt Việt Quốc Hương', 'Hồ Chí Minh', '14L Quốc Hương, Phường An Khánh, TP. HCM', '8:30 - 21:00', '5014'],
  ['Mắt Việt Sala', 'Hồ Chí Minh', '153 Đường Nguyễn Cơ Thạch, Phường An Khánh, TP. HCM', '8:30 - 20:30', '102'],
  ['Mắt Việt Aeon Mall Hà Đông', 'Hà Nội', 'T244 Tầng 2, Aeon Mall Hà Đông, KDC Hoàng Văn Thụ, Phường Dương Nội, TP. Hà Nội', '10:00 - 22:00', '228'],
  ['Mắt Việt Vincom Grand Park', 'Hồ Chí Minh', 'L1-K5 Tầng 1, Vincom Mega Mall Grand Park, 88 Phước Thiện, Phường Thủ Đức, TP. HCM', '10:00 - 22:00', '229'],
  ['Mắt Việt Parc Mall', 'Hồ Chí Minh', 'L2-16 Tầng 2, TTTM Topaz Elite, 547-549 Tạ Quang Bửu, Phường Chánh Hưng, TP. HCM', '10:00 - 22:00', '116'],
  ['Mắt Việt Aeon Mall Huế', 'Huế', 'T210 Tầng 2, Số 8 Võ Nguyên Giáp, Phường An Cựu, TP. Huế', '10:00 - 22:00', '115'],
  ['Mắt Việt Gò Vấp', 'Hồ Chí Minh', '414 Nguyễn Văn Nghi, Phường Hạnh Thông, TP. HCM', '8:30 - 21:00', '322'],
  ['Mắt Việt Estella Place', 'Hồ Chí Minh', 'Lô 20B Tầng 2, Estella Place, 88 Song Hành, An Phú, Thủ Đức, TP. HCM', '10:00 - 22:00', '117'],
  ['Mắt Việt Vincom Plaza Vinh', 'Nghệ An', 'L1-11 Tầng L1, TTTM Vincom Vinh, Phường Thành Vinh, Nghệ An', '10:00 - 22:00', '118'],
  ['Mắt Việt Diamond Plaza', 'Hồ Chí Minh', 'Lầu 3, Diamond Plaza, 34 Lê Duẩn, Phường Sài Gòn, TP. HCM', '9:30 - 22:00', '230'],
  ['Mắt Việt Hùng Vương Plaza', 'Hồ Chí Minh', '1F-13-02 Hùng Vương Plaza, 126 Hồng Bàng, TP. HCM', '9:30 - 22:00', '119'],
  ['Mắt Việt Lê Văn Sỹ', 'Hồ Chí Minh', '273-275 Lê Văn Sỹ, TP. HCM', '8:30 - 21:00', '323']
].map(([name, city, address, hours, ext], index) => ({ id: index + 1, name: name.toUpperCase(), city, address, hours, phone: `19006081 - ${ext}` }));

const HSTATIC_ARTICLE = 'https://cdn.hstatic.net/files/200000689681/article/';
const HSTATIC_FILE = 'https://file.hstatic.net/200000689681/article/';
const UNSPLASH = id => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

// Bài có "url" là bài trên matviet.vn (mở trang gốc); bài có "body" đọc ngay trong trang
const BLOG_POSTS = [
  {
    id: 'chon-gong-theo-khuon-mat', category: 'Tư vấn chọn kính', date: '28/11/2026', views: 5,
    title: 'Bí Quyết Chọn Gọng Kính Phù Hợp Hoàn Hảo Cho Từng Dáng Khuôn Mặt',
    image: '../assets/banners/web/banner_6.jpg',
    excerpt: 'Mặt tròn, mặt vuông hay mặt trái xoan nên đeo kính gì? Gợi ý chọn dáng gọng để tôn đường nét tự nhiên.',
    body: [
      'Nguyên tắc dễ nhớ là chọn dáng gọng tương phản nhẹ với đường nét khuôn mặt. Mặt tròn hợp gọng vuông hoặc chữ nhật để tạo cảm giác thon gọn.',
      'Mặt vuông hoặc chữ điền hài hòa hơn với gọng tròn, oval. Mặt trái xoan khá linh hoạt, có thể thử gọng đa giác, mắt mèo hay phi công.',
      'Ngoài dáng gọng, hãy chú ý chiều ngang gọng xấp xỉ chiều ngang khuôn mặt và cầu kính ôm sống mũi, không trượt khi cúi đầu.'
    ]
  },
  {
    id: 'trong-doi-mau', category: 'Mẹo hay với kính', date: '25/11/2026', views: 4,
    title: 'Tròng Kính Đổi Màu Transitions: Bảo Vệ Thị Lực 2 Trong 1',
    image: UNSPLASH('photo-1572635196237-14b3f281503f'),
    excerpt: 'Trong suốt trong nhà, sẫm màu khi ra nắng: cơ chế của tròng đổi màu và ai nên dùng.',
    body: [
      'Tròng đổi màu chứa các phân tử nhạy với tia cực tím. Khi ra ngoài trời, chúng thay đổi cấu trúc làm tròng sẫm lại; vào trong nhà tròng trong dần trở lại.',
      'Loại tròng này tiện cho người thường xuyên di chuyển giữa trong nhà và ngoài trời, không muốn mang theo hai cặp kính.',
      'Lưu ý kính chắn gió ô tô cản phần lớn tia UV nên tròng đổi màu thông thường có thể không sẫm nhiều khi lái xe.'
    ]
  },
  {
    id: 'rayban-aviator', category: 'Lifestyle', date: '20/11/2026', views: 3,
    title: 'Ray-Ban Aviator: Hành Trình Gần 90 Năm Của Một Biểu Tượng',
    image: UNSPLASH('photo-1511499767150-a48a237f0083'),
    excerpt: 'Từ món đồ bảo hộ cho phi công trở thành phụ kiện quen thuộc của điện ảnh và thời trang.',
    body: [
      'Aviator ra đời cuối thập niên 1930 nhằm giúp phi công bớt chói khi bay ở độ cao lớn.',
      'Dáng tròng giọt nước phủ rộng vùng nhìn cùng gọng kim loại mảnh nhanh chóng bước ra khỏi buồng lái và xuất hiện trên màn ảnh.',
      'Ngày nay Aviator có nhiều kích cỡ và màu tròng, dễ phối với trang phục công sở lẫn dạo phố.'
    ]
  },
  {
    id: 'anh-sang-xanh', category: 'Bí quyết chăm sóc mắt', date: '14/11/2026', views: 2,
    title: 'Mỏi Mắt Vì Màn Hình Và Cách Phòng Ngừa',
    image: UNSPLASH('photo-1508296695146-257a814070b4'),
    excerpt: 'Khô rát, mỏi mắt, nhức đầu khi nhìn màn hình lâu: những thói quen đơn giản giúp mắt dễ chịu hơn.',
    body: [
      'Khi tập trung nhìn màn hình, chúng ta chớp mắt ít hơn khiến bề mặt mắt khô nhanh.',
      'Quy tắc 20-20-20: cứ khoảng 20 phút, nhìn vật cách 6 mét (20 feet) trong 20 giây.',
      'Đặt màn hình thấp hơn tầm mắt, giảm phản chiếu và đi khám nếu triệu chứng kéo dài.'
    ]
  },
  {
    id: 'bao-quan-kinh', category: 'Mẹo hay với kính', date: '05/11/2026', views: 1,
    title: '5 Thói Quen Khiến Mắt Kính Dễ Bị Xước Và Biến Dạng',
    image: UNSPLASH('photo-1574258495973-f010dfbb5371'),
    excerpt: 'Lau kính bằng vạt áo, cài kính lên đầu, để kính trong ô tô nóng: hãy dừng lại trước khi quá muộn.',
    body: [
      'Không lau tròng khô bằng áo hay khăn giấy; hãy rửa trôi bụi rồi lau bằng khăn microfiber.',
      'Không cài kính lên đầu và luôn tháo kính bằng hai tay để càng kính không lệch.',
      'Tránh để kính nơi nhiệt độ cao, tránh hóa chất tẩy rửa mạnh và cất kính vào hộp khi không dùng.'
    ]
  },
  {
    id: 'louis-vuitton', category: 'Tin tức', date: '10/11/2026', views: 95,
    title: 'Kính Louis Vuitton: Các dòng kính và giá tham khảo',
    image: `${HSTATIC_ARTICLE}kinh-louis-vuitton-tong-quan_c1c8a38ebad14eb29d47a3ed46c6c2e8_grande.png`,
    excerpt: 'Tổng quan các dáng kính LV phổ biến cùng khoảng giá tham khảo.',
    url: 'https://matviet.vn/blogs/news/kinh-louis-vuitton'
  },
  {
    id: 'lens-do-mat', category: 'Tin tức', date: '31/10/2026', views: 90,
    title: 'Đeo lens bị đỏ mắt phải làm sao? Nguyên nhân và cách xử trí',
    image: `${HSTATIC_FILE}thumb_cho_web__89__3baf4b3bc4254669918001f1b4e3497f_large.png`,
    excerpt: 'Việc cần làm ngay khi mắt đỏ lúc đeo kính áp tròng và dấu hiệu nên đi khám.',
    url: 'https://matviet.vn/blogs/news/deo-kinh-ap-trong-bi-do-mat-nguyen-nhan-la-gi-va-cach-khac-phuc'
  },
  {
    id: 'aeon-binh-tan', category: 'Tin tức', date: '22/10/2026', views: 80,
    title: 'Mắt Việt AEON Mall Bình Tân tưng bừng khai trương, ưu đãi đến 50%',
    image: `${HSTATIC_ARTICLE}anh_chatgpt_10_35_54_22_thg_10__2026_ce801f264b394a89a3db311652945ed6_large.png`,
    excerpt: 'Cửa hàng mới tại AEON Mall Bình Tân cùng loạt ưu đãi dịp khai trương.',
    url: 'https://matviet.vn/blogs/news/khai-truong-mat-viet-aeon-mall-binh-tan'
  },
  {
    id: 'aeon-binh-duong', category: 'Tin tức', date: '08/10/2026', views: 70,
    title: 'Mắt Việt AEON Bình Dương Soft Opening cùng ưu đãi 15%',
    image: `${HSTATIC_ARTICLE}anh_chatgpt_14_13_42_8_thg_10__2026_61ab2cf63f3c49b6a37de99a184da00c_large.png`,
    excerpt: 'Thêm một điểm hẹn kính mắt tại Bình Dương trong giai đoạn mở cửa thử nghiệm.',
    url: 'https://matviet.vn/blogs/news/mat-viet-aeon-binh-duong-soft-opening-cung-uu-dai-15'
  },
  {
    id: 'amo-sora', category: 'Tin tức', date: '27/07/2026', views: 40,
    title: 'Tròng kính AMO Sora - Kiểm soát cận thị bảo vệ thị lực của bé',
    image: `${HSTATIC_ARTICLE}trong-kinh-sora_ad8ad201cbcb4ee2859b04c0a14022e5_large.png`,
    excerpt: 'Giới thiệu dòng tròng hỗ trợ làm chậm tăng độ cận ở trẻ.',
    url: 'https://matviet.vn/blogs/news/trong-kinh-amo-sora'
  },
  {
    id: 'xu-huong-he', category: 'Tin tức', date: '22/05/2026', views: 35,
    title: '5 xu hướng kính mát hè 2026 các tín đồ thời trang không thể bỏ qua',
    image: `${HSTATIC_ARTICLE}uong-kinh-mat-he-2026-cac-tin-do-thoi-trang-khong-the-bo-qua-thumbnail_f2322dd43b1d4ec8880d5b4b84d45b3a_large.jpg`,
    excerpt: 'Những dáng kính mát được dự đoán nổi bật trong mùa hè.',
    url: 'https://matviet.vn/blogs/news/5-xu-huong-kinh-mat-he-2026'
  },
  {
    id: 'rayban-meta', category: 'Tin tức', date: '15/05/2026', views: 60,
    title: 'Kính Ray-Ban Meta: Tính năng, giá và lưu ý tại Việt Nam',
    image: `${HSTATIC_ARTICLE}kinh-rayban-meta-thumbnail_d713a1fdb09547f7bc10f9aa28b0f592_large.png`,
    excerpt: 'Dòng kính thông minh kết hợp thiết kế Ray-Ban và công nghệ của Meta.',
    url: 'https://matviet.vn/blogs/news/kinh-rayban-meta'
  },
  {
    id: 'anh-linh', category: 'Hành trình thiện nguyện', date: '29/10/2025', views: 20,
    title: '[28.10.2025] Trao kính tại Trường tình thương Ánh Linh',
    image: `${HSTATIC_ARTICLE}8a1_fe215734ce0246278c19bd40956728d3_grande.png`,
    excerpt: 'Chương trình “Gửi niềm tin - Trao ánh sáng”.',
    url: 'https://matviet.vn/blogs/thien-nguyen/trao-kinh-tai-truong-tinh-thuong-anh-linh'
  },
  {
    id: 'thi-giac-the-gioi', category: 'Hành trình thiện nguyện', date: '29/10/2025', views: 19,
    title: '[09.10.2025] Mắt Việt lan toả ánh sáng nhân ngày thị giác thế giới 2025',
    image: `${HSTATIC_ARTICLE}8uu_8fa15f8599da47fb8dfcd79d2e2d797d_grande.png`,
    excerpt: 'Hoạt động kiểm tra thị lực nhân Ngày Thị giác Thế giới.',
    url: 'https://matviet.vn/blogs/thien-nguyen/mat-viet-lan-toa-anh-sang-nhan-ngay-thi-giac-the-gioi'
  },
  {
    id: 'phuoc-son', category: 'Hành trình thiện nguyện', date: '11/07/2025', views: 18,
    title: 'Chuyến trao kính tại Thiền viện Phước Sơn Đồng Nai',
    image: `${HSTATIC_FILE}1424x856__frame_gui_niem_tin_-_trao_anh_sang.pdf_4ffcfc30fe54444e8b493f516aeae10f_grande.png`,
    excerpt: 'Đo mắt và trao tặng kính tại Đồng Nai.',
    url: 'https://matviet.vn/blogs/thien-nguyen/chuyen-trao-kinh-tai-thien-vien-phuoc-son-dong-nai'
  }
];

const BRAND_DIRECTORY = [
  'Alain Delon', 'AMO', 'Ancci', 'Armani Exchange', 'Balenciaga', 'Bolon', 'Bottega Veneta', 'Burberry', 'Bvlgari',
  'Cartier', 'Coach', 'Dolce & Gabbana', 'Emporio Armani', 'Essilor - BlueUV Capture', 'Essilor - Clear',
  'Essilor - Crizal', 'Essilor - Elements', 'Essilor - Essentials', 'Essilor - Eyezen', 'Essilor - Myopilux',
  'Essilor - Smart-Lens', 'Essilor - Stellest', 'Essilor - Suntints', 'Essilor - Transitions', 'Essilor - Varilux',
  'Flyer', 'Fossil', 'Foster Grant', 'Giorgio Ferri', 'Gucci', 'Guy Laroche', 'Hangten', 'Hera', 'Lindberg', 'Look',
  'Mắt Việt', 'Maui Jim', 'Michael Kors', 'Minima', 'Miu Miu', 'Molsion', 'Montblanc', 'Nikon', 'Nixcare', 'Oakley',
  'Prada', 'Puma', 'Qina', 'Ray-Ban', 'Reebok', 'Revital', 'Revlon', 'Rodenstock', 'Saint Laurent', 'Serova',
  'Swarovski', 'Tiffany & Co.', 'Tommy Hilfiger', 'Tommy Jeans', 'Valentino Rudy', 'Versace', 'Vogue',
  'Vuillet Vega', 'Zero - Seven'
];
