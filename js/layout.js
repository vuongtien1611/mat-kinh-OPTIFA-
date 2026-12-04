/**
 * OPTIFA - SHARED LAYOUT (js/layout.js)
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

    // Dùng cho scrollTo / scrollIntoView: tắt cuộn mượt khi người dùng chọn giảm chuyển động
    get scrollBehavior() {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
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
    <a class="promo-strip" href="${MV.page('promotions')}" aria-label="${BUSINESS.brandFull} - Hotline ${BUSINESS.hotline} - ${BUSINESS.websiteLabel}"></a>
    <header class="site-header">
      <div class="header-top">
        <div class="container header-top__inner">
          <a class="header-logo" href="${MV.page('home')}" aria-label="${BUSINESS.brandFull} - Trang chủ">
            <span class="header-logo__mark">
              <img src="${root}assets/banners/optifa/optifa-logo-small.png" alt="${BUSINESS.brandFull}" width="360" height="307">
            </span>
            <span class="header-logo__text">OPTIFA Eyecare</span>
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
            <i class="fa-solid fa-bars" aria-hidden="true"></i><span class="hamburger-label--tablet">Menu</span><span class="hamburger-label--mobile">Danh mục sản phẩm</span>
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
    </header>
    <div class="header-sticky-spacer" id="headerStickySpacer" aria-hidden="true"></div>`;

  script.insertAdjacentHTML('beforebegin', headerHTML);

  /* ---------------------------------------------------------------- Footer & overlays */
  const footerLinks = (title, iconClass, colClass, links) => `
    <div class="footer-col footer-col--collapsible ${colClass}">
      <button type="button" class="footer-col-title" aria-expanded="false">
        <span class="footer-col-title__main"><i class="${iconClass} footer-title-icon" aria-hidden="true"></i><span>${title}</span></span>
        <i class="fa-solid fa-chevron-down footer-col-chevron" aria-hidden="true"></i>
      </button>
      <ul class="footer-links">
        ${links.map(([label, href, itemIcon]) => `
          <li>
            <a href="${href}">
              <span class="footer-link-main"><i class="${itemIcon}" aria-hidden="true"></i><span>${label}</span></span>
              <i class="fa-solid fa-chevron-right footer-link-arrow" aria-hidden="true"></i>
            </a>
          </li>`).join('')}
      </ul>
    </div>`;

  const footerHTML = () => `
    <section class="section-newsletter" aria-labelledby="newsletterHeading">
      <div class="container">
        <div class="newsletter-box">
          <span class="newsletter-icon" aria-hidden="true"><i class="fa-solid fa-envelope"></i></span>
          <div class="newsletter-copy">
            <h2 class="newsletter-title" id="newsletterHeading">Đăng ký nhận bản tin <span>${BUSINESS.brand}</span></h2>
            <p class="newsletter-subtitle">Biểu mẫu đang ở chế độ mô phỏng: email bạn nhập chưa được gửi đi hay lưu lại.</p>
          </div>
          <form class="newsletter-form" id="newsletterForm">
            <input type="email" class="newsletter-input" placeholder="Nhập email của bạn" aria-label="Email nhận bản tin" required>
            <button type="submit" class="btn btn--yellow">Đăng ký</button>
          </form>
        </div>
      </div>
    </section>

    <footer class="site-footer">
      <svg class="site-footer__decor site-footer__decor--top" viewBox="0 0 1440 150" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="optifaGoldCurveL" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#E1AB31" stop-opacity="0.78"/>
            <stop offset="55%" stop-color="#E1AB31" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#E1AB31" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="optifaGoldCurveR" x1="100%" y1="0%" x2="0%" y2="0%">
            <stop offset="0%" stop-color="#E1AB31" stop-opacity="0.78"/>
            <stop offset="55%" stop-color="#E1AB31" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#E1AB31" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <path d="M 0 0 L 210 0 Q 95 28 0 112 Z" fill="url(#optifaGoldCurveL)"/>
        <path d="M 0 118 Q 108 34 235 0" fill="none" stroke="url(#optifaGoldCurveL)" stroke-width="1.6"/>
        <path d="M 1440 0 L 1230 0 Q 1345 28 1440 112 Z" fill="url(#optifaGoldCurveR)"/>
        <path d="M 1440 118 Q 1332 34 1205 0" fill="none" stroke="url(#optifaGoldCurveR)" stroke-width="1.6"/>
      </svg>

      <svg class="site-footer__decor site-footer__decor--bottom" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="optifaGoldGlowB" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#E1AB31" stop-opacity="0.6"/>
            <stop offset="32%" stop-color="#E1AB31" stop-opacity="0"/>
            <stop offset="68%" stop-color="#E1AB31" stop-opacity="0"/>
            <stop offset="100%" stop-color="#E1AB31" stop-opacity="0.6"/>
          </linearGradient>
        </defs>
        <path d="M 0 38 Q 170 74 360 60 T 680 96" fill="none" stroke="url(#optifaGoldGlowB)" stroke-width="1.3"/>
        <path d="M 1440 38 Q 1270 74 1080 60 T 760 96" fill="none" stroke="url(#optifaGoldGlowB)" stroke-width="1.3"/>
        <g class="site-footer__glasses" opacity="0.14" stroke="#8CA6D4" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M 358 24 H 414 C 412 54 400 68 383 68 C 366 68 360 52 358 24 Z"/>
          <path d="M 434 24 H 490 C 488 52 482 68 465 68 C 448 68 436 54 434 24 Z"/>
          <path d="M 414 30 Q 424 24 434 30"/>
          <path d="M 358 26 L 344 18"/>
          <path d="M 490 26 L 504 18"/>
        </g>
      </svg>

      <div class="container footer-grid">
        <div class="footer-col footer-company">
          <div class="footer-brand">
            <img class="footer-logo" src="${root}assets/banners/optifa/optifa-logo-small.png" alt="${BUSINESS.brandFull}" width="360" height="307">
            <div class="footer-brand__text">
              <span class="footer-brand__title">${BUSINESS.brand}</span>
              <span class="footer-brand__sub">Family Eye Care</span>
            </div>
          </div>
          <p class="footer-company__desc">Hệ thống mắt kính chính hãng, đo mắt chuẩn quốc tế, chăm sóc thị lực toàn diện cho cả gia đình.</p>
          <a class="footer-website-btn" href="${BUSINESS.website}" target="_blank" rel="noopener">
            <i class="fa-solid fa-globe" aria-hidden="true"></i>
            <span>Website: ${BUSINESS.websiteLabel}</span>
          </a>
          <div class="footer-socials" aria-label="Mạng xã hội ${BUSINESS.brand}">
            <button type="button" class="footer-social" data-social-pending="Facebook" aria-label="Facebook ${BUSINESS.brand}" title="Facebook ${BUSINESS.brand}">
              <i class="fa-brands fa-facebook-f" aria-hidden="true"></i>
            </button>
            <button type="button" class="footer-social" data-social-pending="YouTube" aria-label="YouTube ${BUSINESS.brand}" title="YouTube ${BUSINESS.brand}">
              <i class="fa-brands fa-youtube" aria-hidden="true"></i>
            </button>
            <button type="button" class="footer-social" data-social-pending="TikTok" aria-label="TikTok ${BUSINESS.brand}" title="TikTok ${BUSINESS.brand}">
              <i class="fa-brands fa-tiktok" aria-hidden="true"></i>
            </button>
            <a class="footer-social" href="${BUSINESS.zaloHref}" target="_blank" rel="noopener" aria-label="Zalo ${BUSINESS.brand}" title="Zalo ${BUSINESS.brand}">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2" y="3" width="20" height="16" rx="5" stroke="currentColor" stroke-width="1.8"/>
                <path d="M7 19L5.5 22L10.2 19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                <text x="12" y="13.5" text-anchor="middle" fill="currentColor" font-size="6.4" font-weight="700" font-family="Montserrat, Arial, sans-serif">Zalo</text>
              </svg>
            </a>
          </div>
        </div>

        <div class="footer-col footer-support">
          <p class="footer-col-title">
            <span class="footer-col-title__main"><i class="fa-solid fa-phone footer-title-icon" aria-hidden="true"></i><span>Hotline tư vấn</span></span>
          </p>
          <a class="footer-hotline" href="${BUSINESS.hotlineHref}">
            <i class="fa-solid fa-phone" aria-hidden="true"></i>
            <span>${BUSINESS.hotline}</span>
            <i class="fa-solid fa-arrow-right footer-hotline__arrow" aria-hidden="true"></i>
          </a>
          <div class="footer-hours">
            <p class="footer-hours__head"><i class="fa-regular fa-clock" aria-hidden="true"></i><span>Giờ tư vấn</span></p>
            <p class="footer-hours__time">${BUSINESS.hours}</p>
          </div>
        </div>

        <div class="footer-col footer-stores">
          <p class="footer-col-title">
            <span class="footer-col-title__main"><i class="fa-solid fa-store footer-title-icon" aria-hidden="true"></i><span>Hệ thống cửa hàng</span></span>
          </p>
          ${BUSINESS.branches.map(branch => `
            <div class="footer-branch">
              <p class="footer-branch__name"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><span>${branch.name}</span></p>
              <p class="footer-branch__addr">${branch.address}</p>
            </div>`).join('')}
          <a class="footer-store-btn" href="${MV.page('stores')}">
            <i class="fa-regular fa-map" aria-hidden="true"></i>
            <span>Tìm cửa hàng</span>
          </a>
        </div>

        ${footerLinks('Chính sách', 'fa-solid fa-shield-halved', 'footer-policies', [
          ['Chính sách đổi trả', MV.page('policies', '#doitra'), 'fa-solid fa-rotate-left'],
          ['Chính sách bảo hành', MV.page('policies', '#baohanh'), 'fa-solid fa-award'],
          ['Chính sách giao hàng', MV.page('policies', '#vanchuyen'), 'fa-solid fa-truck-fast'],
          ['Phương thức thanh toán', MV.page('policies', '#thanhtoan'), 'fa-regular fa-credit-card'],
          ['Chính sách bảo mật', MV.page('policies', '#baomat'), 'fa-solid fa-lock'],
          ['Tích điểm &amp; thẻ thành viên', MV.page('policies', '#tichdiem'), 'fa-regular fa-id-card']
        ])}
        ${footerLinks('Hỗ trợ khách hàng', 'fa-solid fa-headset', 'footer-care', [
          [`Giới thiệu về ${BUSINESS.brand}`, MV.page('about'), 'fa-regular fa-building'],
          ['Liên hệ', MV.page('contact'), 'fa-regular fa-envelope'],
          ['Đặt lịch đo mắt', MV.page('contact', '?topic=dathen'), 'fa-regular fa-calendar-check'],
          ['Thương hiệu kính mắt', MV.page('brands'), 'fa-solid fa-glasses'],
          ['Tin tức &amp; cẩm nang', MV.page('blog'), 'fa-regular fa-newspaper'],
          ['Chương trình khuyến mãi', MV.page('promotions'), 'fa-solid fa-tags']
        ])}
      </div>

      <div class="container">
        <div class="footer-divider" aria-hidden="true"></div>
      </div>

      <div class="footer-bottom">
        <div class="container footer-bottom__inner">
          <p class="footer-copyright">© 2026 ${BUSINESS.brandFull}. All rights reserved.</p>
          <p class="footer-disclaimer"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i><span>Đặt hàng và thanh toán trên website chỉ là mô phỏng, không có đơn hàng hay giao dịch thật.</span></p>
        </div>
      </div>
    </footer>`;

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
      <a class="floating-btn floating-btn--contact btn-zalo" href="${BUSINESS.zaloHref}" target="_blank" rel="noopener" aria-label="Chat với ${BUSINESS.brand}">
        <span class="floating-pulse" aria-hidden="true"></span>
        <span class="floating-icon-wrap" aria-hidden="true">
          <img class="floating-icon-img" src="${MV.asset('assets/icons/zalo-optifa.png')}" alt="">
        </span>
        <span class="floating-tooltip" role="tooltip">Chat với ${BUSINESS.brand}</span>
      </a>
      <a class="floating-btn floating-btn--contact btn-hotline" href="${BUSINESS.hotlineHref}" aria-label="Gọi ngay: ${BUSINESS.hotline}">
        <span class="floating-pulse" aria-hidden="true"></span>
        <span class="floating-icon-wrap" aria-hidden="true">
          <img class="floating-icon-img" src="${MV.asset('assets/icons/phone-optifa.png')}" alt="">
        </span>
        <span class="floating-tooltip" role="tooltip">Gọi ngay: ${BUSINESS.hotline}</span>
      </a>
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
          ${mobileGroup(`Về ${BUSINESS.brand}`, MV.page('about'))}
          ${mobileGroup('Liên hệ', MV.page('contact'))}
          ${mobileGroup('Chính sách', MV.page('policies'))}
        </ul>
      </div>
      <div class="mobile-drawer-footer">
        <p>Bạn cần hỗ trợ?</p>
        <a href="${BUSINESS.hotlineHref}"><i class="fa-solid fa-phone-volume" aria-hidden="true"></i> ${BUSINESS.hotline}</a>
        <a href="${BUSINESS.website}" target="_blank" rel="noopener"><i class="fa-solid fa-globe" aria-hidden="true"></i> ${BUSINESS.websiteLabel}</a>
      </div>
    </aside>

    <nav class="mobile-bottom-bar" aria-label="Điều hướng nhanh">
      ${bottomItem('home', MV.page('home'), 'fa-house', 'Trang chủ')}
      ${bottomItem('products', MV.page('products'), 'fa-glasses', 'Sản phẩm')}
      ${bottomItem('stores', MV.page('stores'), 'fa-store', 'Cửa hàng')}
      ${bottomItem('cart', MV.page('cart'), 'fa-bag-shopping', 'Giỏ hàng', ' data-action="open-cart"')}
      ${bottomItem('about', MV.page('about'), 'fa-circle-info', BUSINESS.brand)}
    </nav>`;

  // Đăng ký trước các file khác nên footer/overlay có sẵn khi Cart, ProductManager khởi tạo
  document.addEventListener('DOMContentLoaded', () => {
    document.body.insertAdjacentHTML('beforeend', footerHTML() + overlaysHTML());
  });
})();
