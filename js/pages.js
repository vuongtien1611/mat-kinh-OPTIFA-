/**
 * OPTIFA - PAGE CONTROLLERS (js/pages.js)
 * Logic riêng của từng trang con, chọn theo <body data-page="...">.
 */

const Pages = {
  init() {
    const handlers = {
      'product-detail': () => this.detail(),
      cart: () => this.cart(),
      brands: () => this.brands(),
      promotions: () => this.promotions(),
      blog: () => this.blog(),
      stores: () => this.stores(),
      contact: () => this.contact(),
      about: () => this.tabs(),
      policies: () => this.policies()
    };
    handlers[document.body.dataset.page]?.();
  },

  // Nhóm tab dùng chung: [data-tabs] > [data-tab="x"] + [data-panel="x"]
  tabs() {
    document.querySelectorAll('[data-tabs]').forEach(group => {
      const buttons = [...group.querySelectorAll('[data-tab]')];
      const panels = [...group.querySelectorAll('[data-panel]')];
      const show = name => {
        buttons.forEach(b => {
          const active = b.dataset.tab === name;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        panels.forEach(p => { p.hidden = p.dataset.panel !== name; });
      };
      group.addEventListener('click', event => {
        const button = event.target.closest('[data-tab]');
        if (button) show(button.dataset.tab);
      });
      if (buttons.length) show(buttons[0].dataset.tab);
    });
  },

  /* ---------------------------------------------------------------- Chi tiết sản phẩm */
  detail() {
    this.tabs();
    const params = new URLSearchParams(window.location.search);
    const id = params.has('id') ? Number(params.get('id')) : PRODUCTS_DATA[0].id;
    const product = ProductManager.find(id);
    const view = document.getElementById('detailView');
    const missing = document.getElementById('detailMissing');
    if (!product) {
      view.hidden = true;
      missing.hidden = false;
      document.getElementById('detailBreadcrumbTitle').textContent = 'Không tìm thấy sản phẩm';
      return;
    }
    ProductManager.recordViewed(product.id);

    const $ = elementId => document.getElementById(elementId);
    const text = (elementId, value) => { $(elementId).textContent = value; };
    document.title = `${product.title} - ${BUSINESS.brand}`;
    document.querySelector('meta[name="description"]')?.setAttribute('content',
      product.description || `${product.title} tại ${BUSINESS.brandFull}.`);

    const categoryParam = product.category === 'Kính mát' ? 'kinh-mat' : 'gong-kinh';
    $('detailBreadcrumbCategory').textContent = product.category;
    $('detailBreadcrumbCategory').href = MV.products({ cat: categoryParam });
    text('detailBreadcrumbTitle', product.title);

    text('detailBrand', product.brand);
    $('detailBrand').href = MV.products({ brand: product.brand });
    text('detailTitle', product.title);
    text('detailSku', product.sku);
    [['detailUv', product.uv], ['detailPolarized', product.polarized]].forEach(([elementId, value]) => {
      $(elementId).parentElement.hidden = !value;
      text(elementId, value);
    });
    text('detailPriceCurrent', product.price_formatted);
    $('detailPriceCurrent').classList.toggle('is-sale', Boolean(product.old_price));
    text('detailPriceOld', product.old_price_formatted);
    $('detailDiscountTag').hidden = !product.discount;
    text('detailDiscountTag', product.discount);

    // Màu sắc: các phiên bản cùng mẫu
    const family = ProductManager.siblings(product);
    text('selectedColorName', product.color || 'Tiêu chuẩn');
    $('colorSwatchesContainer').innerHTML = family.map(p => `
      <a class="color-option${p.id === product.id ? ' active' : ''}" href="${ProductManager.detailLink(p)}"
         title="${MV.esc(p.color || p.sku)}" ${p.id === product.id ? 'aria-current="true"' : ''}>
        <img src="${MV.asset(p.image_local)}" alt="${MV.esc(p.color || p.sku)}">
      </a>`).join('');
    $('sizeGroup').hidden = !product.size;
    text('detailSize', product.size);

    // Thư viện ảnh
    const images = ProductManager.gallery(product);
    const main = $('detailMainImg');
    let current = 0;
    const show = index => {
      current = (index + images.length) % images.length;
      main.src = images[current].replace(/_large\.(png|jpe?g|webp)$/i, images[current].startsWith('http') ? '_1024x1024.$1' : '_large.$1');
      delete main.dataset.fallback;
      document.querySelectorAll('.detail-thumb-item').forEach((t, i) => {
        t.classList.toggle('active', i === current);
        t.setAttribute('aria-current', String(i === current));
      });
    };
    main.alt = product.title;
    $('detailThumbsStrip').innerHTML = images.map((src, i) => `
      <button type="button" class="detail-thumb-item" data-index="${i}" aria-label="Xem ảnh ${i + 1}"><img src="${src}" alt=""></button>`).join('');
    $('detailThumbsStrip').addEventListener('click', event => {
      const thumb = event.target.closest('[data-index]');
      if (thumb) show(Number(thumb.dataset.index));
    });
    document.querySelectorAll('[data-gallery-nav]').forEach(button => {
      button.hidden = images.length < 2;
      button.addEventListener('click', () => show(current + Number(button.dataset.galleryNav)));
    });
    show(0);

    // Hành động
    const quantity = () => parseInt($('detailQtyInput').value, 10) || 1;
    $('btnTryOnDetail').addEventListener('click', event => ProductManager.openTryOn(product.id, event.currentTarget));
    $('btnDetailAddToCart').addEventListener('click', () => Cart.addItem(product, quantity(), product.color));
    $('btnDetailBuyNow').addEventListener('click', () => {
      Cart.addItem(product, quantity(), product.color, { silent: true });
      window.location.href = MV.page('cart', '#checkout');
    });
    const wish = $('btnDetailWishlist');
    wish.dataset.id = product.id;
    ProductManager.paintHeart(wish, ProductManager.getWishlist().includes(product.id));

    // Thông số
    const specs = [
      ['Thương hiệu', product.brand], ['Mã sản phẩm', product.sku], ['Xuất xứ', product.origin],
      ['Giới tính', product.gender], ['Kiểu dáng', product.shape], ['Loại gọng', product.frame_type],
      ['Chất liệu gọng', product.material_detail], ['Màu gọng', product.color], ['Chất liệu tròng', product.lens_material],
      ['Màu tròng', product.lens_color], ['Kích thước', product.size], ['Phù hợp với', product.face_fit],
      ['Polarized', product.polarized], ['Chống UV', product.uv]
    ].filter(([, value]) => value);
    $('detailSpecs').innerHTML = specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${MV.esc(v)}</dd></div>`).join('');
    text('detailFullDesc', product.description);

    this.detailStores();
    this.detailRating(product);

    // Sản phẩm tương tự: cùng thương hiệu trước, sau đó cùng danh mục
    const score = p => (p.brand === product.brand ? 2 : 0) + (p.category === product.category ? 1 : 0);
    const related = PRODUCTS_DATA.filter(p => p.id !== product.id && ProductManager.modelKey(p) !== ProductManager.modelKey(product) && score(p) > 0)
      .sort((a, b) => score(b) - score(a) || Math.abs(a.price - product.price) - Math.abs(b.price - product.price))
      .slice(0, window.matchMedia('(max-width: 1199px)').matches ? 4 : 6);
    ProductManager.renderList($('relatedProductsGrid'), related, 'default');
  },

  // Danh sách chi nhánh bên cạnh thông tin sản phẩm
  detailStores() {
    const select = document.getElementById('detailCity');
    const list = document.getElementById('detailStoreList');
    const cities = [...new Set(BUSINESS.branches.map(b => b.city))];
    select.innerHTML = cities.map(c => `<option>${MV.esc(c)}</option>`).join('');
    const render = () => {
      list.innerHTML = BUSINESS.branches.filter(b => b.city === select.value).map(b => `
        <li>
          <span class="store-dot" aria-hidden="true"></span>
          <div><p class="mini-store__name">${MV.esc(b.name)}</p><p class="mini-store__addr">${MV.esc(b.address)}</p></div>
          <a href="${MV.page('stores', `?store=${b.id}`)}" aria-label="${b.mapVerified ? 'Xem bản đồ' : 'Xem địa chỉ'} ${MV.esc(b.name)}">${b.mapVerified ? 'Xem bản đồ' : 'Xem địa chỉ'}</a>
        </li>`).join('');
    };
    select.addEventListener('change', render);
    render();
  },

  // Đánh giá chỉ lưu cục bộ, không hiển thị số liệu giả
  detailRating(product) {
    const key = 'matviet_ratings';
    const read = () => {
      try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
    };
    const stars = [...document.querySelectorAll('[data-rate]')];
    const paint = () => {
      const mine = read()[product.id] || 0;
      stars.forEach(star => {
        const on = Number(star.dataset.rate) <= mine;
        star.classList.toggle('active', on);
        star.querySelector('i').className = `${on ? 'fa-solid' : 'fa-regular'} fa-star`;
      });
      document.getElementById('ratingScore').textContent = mine ? mine.toFixed(1) : '0.0';
      document.getElementById('ratingCount').textContent = mine ? '1 đánh giá (của bạn)' : '0 đánh giá';
      document.querySelectorAll('[data-rating-row]').forEach(row => {
        const match = Number(row.dataset.ratingRow) === mine;
        row.querySelector('.rating-bar span').style.width = match ? '100%' : '0';
        row.querySelector('.rating-row__count').textContent = match ? '1' : '0';
      });
    };
    stars.forEach(star => star.addEventListener('click', () => {
      const all = read();
      all[product.id] = Number(star.dataset.rate);
      try { localStorage.setItem(key, JSON.stringify(all)); } catch (error) { console.warn(error); }
      paint();
      Cart.showToast('Cảm ơn bạn! Đánh giá được lưu trên trình duyệt này.', 'success');
    }));
    paint();
  },

  /* ---------------------------------------------------------------- Giỏ hàng */
  cart() {
    const $ = id => document.getElementById(id);
    const render = () => {
      const items = Cart.getItems();
      const summary = Cart.getSummary();
      const empty = items.length === 0;

      $('cartItemsCount').textContent = Cart.getCount();
      $('cartEmptyState').hidden = !empty;
      $('cartList').hidden = empty;
      if (empty) $('checkoutFormBox').hidden = true;

      $('cartTableBody').innerHTML = items.map(item => {
        const link = MV.page('product-detail', `?id=${item.id}`);
        return `
          <div class="cart-row" data-id="${item.id}">
            <a class="cart-row__media" href="${link}"><img src="${Cart.itemImage(item)}" alt="${MV.esc(item.title)}"></a>
            <div class="cart-row__info">
              <a class="cart-row__title" href="${link}">${MV.esc(item.title)}</a>
              <p class="cart-row__meta">Màu: ${MV.esc(item.color)} · SKU: ${MV.esc(item.sku)}</p>
              <p class="cart-row__unit">${MV.money(item.price)}</p>
            </div>
            ${Cart.stepper(item)}
            <p class="cart-row__total">${MV.money(item.price * item.quantity)}</p>
            <button type="button" class="btn-remove-item" data-cart-action="remove" data-id="${item.id}" aria-label="Xóa ${MV.esc(item.title)}"><i class="fa-regular fa-trash-can"></i></button>
          </div>`;
      }).join('');

      $('summarySubtotal').textContent = MV.money(summary.subtotal);
      $('summaryDiscount').textContent = summary.discount ? `-${MV.money(summary.discount)}` : '0₫';
      $('summaryShipping').textContent = empty ? '—' : summary.freeShipping ? 'Miễn phí' : 'Báo khi xác nhận đơn';
      $('summaryGrandTotal').textContent = MV.money(summary.total);
      $('btnCheckout').disabled = empty;

      const applied = $('couponApplied');
      applied.hidden = !summary.code;
      if (summary.code) {
        applied.classList.toggle('is-invalid', !summary.eligible);
        $('couponAppliedText').textContent = summary.eligible
          ? `Mã ${summary.code} đang được áp dụng`
          : `Mã ${summary.code} cần đơn từ ${MV.money(Cart.COUPONS[summary.code].min)}`;
      }
    };

    const apply = () => {
      const result = Cart.applyCoupon($('couponInput').value);
      Cart.showToast(result.message, result.ok ? 'success' : 'error');
      if (result.ok) $('couponInput').value = '';
    };
    $('btnApplyCoupon').addEventListener('click', apply);
    $('couponInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
    $('btnRemoveCoupon').addEventListener('click', () => Cart.removeCoupon());

    const openCheckout = () => {
      if (!Cart.getItems().length) return;
      $('checkoutFormBox').hidden = false;
      $('checkoutFormBox').scrollIntoView({ behavior: MV.scrollBehavior, block: 'start' });
    };
    $('btnCheckout').addEventListener('click', openCheckout);

    $('invoiceCheck').addEventListener('change', e => { $('invoiceFields').hidden = !e.target.checked; });

    $('orderForm').addEventListener('submit', event => {
      event.preventDefault();
      if (!Cart.getItems().length) {
        Cart.showToast('Giỏ hàng trống!', 'error');
        return;
      }
      const code = `#DEMO-${Math.floor(10000 + Math.random() * 90000)}`;
      $('orderIdText').textContent = code;
      $('orderTotalText').textContent = MV.money(Cart.getSummary().total);
      ProductManager.setModal('orderSuccessModal', true);
      event.target.reset();
      $('orderNote').value = '';
      $('invoiceFields').hidden = true;
      Cart.clearCart();
    });

    window.addEventListener('cartUpdated', render);
    render();
    if (window.location.hash === '#checkout') openCheckout();
    // Bấm "Tiến hành đặt hàng" trong ngăn kéo khi đã ở trang này: đóng ngăn kéo rồi mở biểu mẫu
    window.addEventListener('hashchange', () => {
      if (window.location.hash !== '#checkout') return;
      Cart.closeDrawer();
      openCheckout();
    });

    // Gợi ý: sản phẩm vừa xem, nếu chưa có thì hàng mới về
    let viewed = [];
    try { viewed = JSON.parse(localStorage.getItem(ProductManager.VIEWED_KEY)) || []; } catch { viewed = []; }
    if (!Array.isArray(viewed)) viewed = [];
    const picks = [...viewed.map(id => ProductManager.find(id)), ...PRODUCTS_DATA.filter(p => p.badge)]
      .filter((p, i, list) => p && list.indexOf(p) === i)
      .slice(0, window.matchMedia('(max-width: 1199px)').matches ? 4 : 5);
    ProductManager.renderList($('suggestGrid'), picks, 'simple');
  },

  /* ---------------------------------------------------------------- Thương hiệu */
  brands() {
    const container = document.getElementById('brandDirectory');
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const input = document.getElementById('brandSearch');
    const stocked = new Set(PRODUCTS_DATA.map(p => p.brand));

    const render = () => {
      const query = MV.fold(input.value.trim());
      const list = BRAND_DIRECTORY.filter(name => MV.fold(name).includes(query)).sort((a, b) => a.localeCompare(b, 'vi'));
      const groups = new Map();
      list.forEach(name => {
        const letter = MV.fold(name)[0].toUpperCase();
        if (!groups.has(letter)) groups.set(letter, []);
        groups.get(letter).push(name);
      });
      document.getElementById('brandIndex').innerHTML = letters.map(l => groups.has(l)
        ? `<a href="#brand-${l}">${l}</a>`
        : `<span aria-disabled="true">${l}</span>`).join('');
      container.innerHTML = groups.size ? [...groups].map(([letter, names]) => `
        <section class="brand-group" id="brand-${letter}">
          <h2>${letter}</h2>
          <ul>
            ${names.map(name => {
              const href = name.startsWith('Essilor') ? MV.products({ cat: 'trong-kinh' }) : MV.products({ brand: name });
              const count = PRODUCTS_DATA.filter(p => p.brand === name).length;
              return `<li><a href="${href}"${stocked.has(name) ? ' class="has-products"' : ''}>${MV.esc(name)}${count ? ` <span>(${count})</span>` : ''}</a></li>`;
            }).join('')}
          </ul>
        </section>`).join('') : '<p class="grid-empty">Không tìm thấy thương hiệu phù hợp.</p>';
    };
    input.addEventListener('input', render);
    render();
  },

  /* ---------------------------------------------------------------- Khuyến mãi */
  promotions() {
    this.tabs();
    const grid = document.getElementById('promoProductsGrid');
    const ranked = PRODUCTS_DATA.filter(p => p.discount)
      .sort((a, b) => parseInt(a.discount, 10) - parseInt(b.discount, 10) || a.id - b.id);
    ProductManager.renderList(grid, ranked.slice(0, window.matchMedia('(max-width: 1199px)').matches ? 8 : 12), 'default');
  },

  /* ---------------------------------------------------------------- Blog */
  blog() {
    const $ = id => document.getElementById(id);
    const date = post => post.date.split('/').reverse().join('');
    const sorted = [...BLOG_POSTS].sort((a, b) => date(b).localeCompare(date(a)));
    const state = { category: 'Tất cả', page: 1, size: 6 };
    // Khối không có bài viết thì ẩn cả khối
    const fill = (id, html, wrapper) => {
      const box = $(id);
      if (!box) return;
      box.innerHTML = html;
      const block = box.closest(wrapper);
      if (block) block.hidden = !html;
    };

    const linkAttrs = post => post.url
      ? `href="${MV.esc(post.url)}" target="_blank" rel="noopener"`
      : `href="?post=${post.id}" data-post="${post.id}"`;
    const meta = post => `<p class="post-meta">${MV.esc(post.category)} <span>|</span> ${post.date}${post.url ? ' <i class="fa-solid fa-arrow-up-right-from-square" title="Mở trang gốc trong tab mới" aria-label="Mở trang gốc trong tab mới"></i>' : ''}</p>`;
    const card = post => `
      <article class="post-card">
        <a class="post-card__media" ${linkAttrs(post)} tabindex="-1"><img src="${post.image}" alt="" loading="lazy"></a>
        <h3 class="post-card__title"><a ${linkAttrs(post)}>${MV.esc(post.title)}</a></h3>
        ${meta(post)}
        <p class="post-card__excerpt">${MV.esc(post.excerpt)}</p>
      </article>`;

    const popular = [...BLOG_POSTS].sort((a, b) => (b.views || 0) - (a.views || 0));
    fill('blogFeatured', popular.length ? card(popular[0]) : '', 'section');
    fill('blogPopular', popular.slice(0, 4).map(post => `
      <article class="popular-post">
        <a class="popular-post__media" ${linkAttrs(post)} tabindex="-1"><img src="${post.image}" alt="" loading="lazy"></a>
        <div>${meta(post)}<h3><a ${linkAttrs(post)}>${MV.esc(post.title)}</a></h3></div>
      </article>`).join(''), 'section');
    fill('blogCharity', sorted.filter(p => p.category === 'Hành trình thiện nguyện').slice(0, 3).map(card).join(''), '.charity-block');

    // Chỉ hiện chuyên mục có bài viết
    const categories = ['Tất cả', ...new Set(sorted.map(p => p.category))];
    const render = () => {
      const list = sorted.filter(p => state.category === 'Tất cả' || p.category === state.category);
      const pages = Math.max(1, Math.ceil(list.length / state.size));
      state.page = Math.min(state.page, pages);
      $('blogCategories').innerHTML = categories.map(c => `
        <button type="button" class="chip${c === state.category ? ' active' : ''}" data-category="${MV.esc(c)}" aria-pressed="${c === state.category}">${MV.esc(c)}</button>`).join('');
      $('blogGrid').innerHTML = list.length
        ? list.slice((state.page - 1) * state.size, state.page * state.size).map(card).join('')
        : '<p class="grid-empty">Chưa có bài viết.</p>';
      $('blogPagination').innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) => `
        <button type="button" class="page-btn${i + 1 === state.page ? ' active' : ''}" data-blog-page="${i + 1}">${i + 1}</button>`).join('') : '';
    };

    const openPost = id => {
      const post = BLOG_POSTS.find(p => p.id === id && p.body);
      if (!post) return;
      $('postModalContent').innerHTML = `
        <img class="reader__cover" src="${post.image}" alt="">
        <div class="reader">
          ${meta(post)}
          <h2 id="postModalTitle">${MV.esc(post.title)}</h2>
          ${post.body.map(p => `<p>${MV.esc(p)}</p>`).join('')}
          <p class="reader__note">Nội dung mang tính tham khảo, không thay thế tư vấn của chuyên gia khúc xạ.</p>
          <a class="btn btn--navy" href="${MV.products({ cat: 'gong-kinh' })}">Khám phá gọng kính</a>
        </div>`;
      ProductManager.setModal('postModal', true);
    };

    document.addEventListener('click', event => {
      const category = event.target.closest('[data-category]');
      if (category) {
        state.category = category.dataset.category;
        state.page = 1;
        render();
      }
      const page = event.target.closest('[data-blog-page]');
      if (page) {
        state.page = Number(page.dataset.blogPage);
        render();
        $('blogCategories').scrollIntoView({ behavior: MV.scrollBehavior, block: 'start' });
      }
      const post = event.target.closest('[data-post]');
      if (post) {
        event.preventDefault();
        openPost(post.dataset.post);
      }
    });

    render();
    openPost(new URLSearchParams(window.location.search).get('post'));
  },

  /* ---------------------------------------------------------------- Cửa hàng */
  stores() {
    const $ = id => document.getElementById(id);
    const city = $('storeCity');
    const picker = $('storePicker');
    const search = $('storeSearch');
    const list = $('storeListContainer');
    const box = $('storeMapBox');
    const frame = $('storeMapIframe');
    const fallback = $('storeMapFallback');
    const branches = BUSINESS.branches;
    // Mặc định mở chi nhánh đã xác nhận được vị trí bản đồ
    const initial = (branches.find(b => b.mapVerified) || branches[0]).id;
    let active = initial;

    const cities = [...new Set(branches.map(b => b.city))];
    city.innerHTML = `<option value="">- Chọn tỉnh thành -</option>${cities.map(c => `<option value="${MV.esc(c)}">${MV.esc(c)} (${branches.filter(b => b.city === c).length})</option>`).join('')}`;

    const filtered = () => {
      const query = MV.fold(search.value.trim());
      return branches.filter(b => (!city.value || b.city === city.value) && (!query || MV.fold(`${b.name} ${b.address}`).includes(query)));
    };

    // Chỉ nhúng bản đồ và cho chỉ đường khi vị trí đã được xác nhận (mapVerified)
    const showMap = branch => {
      frame.hidden = !branch.mapVerified;
      fallback.hidden = branch.mapVerified;
      if (branch.mapVerified) {
        const url = BUSINESS.mapEmbedUrl(branch);
        if (frame.getAttribute('src') !== url) frame.src = url;
        frame.title = `Bản đồ ${branch.name}`;
      } else {
        $('mapFallbackName').textContent = branch.name;
        $('mapFallbackAddress').textContent = branch.address;
        $('mapFallbackSearch').href = BUSINESS.mapSearchUrl(branch);
      }
    };

    const external = (href, label, className) =>
      `<a class="${className}" href="${MV.esc(href)}" target="_blank" rel="noopener">${label}</a>`;

    const render = () => {
      const found = filtered();
      picker.innerHTML = `<option value="">- Chọn cửa hàng -</option>${found.map(b => `<option value="${b.id}"${b.id === active ? ' selected' : ''}>${MV.esc(b.name)}</option>`).join('')}`;
      $('storeCount').textContent = `${found.length} cửa hàng`;
      list.innerHTML = found.length ? found.map(b => `
        <article class="store-card${b.id === active ? ' active' : ''}" data-store="${b.id}">
          <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
          <div>
            <h3 class="store-card-name">${MV.esc(b.name)}</h3>
            <p>${MV.esc(b.address)}</p>
            <p>Hotline: <a href="${BUSINESS.hotlineHref}"><strong>${BUSINESS.hotline}</strong></a></p>
            <div class="store-card__actions">
              <a class="btn btn--navy store-card__btn" href="${BUSINESS.hotlineHref}" aria-label="Gọi ${BUSINESS.hotline}"><i class="fa-solid fa-phone" aria-hidden="true"></i> Gọi ngay</a>
              ${b.mapVerified
    ? `${external(BUSINESS.directionsUrl(b), '<i class="fa-solid fa-diamond-turn-right" aria-hidden="true"></i> Chỉ đường', 'btn btn--outline store-card__btn')}
              <button type="button" class="store-map-btn" data-store-map="${b.id}">Xem bản đồ</button>`
    : external(BUSINESS.mapSearchUrl(b), 'Tìm địa chỉ trên Google Maps', 'store-map-btn')}
            </div>
          </div>
        </article>`).join('') : '<p class="grid-empty">Không tìm thấy cửa hàng phù hợp.</p>';
    };

    const select = (id, scroll = true) => {
      const branch = branches.find(b => b.id === id);
      if (!branch) return;
      active = id;
      showMap(branch);
      render();
      const card = list.querySelector(`[data-store="${id}"]`);
      if (card) list.scrollTo({ top: card.offsetTop - list.offsetTop, behavior: MV.scrollBehavior });
      if (scroll && window.matchMedia('(max-width: 991px)').matches) box.scrollIntoView({ behavior: MV.scrollBehavior, block: 'center' });
    };

    const reset = () => {
      active = initial;
      showMap(branches.find(b => b.id === initial));
      render();
      list.scrollTop = 0;
    };
    city.addEventListener('change', reset);
    search.addEventListener('input', render);
    picker.addEventListener('change', () => (picker.value ? select(Number(picker.value)) : reset()));
    list.addEventListener('click', event => {
      if (event.target.closest('a')) return;
      const card = event.target.closest('[data-store]');
      if (card) select(Number(card.dataset.store));
    });

    reset();
    const requested = Number(new URLSearchParams(window.location.search).get('store'));
    if (requested) select(requested, false);
  },

  /* ---------------------------------------------------------------- Liên hệ */
  contact() {
    const form = document.getElementById('contactForm');
    const topic = new URLSearchParams(window.location.search).get('topic');
    const select = document.getElementById('contactTopic');
    if (topic && [...select.options].some(o => o.value === topic)) select.value = topic;
    form.addEventListener('submit', event => {
      event.preventDefault();
      Cart.showToast('Cảm ơn bạn! Biểu mẫu đã hợp lệ (bản demo, thông tin không được gửi đi).', 'success');
      form.reset();
    });
  },

  /* ---------------------------------------------------------------- Chính sách */
  policies() {
    this.tabs();
    const links = [...document.querySelectorAll('.policies-nav-link')];
    const sections = links.map(l => document.querySelector(l.getAttribute('href'))).filter(Boolean);
    if (!sections.length) return;
    const mark = () => {
      const line = window.innerHeight * 0.3;
      let current = sections[0];
      sections.forEach(section => { if (section.getBoundingClientRect().top <= line) current = section; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = sections[sections.length - 1];
      links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === `#${current.id}`));
    };
    window.addEventListener('scroll', mark, { passive: true });
    mark();
  }
};

document.addEventListener('DOMContentLoaded', () => Pages.init());
