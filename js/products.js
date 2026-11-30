/**
 * MẮT VIỆT - PRODUCT RENDERER & INTERACTION (js/products.js)
 * Thẻ sản phẩm, xem nhanh, yêu thích, thử kính, tab và các kệ sản phẩm trang chủ.
 */

const ProductManager = {
  WISHLIST_KEY: 'matviet_wishlist',
  VIEWED_KEY: 'matviet_viewed',
  FACE_MODEL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=80',

  SWATCHES: [
    [/trong suốt/i, '#e6edf2'], [/vàng hồng/i, '#d9a38f'], [/đồi mồi|havana/i, '#6a4224'],
    [/gunmetal/i, '#53565c'], [/vàng/i, '#c9a54a'], [/gold/i, '#c9a54a'], [/bạc/i, '#c4cad3'],
    [/xám/i, '#6b7280'], [/trắng/i, '#f4f4f2'], [/xanh olive|xanh lá/i, '#5d6b3f'],
    [/xanh/i, '#2f5d99'], [/nâu|trà/i, '#7b5034'], [/^be$/i, '#d8c7a8'], [/đen|black/i, '#111111']
  ],

  find(id) {
    return typeof PRODUCTS_DATA === 'undefined' ? null : PRODUCTS_DATA.find(p => p.id === Number(id)) || null;
  },

  // Cùng một mẫu, khác mã màu: tên giống nhau trừ cụm cuối
  modelKey(product) {
    return product.title.toUpperCase().replace(/\s+/g, ' ').trim().split(' ').slice(0, -1).join(' ');
  },

  siblings(product) {
    if (!this.models) {
      this.models = new Map();
      PRODUCTS_DATA.forEach(p => {
        const key = this.modelKey(p);
        if (!this.models.has(key)) this.models.set(key, []);
        this.models.get(key).push(p);
      });
    }
    return this.models.get(this.modelKey(product)) || [product];
  },

  swatchColor(name) {
    const match = this.SWATCHES.find(([pattern]) => pattern.test(name || ''));
    return match ? match[1] : '#9ca3af';
  },

  detailLink(product) {
    return MV.page('product-detail', `?id=${product.id}`);
  },

  /* ---------------------------------------------------------------- Wishlist */
  getWishlist() {
    try {
      const list = JSON.parse(localStorage.getItem(this.WISHLIST_KEY));
      return Array.isArray(list) ? list.filter(id => this.find(id)) : [];
    } catch {
      return [];
    }
  },

  toggleWishlist(productId) {
    const list = this.getWishlist();
    const index = list.indexOf(productId);
    const added = index === -1;
    if (added) list.push(productId);
    else list.splice(index, 1);

    try {
      localStorage.setItem(this.WISHLIST_KEY, JSON.stringify(list));
    } catch (error) {
      console.warn('Không lưu được danh sách yêu thích:', error);
      Cart.showToast('Trình duyệt đang chặn lưu dữ liệu.', 'error');
      return false;
    }

    this.updateWishlistBadges();
    document.querySelectorAll(`[data-action="wishlist"][data-id="${productId}"]`).forEach(btn => this.paintHeart(btn, added));
    const product = this.find(productId);
    const title = product ? product.title : 'Sản phẩm';
    Cart.showToast(added ? `Đã thêm "${title}" vào yêu thích.` : `Đã bỏ "${title}" khỏi yêu thích.`, 'info');
    window.dispatchEvent(new CustomEvent('wishlistUpdated'));
    return added;
  },

  paintHeart(button, active) {
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    const icon = button.querySelector('i');
    if (icon) {
      icon.classList.toggle('fa-solid', active);
      icon.classList.toggle('fa-regular', !active);
    }
    const label = button.querySelector('[data-label]');
    if (label) label.textContent = active ? 'Đã yêu thích' : 'Thêm vào yêu thích';
  },

  updateWishlistBadges() {
    const count = this.getWishlist().length;
    document.querySelectorAll('.wishlist-badge-count').forEach(el => {
      el.textContent = count;
      el.hidden = count === 0;
    });
  },

  recordViewed(productId) {
    try {
      let list = JSON.parse(localStorage.getItem(this.VIEWED_KEY) || '[]');
      list = [productId, ...list.filter(id => id !== productId)].slice(0, 8);
      localStorage.setItem(this.VIEWED_KEY, JSON.stringify(list));
    } catch (error) {
      console.warn('Không lưu được sản phẩm đã xem:', error);
    }
  },

  /* ---------------------------------------------------------------- Card */
  priceHTML(product) {
    return `
      <div class="product-price-box">
        <span class="price-current${product.old_price ? ' is-sale' : ''}">${product.price_formatted}</span>
        ${product.old_price_formatted ? `<span class="price-old">${product.old_price_formatted}</span>` : ''}
      </div>`;
  },

  swatchesHTML(product) {
    const family = this.siblings(product);
    const ordered = [product, ...family.filter(p => p.id !== product.id)];
    const visible = ordered.slice(0, 2);
    return `
      <div class="product-swatches">
        ${visible.map(p => `
          <a class="swatch${p.id === product.id ? ' is-current' : ''}" href="${this.detailLink(p)}"
             style="--swatch:${this.swatchColor(p.color)}" title="${MV.esc(p.color || p.title)}" aria-label="Màu ${MV.esc(p.color || p.sku)}"></a>`).join('')}
        ${ordered.length > visible.length ? `<span class="swatch-more">+${ordered.length - visible.length} màu</span>` : ''}
      </div>`;
  },

  cartButtonHTML(product) {
    return `
      <button type="button" class="btn-add-cart" data-action="add-cart" data-id="${product.id}" aria-label="Thêm vào giỏ hàng" title="Thêm vào giỏ">
        <i class="fa-solid fa-bag-shopping" aria-hidden="true"></i><i class="fa-solid fa-plus btn-add-cart__plus" aria-hidden="true"></i>
      </button>`;
  },

  // variant: default (kệ hàng) | simple (thương hiệu nổi bật, danh mục) | buy (hàng mới) | flash (giảm sốc)
  renderCard(product, variant = 'default') {
    if (!product) return '';
    const wished = this.getWishlist().includes(product.id);
    const link = this.detailLink(product);
    const title = MV.esc(product.title);
    const main = MV.asset(product.image_local);
    const hover = MV.asset(product.image_hover_local || product.image_local);
    const gift = '<span class="gift-tag"><i class="fa-solid fa-gift" aria-hidden="true"></i> Tặng hộp đựng</span>';
    const discount = product.discount ? `<span class="badge-tag badge-sale">${product.discount}</span>` : '';

    let footer = '';
    if (variant === 'default') {
      footer = `
        <div class="product-tags">${discount}${gift}</div>
        <div class="product-card-actions">${this.swatchesHTML(product)}${this.cartButtonHTML(product)}</div>`;
    } else if (variant === 'flash') {
      footer = `
        <div class="product-tags">
          ${Number.isFinite(product.sold) ? `<span class="sold-tag"><i class="fa-solid fa-fire" aria-hidden="true"></i> Đã bán: ${product.sold}</span>` : discount}
          ${gift}
        </div>`;
    } else if (variant === 'buy') {
      footer = `
        <div class="product-card-actions">
          <button type="button" class="btn btn--yellow btn-buy" data-action="buy-now" data-id="${product.id}">Mua ngay</button>
          ${this.cartButtonHTML(product)}
        </div>`;
    } else if (product.discount) {
      footer = `<div class="product-tags">${discount}</div>`;
    }

    return `
      <article class="product-card product-card--${variant}" data-id="${product.id}" data-brand="${MV.esc(product.brand)}" data-price="${product.price}">
        <div class="product-media">
          <a class="product-media__link" href="${link}" data-view="${product.id}" tabindex="-1">
            <img src="${main}" alt="${title}" class="img-main" loading="lazy" width="480" height="480">
            ${hover !== main ? `<img src="${hover}" alt="" class="img-hover" loading="lazy" width="480" height="480">` : ''}
          </a>
          <button type="button" class="btn-wishlist${wished ? ' active' : ''}" data-action="wishlist" data-id="${product.id}" aria-pressed="${wished}" aria-label="Yêu thích">
            <i class="${wished ? 'fa-solid' : 'fa-regular'} fa-heart" aria-hidden="true"></i>
          </button>
          <div class="product-media__actions">
            <button type="button" class="media-btn btn-quick-view" data-action="quick-view" data-id="${product.id}" aria-label="Xem nhanh">
              <i class="fa-regular fa-eye" aria-hidden="true"></i><span>Xem nhanh</span>
            </button>
            <button type="button" class="media-btn btn-try-on" data-action="try-on" data-id="${product.id}" aria-label="Thử kính">
              <i class="fa-solid fa-glasses" aria-hidden="true"></i><span>Thử kính</span>
            </button>
          </div>
        </div>
        <div class="product-info">
          <h3 class="product-title"><a href="${link}" data-view="${product.id}" title="${title}">${title}</a></h3>
          ${this.priceHTML(product)}
          ${footer}
        </div>
      </article>`;
  },

  renderList(container, products, variant) {
    container.innerHTML = products.map(p => this.renderCard(p, variant)).join('');
  },

  renderSection(containerId, filterFn, limit = 8, variant = 'default') {
    const el = document.getElementById(containerId);
    if (!el || typeof PRODUCTS_DATA === 'undefined') return [];
    let list = PRODUCTS_DATA;
    if (filterFn) list = list.filter(filterFn);
    list = list.slice(0, limit);
    this.renderList(el, list, variant);
    return list;
  },

  quickAddToCart(productId) {
    const product = this.find(productId);
    if (product) Cart.addItem(product, 1);
  },

  /* ---------------------------------------------------------------- Modals */
  setModal(id, open) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.toggle('active', open);
    modal.setAttribute('aria-hidden', String(!open));
    MV.lockScroll();
    if (open) modal.querySelector('.btn-close-modal')?.focus({ preventScroll: true });
  },

  gallery(product) {
    const images = (product.images || []).map(url => url.replace(/\.(png|jpe?g|webp)(\?.*)?$/i, '_large.$1'));
    const list = images.length ? images : [product.image_local, product.image_hover_local];
    // Ảnh đã có trong assets được ưu tiên hơn bản trên CDN
    list[0] = product.image_local;
    if (list.length > 1 && !product.image_hover_local.startsWith('http')) list[1] = product.image_hover_local;
    return [...new Set(list.filter(Boolean))].map(src => MV.asset(src));
  },

  openQuickView(productId) {
    const product = this.find(productId);
    const container = document.getElementById('quickViewContent');
    if (!product || !container) return;

    const images = this.gallery(product).slice(0, 5);
    const title = MV.esc(product.title);
    const wished = this.getWishlist().includes(product.id);
    const facts = [
      ['Màu gọng', product.color], ['Kiểu dáng', product.shape],
      ['Chất liệu', product.material_detail], ['Giới tính', product.gender]
    ].filter(([, value]) => value);

    container.innerHTML = `
      <div class="quickview-grid">
        <div class="quickview-gallery">
          <img src="${images[0]}" class="quickview-main-img" alt="${title}">
          <div class="quickview-thumbs"${images.length < 2 ? ' hidden' : ''}>
            ${images.map((src, i) => `
              <button type="button" class="quickview-thumb${i === 0 ? ' active' : ''}" data-gallery-src="${src}" aria-label="Ảnh ${i + 1}">
                <img src="${src}" alt="">
              </button>`).join('')}
          </div>
        </div>
        <div class="quickview-info">
          <p class="qv-brand">${MV.esc(product.brand)}</p>
          <h2 class="qv-title">${title}</h2>
          <p class="qv-sku">SKU: <strong>${MV.esc(product.sku)}</strong></p>
          <div class="qv-price-box">
            <span class="qv-current-price">${product.price_formatted}</span>
            ${product.old_price_formatted ? `<span class="qv-old-price">${product.old_price_formatted}</span><span class="badge-tag badge-sale">${product.discount}</span>` : ''}
          </div>
          <dl class="qv-facts">
            ${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${MV.esc(v)}</dd></div>`).join('')}
          </dl>
          <div class="qv-actions">
            <div class="qty-stepper qty-stepper--large">
              <button type="button" class="qty-btn" data-qty-step="-1" aria-label="Giảm số lượng">−</button>
              <input type="text" class="qty-value" id="qvQty" value="1" aria-label="Số lượng" readonly>
              <button type="button" class="qty-btn" data-qty-step="1" aria-label="Tăng số lượng">+</button>
            </div>
            <button type="button" class="btn btn--navy btn-qv-add" data-action="add-cart" data-id="${product.id}" data-qty-from="qvQty" data-close="quickViewModal">
              <i class="fa-solid fa-bag-shopping" aria-hidden="true"></i> Thêm vào giỏ
            </button>
          </div>
          <div class="qv-secondary">
            <button type="button" class="text-btn${wished ? ' active' : ''}" data-action="wishlist" data-id="${product.id}" aria-pressed="${wished}">
              <i class="${wished ? 'fa-solid' : 'fa-regular'} fa-heart" aria-hidden="true"></i> <span data-label>${wished ? 'Đã yêu thích' : 'Thêm vào yêu thích'}</span>
            </button>
            <button type="button" class="text-btn" data-action="try-on" data-id="${product.id}"><i class="fa-solid fa-glasses" aria-hidden="true"></i> Thử kính</button>
            <a class="text-btn" href="${this.detailLink(product)}" data-view="${product.id}">Xem chi tiết <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>
          </div>
        </div>
      </div>`;

    this.setModal('quickViewModal', true);
  },

  closeQuickView() {
    this.setModal('quickViewModal', false);
  },

  openTryOn(productId) {
    const product = this.find(productId);
    const container = document.getElementById('tryOnContent');
    if (!product || !container) return;
    this.closeQuickView();

    // image_front: ảnh chụp chính diện nền trắng; sản phẩm không có thì dùng ảnh chính
    const front = MV.asset(product.image_front || product.image_local);

    container.innerHTML = `
      <div class="tryon">
        <h2 class="tryon__title"><i class="fa-solid fa-glasses" aria-hidden="true"></i> Thử kính trực tuyến</h2>
        <p class="tryon__desc">Ướm thử <strong>${MV.esc(product.title)}</strong> trên ảnh mẫu hoặc ảnh của bạn. Ảnh chỉ xử lý trên trình duyệt, không tải lên đâu cả.</p>
        <div class="tryon__stage">
          <svg class="visually-hidden" aria-hidden="true">
            <filter id="tryonCutout" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
              <!-- lót nền trắng cho vùng trong suốt, rồi đặt độ trong suốt theo độ trắng -->
              <feFlood flood-color="#ffffff" result="white"/>
              <feMerge><feMergeNode in="white"/><feMergeNode in="SourceGraphic"/></feMerge>
              <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -2.7 -5.4 -0.9 0 8.8"/>
            </filter>
          </svg>
          <img class="tryon__face" src="${this.FACE_MODEL}" alt="Ảnh khuôn mặt để ướm kính">
          <img class="tryon__glasses" src="${front}" alt="" draggable="false">
        </div>
        <div class="tryon__controls">
          <label>Kích cỡ <input type="range" min="25" max="85" value="47" data-tryon="size"></label>
          <label>Cao / thấp <input type="range" min="10" max="75" value="35" data-tryon="top"></label>
          <label>Trái / phải <input type="range" min="25" max="75" value="56" data-tryon="left"></label>
          <label>Xoay <input type="range" min="-20" max="20" value="0" data-tryon="rotate"></label>
        </div>
        <div class="tryon__actions">
          <label class="btn btn--outline">
            <i class="fa-solid fa-upload" aria-hidden="true"></i> Chọn ảnh của bạn
            <input type="file" accept="image/*" class="visually-hidden" data-tryon-upload>
          </label>
          <button type="button" class="btn btn--navy" data-action="add-cart" data-id="${product.id}" data-close="tryOnModal">
            <i class="fa-solid fa-bag-shopping" aria-hidden="true"></i> Thêm vào giỏ
          </button>
        </div>
      </div>`;

    this.setModal('tryOnModal', true);
  },

  updateTryOn(input) {
    const stage = input.closest('.tryon')?.querySelector('.tryon__stage');
    if (!stage) return;
    const units = { size: '%', top: '%', left: '%', rotate: 'deg' };
    stage.style.setProperty(`--tryon-${input.dataset.tryon}`, input.value + units[input.dataset.tryon]);
  },

  /* ---------------------------------------------------------------- Home: tabs */
  initTabs() {
    const grid = document.getElementById('tabProductsGrid');
    const buttons = [...document.querySelectorAll('[data-tab-target]')];
    if (!grid || !buttons.length) return;

    const sources = { new: 'NEW', online: 'ONLINE' };
    const show = target => {
      buttons.forEach(btn => {
        const active = btn.dataset.tabTarget === target;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      this.renderSection('tabProductsGrid', p => p.badge === sources[target], 4, 'buy');
      const more = document.getElementById('tabProductsMore');
      if (more) more.href = MV.products({ collection: target });
    };

    buttons.forEach(btn => btn.addEventListener('click', () => show(btn.dataset.tabTarget)));
    show(buttons[0].dataset.tabTarget);
  },

  /* ---------------------------------------------------------------- Home: shelves */
  PRICE_BANDS: {
    '0-500000': 'Dưới 500,000₫',
    '500000-1500000': '500,000₫ - 1,500,000₫',
    '1500000-3000000': '1,500,000₫ - 3,000,000₫',
    '3000000-5000000': '3,000,000₫ - 5,000,000₫',
    '5000000-1000000000': 'Trên 5,000,000₫'
  },

  initShelves() {
    document.querySelectorAll('[data-shelf]').forEach(shelf => this.initShelf(shelf));
  },

  initShelf(shelf) {
    const category = shelf.dataset.shelf;
    const start = Number(shelf.dataset.featuredFrom) || 0;
    // Sản phẩm trưng bày ở trang chủ tham chiếu đứng trước
    const base = PRODUCTS_DATA.filter(p => p.category === category)
      .sort((a, b) => (a.id < start) - (b.id < start) || a.id - b.id);
    const state = { gender: '', price: '', brand: '', face: '', material: '', mode: 'featured', sort: 'default', limit: 0 };
    const pageSize = () => (window.matchMedia('(max-width: 767px)').matches ? 8 : window.matchMedia('(max-width: 1199px)').matches ? 12 : 18);
    state.limit = pageSize();

    const grid = shelf.querySelector('[data-shelf-grid]');
    const more = shelf.querySelector('[data-shelf-more]');
    const allLink = shelf.querySelector('[data-shelf-all]');
    const faces = p => (p.face_fit || '').split('|').map(s => s.trim().toLowerCase()).filter(Boolean);
    const unique = list => [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

    const options = {
      price: Object.entries(this.PRICE_BANDS),
      brand: unique(base.map(p => p.brand)).map(v => [v, v]),
      face: unique(base.flatMap(faces).filter(f => !f.startsWith('hầu hết'))).map(v => [v, cap(v)]),
      material: unique(base.map(p => p.material)).map(v => [v, v])
    };
    shelf.querySelectorAll('[data-shelf-filter]').forEach(select => {
      const key = select.dataset.shelfFilter;
      select.innerHTML = `<option value="">Tất cả</option>${options[key].map(([v, label]) => `<option value="${MV.esc(v)}">${MV.esc(label)}</option>`).join('')}`;
    });

    const render = () => {
      let list = base.filter(p => {
        if (state.gender && p.gender !== state.gender) return false;
        if (state.brand && p.brand !== state.brand) return false;
        if (state.material && p.material !== state.material) return false;
        if (state.face && !faces(p).includes(state.face)) return false;
        if (state.price) {
          const [min, max] = state.price.split('-').map(Number);
          if (p.price < min || p.price >= max) return false;
        }
        if (state.mode === 'sale' && !p.discount) return false;
        return true;
      });
      if (state.mode === 'value' || state.sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
      if (state.sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
      if (state.sort === 'name-asc') list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'vi'));

      if (list.length) {
        this.renderList(grid, list.slice(0, state.limit), 'default');
      } else {
        grid.innerHTML = '<p class="grid-empty">Chưa có sản phẩm phù hợp với lựa chọn này.</p>';
      }
      if (more) more.hidden = list.length <= state.limit;
      if (allLink) {
        const params = { cat: category === 'Kính mát' ? 'kinh-mat' : 'gong-kinh' };
        if (state.gender) params.gender = state.gender;
        if (state.brand) params.brand = state.brand;
        if (state.material) params.material = state.material;
        if (state.mode === 'sale') params.sale = '1';
        allLink.href = MV.products(params);
        allLink.textContent = `Xem tất cả ${list.length} sản phẩm`;
      }
    };

    shelf.addEventListener('click', event => {
      const gender = event.target.closest('[data-shelf-gender]');
      const mode = event.target.closest('[data-shelf-mode]');
      if (gender) {
        state.gender = gender.dataset.shelfGender;
        shelf.querySelectorAll('[data-shelf-gender]').forEach(b => b.classList.toggle('active', b === gender));
      } else if (mode) {
        state.mode = mode.dataset.shelfMode;
        shelf.querySelectorAll('[data-shelf-mode]').forEach(b => b.classList.toggle('active', b === mode));
      } else if (event.target.closest('[data-shelf-more]')) {
        state.limit += pageSize();
        render();
        return;
      } else {
        return;
      }
      state.limit = pageSize();
      render();
    });

    shelf.addEventListener('change', event => {
      const filter = event.target.closest('[data-shelf-filter]');
      const sort = event.target.closest('[data-shelf-sort]');
      if (!filter && !sort) return;
      if (filter) {
        state[filter.dataset.shelfFilter] = filter.value;
        filter.closest('.filter-pill')?.classList.toggle('is-set', Boolean(filter.value));
      }
      if (sort) state.sort = sort.value;
      state.limit = pageSize();
      render();
    });

    render();
  },

  /* ---------------------------------------------------------------- Events */
  bindEvents() {
    document.addEventListener('click', event => {
      const view = event.target.closest('[data-view]');
      if (view) this.recordViewed(Number(view.dataset.view));

      const thumb = event.target.closest('[data-gallery-src]');
      if (thumb) {
        const gallery = thumb.closest('.quickview-gallery');
        const main = gallery?.querySelector('.quickview-main-img');
        if (main) {
          main.src = thumb.dataset.gallerySrc;
          gallery.querySelectorAll('.quickview-thumb').forEach(t => t.classList.toggle('active', t === thumb));
        }
      }

      const step = event.target.closest('[data-qty-step]');
      if (step) {
        const input = step.parentElement.querySelector('input');
        input.value = Math.min(99, Math.max(1, (parseInt(input.value, 10) || 1) + Number(step.dataset.qtyStep)));
      }

      const closer = event.target.closest('[data-close-modal]');
      if (closer) this.setModal(closer.closest('.modal-overlay').id, false);
      if (event.target.classList.contains('modal-overlay')) this.setModal(event.target.id, false);

      const button = event.target.closest('[data-action]');
      if (!button) return;
      const id = Number(button.dataset.id);
      switch (button.dataset.action) {
        case 'wishlist':
          this.toggleWishlist(id);
          break;
        case 'quick-view':
          this.openQuickView(id);
          break;
        case 'try-on':
          this.openTryOn(id);
          break;
        case 'add-cart': {
          const qty = button.dataset.qtyFrom ? document.getElementById(button.dataset.qtyFrom)?.value : 1;
          const product = this.find(id);
          if (product) Cart.addItem(product, qty);
          if (button.dataset.close) this.setModal(button.dataset.close, false);
          break;
        }
        case 'buy-now': {
          const product = this.find(id);
          if (product) {
            Cart.addItem(product, 1, null, { silent: true });
            window.location.href = MV.page('cart', '#checkout');
          }
          break;
        }
        default:
      }
    });

    document.addEventListener('input', event => {
      if (event.target.matches('[data-tryon]')) this.updateTryOn(event.target);
    });

    document.addEventListener('change', event => {
      if (!event.target.matches('[data-tryon-upload]')) return;
      const file = event.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        Cart.showToast('Vui lòng chọn một tệp ảnh.', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const modal = event.target.closest('.tryon');
        const face = modal?.querySelector('.tryon__face');
        if (!face) return;
        face.src = reader.result;
        // Ảnh riêng: đưa kính về giữa khung để người dùng tự căn
        const left = modal.querySelector('[data-tryon="left"]');
        left.value = 50;
        this.updateTryOn(left);
      };
      reader.readAsDataURL(file);
    });
  },

  init() {
    this.updateWishlistBadges();
    this.bindEvents();
    if (typeof PRODUCTS_DATA === 'undefined') return;

    // Giảm sốc: 4 sản phẩm đầu của chương trình
    this.renderSection('flashsaleGrid', p => p.discount, 4, 'flash');
    // Thương hiệu nổi bật
    this.renderSection('featuredBrandGrid', p => p.id >= 21 && p.id <= 28, 8, 'simple');
    this.initTabs();
    this.initShelves();
  }
};

document.addEventListener('DOMContentLoaded', () => ProductManager.init());
