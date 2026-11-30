/**
 * MẮT VIỆT - SHARED LAYOUT (js/layout.js)
 * Nạp ngay đầu <body>: dựng header, footer, ngăn kéo, modal dùng chung cho mọi trang
 * và cung cấp các tiện ích đường dẫn / định dạng cho những file còn lại.
 */

(() => {
  const script = document.currentScript;
  // "js/layout.js" ở trang chủ, "../js/layout.js" ở các trang trong /pages
  const root = script.getAttribute('src').replace(/js\/layout\.js.*$/, '');

  const MV = {
    root,

    page(name, query = '') {
      const file = name === 'home' ? 'index.html' : `pages/${name}.html`;
      return `${root}${file}${query}`;
    },

    asset(path) {
      if (!path) return `${root}assets/images/placeholder.svg`;
      if (/^(https?:|data:|blob:)/.test(path)) return path;
      return root + path.replace(/^(\.\.\/)+/, '');
    },

    products(params = {}) {
      const query = new URLSearchParams(params).toString();
      return MV.page('products', query ? `?${query}` : '');
    },

    money(value) {
      return `${Number(value || 0).toLocaleString('en-US')}₫`;
    },

    esc(value) {
      return String(value ?? '').replace(/[&<>"']/g, c => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
      ));
    },

    // Bỏ dấu tiếng Việt để tìm kiếm không phân biệt dấu
    fold(value) {
      return String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
    },

    lockScroll(locked) {
      const open = locked || document.querySelector('.cart-drawer.active, .mobile-drawer.active, .modal-overlay.active, .filter-sidebar.mobile-open');
      document.documentElement.classList.toggle('is-locked', Boolean(open));
    }
  };
  window.MV = MV;

  // Ảnh lỗi tải: thay bằng ảnh giữ chỗ (bắt ở pha capture cho mọi <img>)
  // data-fallback-src (nếu có) được thử trước ảnh giữ chỗ
  document.addEventListener('error', event => {
    const img = event.target;
    if (img.tagName !== 'IMG' || img.dataset.fallback === 'done') return;
    if (img.dataset.fallbackSrc) {
      img.src = img.dataset.fallbackSrc;
      delete img.dataset.fallbackSrc;
      return;
    }
    img.dataset.fallback = 'done';
    img.src = `${root}assets/images/placeholder.svg`;
  }, true);

  const PHONE = '19006081';
  const page = document.body.dataset.page || '';
  const params = new URLSearchParams(window.location.search);
  const category = page === 'products' ? params.get('cat') : '';

  /* ---------------------------------------------------------------- Menu data */
  const GENDERS = ['Nam', 'Nữ', 'Unisex', 'Trẻ em'];
  const SHAPES = ['Vuông', 'Chữ nhật', 'Tròn', 'Browline', 'Oval', 'Đa giác', 'Mắt mèo', 'Phi công'];
  const FRAMES = ['Nguyên khung', 'Xẻ cước', 'Bắt ốc'];
  const MENU_BRANDS = ['Bolon', 'Molsion', 'Ray-Ban', 'Serova', 'Prada', 'Oakley', 'Armani Exchange'];
  const ALL_BRANDS = [
    'Bolon', 'Molsion', 'Serova', 'Montblanc', 'Ray-Ban', 'Qina', 'Armani Exchange', 'Cartier', 'Gucci',
    'Balenciaga', 'Saint Laurent', 'Miu Miu', 'Versace', 'Dolce & Gabbana', 'Oakley', 'Burberry', 'Prada',
    'Tommy Hilfiger', 'Coach', 'Puma', 'Bvlgari', 'Tiffany & Co.', 'Maui Jim', 'Emporio Armani', 'AMO',
    'Ancci', 'Swarovski', 'Tommy Jeans', 'Vuillet Vega'
  ];

  const megaColumn = (title, items) => `
    <div class="mega-column">
      <p class="mega-column-title">${title}</p>
      <ul class="mega-list">
        ${items.map(([label, href]) => `<li><a href="${href}">${label}</a></li>`).join('')}
      </ul>
    </div>`;

  const categoryMega = (cat) => {
    const shapes = cat === 'kinh-mat' ? [...SHAPES, 'Thể thao'] : SHAPES;
    return `
      <div class="mega-menu">
        <div class="container mega-grid">
          ${megaColumn('Giới tính', GENDERS.map(g => [g, MV.products({ cat, gender: g })]))}
          ${megaColumn('Kiểu dáng', shapes.map(s => [s, MV.products({ cat, shape: s })]))}
          ${megaColumn('Loại gọng', FRAMES.map(f => [f, MV.products({ cat, frame: f })]))}
          ${megaColumn('Thương hiệu', [
            ...MENU_BRANDS.map(b => [b, MV.products({ cat, brand: b })]),
            ['Xem thêm', MV.page('brands')]
          ])}
        </div>
      </div>`;
  };

  const brandMega = () => `
    <div class="mega-menu">
      <div class="container">
        <ul class="mega-brands">
          ${ALL_BRANDS.map(b => `<li><a href="${MV.products({ brand: b })}">${MV.esc(b)}</a></li>`).join('')}
          <li><a class="mega-brands__all" href="${MV.page('brands')}">Xem tất cả</a></li>
        </ul>
      </div>
    </div>`;

  const NAV = [
    { label: 'Gọng kính', href: MV.products({ cat: 'gong-kinh' }), active: category === 'gong-kinh', mega: categoryMega('gong-kinh') },
    { label: 'Kính mát', href: MV.products({ cat: 'kinh-mat' }), active: category === 'kinh-mat', mega: categoryMega('kinh-mat') },
    { label: 'Tròng kính', href: MV.products({ cat: 'trong-kinh' }), active: category === 'trong-kinh' },
    { label: 'Thương hiệu', href: MV.page('brands'), active: page === 'brands', mega: brandMega() },
    { label: 'Blogs', href: MV.page('blog'), active: page === 'blog' },
    { label: 'Khuyến Mãi', href: MV.page('promotions'), active: page === 'promotions' },
    { label: 'SALE UP TO 50% <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>', href: MV.products({ sale: '1' }), active: params.get('sale') === '1', highlight: true }
  ];

  /* ---------------------------------------------------------------- Header */
  const headerHTML = `
    <a class="skip-link" href="#main">Bỏ qua đến nội dung chính</a>
    <a class="promo-strip" href="${MV.page('promotions')}" aria-label="Black Friday: ưu đãi giảm đến 50%"></a>
    <header class="site-header">
      <div class="header-top">
        <div class="container header-top__inner">
          <a class="header-logo" href="${MV.page('home')}">
            <img src="${root}assets/images/logo.png" alt="Mắt Việt Eye Care" width="168" height="33">
          </a>
          <div class="header-search">
            <form class="search-form" id="headerSearchForm" role="search" action="${MV.page('products')}">
              <input type="search" name="q" id="headerSearchInput" class="search-input" placeholder="Tìm gọng kính, kính mát, tròng kính..." autocomplete="off" aria-label="Tìm kiếm sản phẩm">
              <button type="submit" class="search-btn" aria-label="Tìm kiếm"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></button>
            </form>
            <div class="search-suggestions-dropdown" id="searchSuggestionsDropdown"></div>
          </div>
          <div class="header-actions">
            <a class="header-icon" href="${MV.products({ wishlist: '1' })}" aria-label="Sản phẩm yêu thích" title="Yêu thích">
              <i class="fa-regular fa-heart" aria-hidden="true"></i>
              <span class="badge-count wishlist-badge-count" hidden>0</span>
            </a>
            <a class="header-icon" href="${MV.page('cart')}" data-action="open-cart" aria-label="Giỏ hàng" title="Giỏ hàng">
              <i class="fa-solid fa-bag-shopping" aria-hidden="true"></i>
              <span class="badge-count cart-badge-count" hidden>0</span>
            </a>
            <button type="button" class="header-auth header-auth--login" data-action="account" data-mode="Đăng nhập">Đăng nhập</button>
            <button type="button" class="header-auth header-auth--register" data-action="account" data-mode="Đăng ký">Đăng ký</button>
          </div>
        </div>
      </div>
      <nav class="site-nav" aria-label="Menu chính">
        <div class="container site-nav__inner">
          <button type="button" class="hamburger-btn" id="openMobileMenu" aria-controls="mobileDrawer" aria-expanded="false">
            <i class="fa-solid fa-bars" aria-hidden="true"></i><span>Menu</span>
          </button>
          <ul class="nav-menu">
            ${NAV.map(item => `
              <li class="nav-item${item.mega ? ' has-mega' : ''}${item.active ? ' is-active' : ''}">
                <a class="nav-link${item.highlight ? ' highlight' : ''}" href="${item.href}"${item.active ? ' aria-current="page"' : ''}>
                  ${item.label}${item.mega ? ' <i class="fa-solid fa-chevron-down nav-caret" aria-hidden="true"></i>' : ''}
                </a>
                ${item.mega || ''}
              </li>`).join('')}
          </ul>
          <a class="nav-store" href="${MV.page('stores')}"><i class="fa-solid fa-store" aria-hidden="true"></i> Tìm cửa hàng</a>
        </div>
      </nav>
    </header>`;

  script.insertAdjacentHTML('beforebegin', headerHTML);

  /* ---------------------------------------------------------------- Footer & overlays */
  const footerLinks = (title, links) => `
    <div class="footer-col footer-col--collapsible">
      <button type="button" class="footer-col-title" aria-expanded="false">${title}<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>
      <ul class="footer-links">
        ${links.map(([label, href]) => `<li><a href="${href}">${label}</a></li>`).join('')}
      </ul>
    </div>`;

  const footerHTML = () => `
    <section class="section-newsletter" aria-labelledby="newsletterHeading">
      <div class="container">
        <div class="newsletter-box">
          <span class="newsletter-icon" aria-hidden="true"><i class="fa-solid fa-envelope"></i></span>
          <div class="newsletter-copy">
            <h2 class="newsletter-title" id="newsletterHeading">Đăng ký nhận bản tin <span>Mắt Việt</span></h2>
            <p class="newsletter-subtitle">Nhận ngay các thông tin để không bỏ lỡ khuyến mãi và các chương trình ưu đãi đặc biệt dành riêng cho bạn.</p>
          </div>
          <form class="newsletter-form" id="newsletterForm">
            <input type="email" class="newsletter-input" placeholder="Nhập email của bạn" aria-label="Email nhận bản tin" required>
            <button type="submit" class="btn btn--yellow">Đăng ký</button>
          </form>
        </div>
      </div>
    </section>

    <footer class="site-footer">
      <div class="container footer-grid">
        <div class="footer-col footer-company">
          <img class="footer-logo" src="${root}assets/brands/logo_footer-01_b5cfb9c3472547eeafc85fada2b7963f.png" alt="Mắt Việt" width="80" height="43">
          <p class="footer-company__name">CÔNG TY TNHH MẮT VIỆT GROUP</p>
          <p>Địa chỉ: SH1-08 Khu Đô Thị Sala, 153 Đường Nguyễn Cơ Thạch, Phường An Khánh, TP. Hồ Chí Minh, Việt Nam.</p>
          <p>MST: 0314756693</p>
          <p>Ngày cấp: 29/11/2017</p>
          <p>Nơi cấp: Sở Kế hoạch và Đầu tư TP.HCM</p>
          <img class="footer-bct" src="${root}assets/brands/logo-bct_60fd99791e9948649b8a8a8f6bc64827.png" alt="Đã thông báo Bộ Công Thương" width="120" height="46">
        </div>

        <div class="footer-col footer-support">
          <p class="footer-col-title">Tổng đài hỗ trợ CSKH</p>
          <p>Các ngày trong tuần từ 8:00 - 20:00</p>
          <a class="btn btn--yellow footer-hotline" href="tel:${PHONE}"><i class="fa-solid fa-phone" aria-hidden="true"></i> Hotline ${PHONE}</a>
          <p class="footer-col-title footer-col-title--small">Kết nối với Mắt Việt</p>
          <div class="footer-socials">
            <a class="social-btn" href="https://www.facebook.com/Matviet.vn/" target="_blank" rel="noopener" aria-label="Facebook"><i class="fa-brands fa-facebook-f"></i></a>
            <a class="social-btn" href="https://instagram.com/matviet.vn" target="_blank" rel="noopener" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a>
            <a class="social-btn" href="https://www.tiktok.com/@matvietofficial" target="_blank" rel="noopener" aria-label="TikTok"><i class="fa-brands fa-tiktok"></i></a>
            <a class="social-btn" href="https://www.youtube.com/@matvietvn" target="_blank" rel="noopener" aria-label="YouTube"><i class="fa-brands fa-youtube"></i></a>
          </div>
        </div>

        <div class="footer-col footer-stores">
          <p class="footer-col-title">Hệ thống cửa hàng</p>
          <a class="footer-highlight" href="${MV.page('stores')}">Tìm cửa hàng</a>
        </div>

        ${footerLinks('Các thông tin khác', [
          ['Chính sách đổi trả', MV.page('policies', '#doitra')],
          ['Chính sách bảo hành', MV.page('policies', '#baohanh')],
          ['Chính sách giao hàng', MV.page('policies', '#vanchuyen')],
          ['Phương thức thanh toán', MV.page('policies', '#thanhtoan')],
          ['Chính sách bảo mật', MV.page('policies', '#baomat')],
          ['Tích điểm thẻ thành viên', MV.page('policies', '#tichdiem')]
        ])}
        ${footerLinks('Hỗ trợ khách hàng', [
          ['Giới thiệu về Mắt Việt', MV.page('about')],
          ['Liên hệ', MV.page('contact')],
          ['Đặt lịch đo mắt', MV.page('contact', '?topic=dathen')],
          ['Thương hiệu phân phối', MV.page('brands')],
          ['Tin tức &amp; cẩm nang', MV.page('blog')],
          ['Chương trình khuyến mãi', MV.page('promotions')]
        ])}
      </div>
    </footer>
    <div class="footer-bottom">
      <div class="container">
        <p>Copyright © 2023 Mắt Việt. All Rights Reserved.</p>
        <p class="footer-disclaimer">Giao diện frontend được tái dựng phục vụ học tập, không phải website chính thức; không xử lý đơn hàng hay thanh toán thật.</p>
      </div>
    </div>`;

  const mobileGroup = (label, href, items) => `
    <li class="mobile-nav-item">
      <div class="mobile-nav-link-row">
        <a href="${href}">${label}</a>
        ${items ? `<button type="button" class="mobile-nav-toggle" aria-expanded="false" aria-label="Mở menu con ${label}"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>` : ''}
      </div>
      ${items ? `<ul class="mobile-sub-menu">${items.map(([l, h]) => `<li><a href="${h}">${MV.esc(l)}</a></li>`).join('')}</ul>` : ''}
    </li>`;

  const categoryItems = (cat, all) => [
    [all, MV.products({ cat })],
    ...GENDERS.map(g => [g, MV.products({ cat, gender: g })]),
    ...FRAMES.map(f => [f, MV.products({ cat, frame: f })])
  ];

  const bottomItem = (name, href, icon, label, extra = '') => `
    <a href="${href}" class="bottom-nav-item${page === name ? ' active' : ''}"${extra}>
      <i class="fa-solid ${icon}" aria-hidden="true"></i><span>${label}</span>
      ${name === 'cart' ? '<span class="bottom-nav-badge cart-badge-count" hidden>0</span>' : ''}
    </a>`;

  const overlaysHTML = () => `
    <div class="floating-widgets">
      <a class="floating-btn btn-hotline" href="tel:${PHONE}" aria-label="Gọi hotline ${PHONE}" title="Gọi hotline"><i class="fa-solid fa-phone"></i></a>
      <a class="floating-btn btn-zalo" href="https://zalo.me/454595931874476823" target="_blank" rel="noopener" aria-label="Chat Zalo" title="Chat Zalo"><i class="fa-solid fa-comment-dots"></i></a>
      <button type="button" class="floating-btn btn-backtotop" id="backToTopBtn" aria-label="Lên đầu trang"><i class="fa-solid fa-chevron-up"></i></button>
    </div>

    <div class="cart-overlay" id="cartOverlay"></div>
    <aside class="cart-drawer" id="cartDrawer" aria-label="Giỏ hàng" aria-hidden="true" inert>
      <div class="cart-drawer-header">
        <p class="cart-drawer-title"><i class="fa-solid fa-bag-shopping" aria-hidden="true"></i> Giỏ hàng của bạn</p>
        <button type="button" class="btn-close-drawer" id="closeCartDrawer" aria-label="Đóng giỏ hàng"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="cart-drawer-body" id="cartDrawerBody"></div>
      <div class="cart-drawer-footer">
        <p class="cart-shipping-notice" id="cartShippingNotice" hidden></p>
        <div class="cart-summary-row"><span>Tạm tính:</span><strong class="cart-total-price" id="cartDrawerTotal">0₫</strong></div>
        <a href="${MV.page('cart', '#checkout')}" class="cart-btn-checkout">Tiến hành đặt hàng</a>
        <a href="${MV.page('cart')}" class="cart-btn-viewcart">Xem chi tiết giỏ hàng</a>
      </div>
    </aside>

    <div class="modal-overlay" id="quickViewModal" aria-hidden="true">
      <div class="modal-container modal-container--wide" role="dialog" aria-modal="true" aria-label="Xem nhanh sản phẩm">
        <button type="button" class="btn-close-modal" id="closeQuickView" data-close-modal aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button>
        <div id="quickViewContent"></div>
      </div>
    </div>

    <div class="modal-overlay" id="tryOnModal" aria-hidden="true">
      <div class="modal-container modal-container--medium" role="dialog" aria-modal="true" aria-label="Thử kính trực tuyến">
        <button type="button" class="btn-close-modal" data-close-modal aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button>
        <div id="tryOnContent"></div>
      </div>
    </div>

    <div class="modal-overlay" id="infoModal" aria-hidden="true">
      <div class="modal-container modal-container--small" role="dialog" aria-modal="true" aria-labelledby="infoModalTitle">
        <button type="button" class="btn-close-modal" data-close-modal aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button>
        <div class="info-modal">
          <h2 class="info-modal__title" id="infoModalTitle"></h2>
          <div class="info-modal__body" id="infoModalBody"></div>
        </div>
      </div>
    </div>

    <div class="mobile-drawer-overlay" id="mobileDrawerOverlay"></div>
    <aside class="mobile-drawer" id="mobileDrawer" aria-label="Danh mục" aria-hidden="true" inert>
      <div class="mobile-drawer-header">
        <p class="mobile-drawer-title">Danh mục</p>
        <button type="button" class="btn-close-drawer-mobile" id="closeMobileMenu" aria-label="Đóng menu"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="mobile-drawer-body">
        <ul class="mobile-nav-list">
          ${mobileGroup('Trang chủ', MV.page('home'))}
          ${mobileGroup('Gọng kính', MV.products({ cat: 'gong-kinh' }), categoryItems('gong-kinh', 'Tất cả gọng kính'))}
          ${mobileGroup('Kính mát', MV.products({ cat: 'kinh-mat' }), categoryItems('kinh-mat', 'Tất cả kính mát'))}
          ${mobileGroup('Tròng kính', MV.products({ cat: 'trong-kinh' }))}
          ${mobileGroup('Thương hiệu', MV.page('brands'), ALL_BRANDS.map(b => [b, MV.products({ brand: b })]))}
          ${mobileGroup('Blogs', MV.page('blog'))}
          ${mobileGroup('Khuyến Mãi', MV.page('promotions'))}
          ${mobileGroup('Sale up to 50%', MV.products({ sale: '1' }))}
          ${mobileGroup('Hệ thống cửa hàng', MV.page('stores'))}
          ${mobileGroup('Về Mắt Việt', MV.page('about'))}
          ${mobileGroup('Liên hệ', MV.page('contact'))}
          ${mobileGroup('Chính sách', MV.page('policies'))}
        </ul>
      </div>
      <div class="mobile-drawer-footer">
        <p>Bạn cần hỗ trợ?</p>
        <a href="tel:${PHONE}"><i class="fa-solid fa-phone-volume" aria-hidden="true"></i> ${PHONE}</a>
        <a href="mailto:cskh@matviet.vn"><i class="fa-regular fa-envelope" aria-hidden="true"></i> cskh@matviet.vn</a>
      </div>
    </aside>

    <nav class="mobile-bottom-bar" aria-label="Điều hướng nhanh">
      ${bottomItem('home', MV.page('home'), 'fa-house', 'Trang chủ')}
      ${bottomItem('products', MV.page('products'), 'fa-glasses', 'Sản phẩm')}
      ${bottomItem('stores', MV.page('stores'), 'fa-store', 'Cửa hàng')}
      ${bottomItem('cart', MV.page('cart'), 'fa-bag-shopping', 'Giỏ hàng', ' data-action="open-cart"')}
      ${bottomItem('about', MV.page('about'), 'fa-circle-info', 'Mắt Việt')}
    </nav>`;

  // Đăng ký trước các file khác nên footer/overlay có sẵn khi Cart, ProductManager khởi tạo
  document.addEventListener('DOMContentLoaded', () => {
    document.body.insertAdjacentHTML('beforeend', footerHTML() + overlaysHTML());
  });
})();
