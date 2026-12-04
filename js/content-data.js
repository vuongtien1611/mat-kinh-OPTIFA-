/**
 * OPTIFA - CONTENT DATA (js/content-data.js)
 * Dữ liệu nội dung: bài viết, danh bạ thương hiệu sản phẩm.
 */

const UNSPLASH = id => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

// Cẩm nang tham khảo, đọc ngay trong trang
const BLOG_POSTS = [
  {
    id: 'chon-gong-theo-khuon-mat', category: 'Tư vấn chọn kính', date: '28/11/2026', views: 5,
    title: 'Bí Quyết Chọn Gọng Kính Phù Hợp Hoàn Hảo Cho Từng Dáng Khuôn Mặt',
    image: '../assets/banners/optifa/service-gong-kinh.jpg',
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
  }
];

const BRAND_DIRECTORY = [
  'Alain Delon', 'AMO', 'Ancci', 'Armani Exchange', 'Balenciaga', 'Bolon', 'Bottega Veneta', 'Burberry', 'Bvlgari',
  'Cartier', 'Coach', 'Dolce & Gabbana', 'Emporio Armani', 'Essilor - BlueUV Capture', 'Essilor - Clear',
  'Essilor - Crizal', 'Essilor - Elements', 'Essilor - Essentials', 'Essilor - Eyezen', 'Essilor - Myopilux',
  'Essilor - Smart-Lens', 'Essilor - Stellest', 'Essilor - Suntints', 'Essilor - Transitions', 'Essilor - Varilux',
  'Flyer', 'Fossil', 'Foster Grant', 'Giorgio Ferri', 'Gucci', 'Guy Laroche', 'Hangten', 'Hera', 'Lindberg', 'Look',
  'Maui Jim', 'Michael Kors', 'Minima', 'Miu Miu', 'Molsion', 'Montblanc', 'Nikon', 'Nixcare', 'Oakley',
  'Prada', 'Puma', 'Qina', 'Ray-Ban', 'Reebok', 'Revital', 'Revlon', 'Rodenstock', 'Saint Laurent', 'Serova',
  'Swarovski', 'Tiffany & Co.', 'Tommy Hilfiger', 'Tommy Jeans', 'Valentino Rudy', 'Versace', 'Vogue',
  'Vuillet Vega', 'Zero - Seven'
];
