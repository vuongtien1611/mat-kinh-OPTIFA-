/**
 * OPTIFA - CART MANAGER (js/cart.js)
 * Giỏ hàng cục bộ (localStorage), mã giảm giá, badge, drawer và thông báo.
 * Chỉ mô phỏng ở frontend: không gửi đơn hàng, không thanh toán thật.
 */

const Cart = {
  STORAGE_KEY: 'matviet_cart',
  COUPON_KEY: 'matviet_coupon',
  FREESHIP_FROM: 500000,

  COUPONS: {
    OPTIFA100K: { type: 'amount', value: 100000, min: 1500000, title: 'Giảm 100.000₫', desc: 'Giảm trực tiếp cho đơn hàng từ 1,500,000₫.' },
    OPTIFA200K: { type: 'amount', value: 200000, min: 3000000, title: 'Giảm 200.000₫', desc: 'Giảm trực tiếp cho đơn hàng từ 3,000,000₫.' },
    FREESHIP: { type: 'shipping', value: 0, min: 500000, title: 'Miễn phí vận chuyển', desc: 'Áp dụng cho đơn hàng từ 500,000₫.' }
  },

  read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      console.warn('Không đọc được dữ liệu đã lưu:', error);
      return fallback;
    }
  },

  write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn('Trình duyệt không cho phép lưu dữ liệu:', error);
      return false;
    }
  },

  findProduct(id) {
    return typeof PRODUCTS_DATA === 'undefined' ? null : PRODUCTS_DATA.find(p => p.id === id) || null;
  },

  // Dữ liệu sản phẩm là nguồn chuẩn: giá, tên, ảnh luôn lấy theo bản mới nhất
  getItems() {
    const stored = this.read(this.STORAGE_KEY, this.memory || []);
    if (!Array.isArray(stored)) return [];
    return stored
      .filter(item => item && Number.isFinite(item.id) && item.quantity > 0)
      .map(item => {
        const product = this.findProduct(item.id);
        if (!product) return typeof PRODUCTS_DATA === 'undefined' ? item : null;
        return {
          ...item,
          title: product.title,
          brand: product.brand,
          price: product.price,
          price_formatted: product.price_formatted,
          image: product.image_local,
          sku: product.sku,
          color: item.color || product.color || 'Tiêu chuẩn'
        };
      })
      .filter(Boolean);
  },

  saveItems(items) {
    this.memory = items;
    this.write(this.STORAGE_KEY, items);
    this.refresh();
  },

  refresh() {
    this.updateBadges();
    this.renderDrawer();
    window.dispatchEvent(new CustomEvent('cartUpdated'));
  },

  addItem(product, quantity = 1, selectedColor = null, options = {}) {
    if (!product || !product.id) return;
    const amount = Math.max(1, parseInt(quantity, 10) || 1);
    const items = this.getItems();
    const existing = items.find(item => item.id === product.id);

    if (existing) {
      existing.quantity = Math.min(99, existing.quantity + amount);
    } else {
      items.push({
        id: product.id,
        title: product.title,
        brand: product.brand,
        price: product.price,
        price_formatted: product.price_formatted,
        image: product.image_local,
        sku: product.sku,
        color: selectedColor || product.color || 'Tiêu chuẩn',
        quantity: amount
      });
    }

    this.saveItems(items);
    window.dispatchEvent(new CustomEvent('cartItemAdded', { detail: { id: product.id, silent: Boolean(options.silent) } }));
    if (!options.silent) this.showToast(`Đã thêm "${product.title}" vào giỏ hàng!`, 'success');
  },

  updateQuantity(productId, delta) {
    const items = this.getItems();
    const target = items.find(item => item.id === productId);
    if (!target) return;
    target.quantity = Math.min(99, target.quantity + delta);
    if (target.quantity <= 0) {
      this.removeItem(productId);
      return;
    }
    this.saveItems(items);
  },

  removeItem(productId) {
    this.saveItems(this.getItems().filter(item => item.id !== productId));
    this.showToast('Đã xóa sản phẩm khỏi giỏ hàng.', 'info');
  },

  clearCart() {
    this.write(this.COUPON_KEY, '');
    this.saveItems([]);
  },

  getCount() {
    return this.getItems().reduce((sum, item) => sum + item.quantity, 0);
  },

  getTotal() {
    return this.getItems().reduce((sum, item) => sum + item.price * item.quantity, 0);
  },

  applyCoupon(input) {
    const code = String(input || '').trim().toUpperCase();
    const coupon = this.COUPONS[code];
    if (!code) return { ok: false, message: 'Vui lòng nhập mã giảm giá.' };
    if (!coupon) return { ok: false, message: 'Mã giảm giá không hợp lệ hoặc đã hết hạn.' };
    const subtotal = this.getTotal();
    if (subtotal < coupon.min) {
      return { ok: false, message: `Mã ${code} áp dụng cho đơn hàng từ ${MV.money(coupon.min)}.` };
    }
    this.coupon = code;
    this.write(this.COUPON_KEY, code);
    this.refresh();
    return { ok: true, message: `Đã áp dụng mã ${code}: ${coupon.title}.` };
  },

  removeCoupon() {
    this.coupon = '';
    this.write(this.COUPON_KEY, '');
    this.refresh();
  },

  getSummary() {
    const subtotal = this.getTotal();
    const code = this.read(this.COUPON_KEY, this.coupon || '');
    const coupon = this.COUPONS[code] || null;
    const eligible = Boolean(coupon) && subtotal >= coupon.min;
    const discount = eligible && coupon.type === 'amount' ? Math.min(coupon.value, subtotal) : 0;
    return {
      subtotal,
      code: coupon ? code : '',
      eligible,
      discount,
      freeShipping: subtotal >= this.FREESHIP_FROM,
      total: subtotal - discount
    };
  },

  updateBadges() {
    const count = this.getCount();
    document.querySelectorAll('.cart-badge-count').forEach(el => {
      el.textContent = count > 99 ? '99+' : count;
      el.hidden = count === 0;
    });
  },

  itemImage(item) {
    return MV.asset(item.image);
  },

  renderDrawer() {
    const body = document.getElementById('cartDrawerBody');
    if (!body) return;

    const items = this.getItems();
    const summary = this.getSummary();
    const totalEl = document.getElementById('cartDrawerTotal');
    const notice = document.getElementById('cartShippingNotice');
    if (totalEl) totalEl.textContent = MV.money(summary.subtotal);
    if (notice) {
      notice.hidden = items.length === 0;
      notice.classList.toggle('is-success', summary.freeShipping);
      notice.textContent = summary.freeShipping
        ? 'Đơn hàng đủ điều kiện miễn phí vận chuyển.'
        : `Mua thêm ${MV.money(this.FREESHIP_FROM - summary.subtotal)} để được miễn phí vận chuyển.`;
    }

    if (items.length === 0) {
      body.innerHTML = `
        <div class="cart-empty-state">
          <i class="fa-solid fa-bag-shopping" aria-hidden="true"></i>
          <p class="cart-empty-title">Giỏ hàng của bạn đang trống</p>
          <p>Hãy khám phá các mẫu kính tại ${BUSINESS.brand}.</p>
          <a class="btn btn--navy" href="${MV.page('products')}">Tiếp tục mua hàng</a>
        </div>`;
      return;
    }

    body.innerHTML = items.map(item => {
      const detail = MV.page('product-detail', `?id=${item.id}`);
      return `
        <div class="cart-item" data-id="${item.id}">
          <a href="${detail}"><img src="${this.itemImage(item)}" alt="${MV.esc(item.title)}" class="cart-item-img"></a>
          <div class="cart-item-info">
            <a class="cart-item-title" href="${detail}">${MV.esc(item.title)}</a>
            <p class="cart-item-meta">Màu: ${MV.esc(item.color)}</p>
            <p class="cart-item-price">${MV.money(item.price * item.quantity)}</p>
            ${this.stepper(item)}
          </div>
          <button type="button" class="btn-remove-item" data-cart-action="remove" data-id="${item.id}" aria-label="Xóa ${MV.esc(item.title)}">
            <i class="fa-regular fa-trash-can"></i>
          </button>
        </div>`;
    }).join('');
  },

  stepper(item) {
    return `
      <div class="qty-stepper">
        <button type="button" class="qty-btn" data-cart-action="dec" data-id="${item.id}" aria-label="Giảm số lượng">−</button>
        <input type="text" class="qty-value" value="${item.quantity}" aria-label="Số lượng" readonly>
        <button type="button" class="qty-btn" data-cart-action="inc" data-id="${item.id}" aria-label="Tăng số lượng">+</button>
      </div>`;
  },

  setDrawer(open) {
    const overlay = document.getElementById('cartOverlay');
    const drawer = document.getElementById('cartDrawer');
    if (!overlay || !drawer) return;
    overlay.classList.toggle('active', open);
    drawer.classList.toggle('active', open);
    drawer.setAttribute('aria-hidden', String(!open));
    drawer.inert = !open;
    MV.lockScroll();
  },

  openDrawer() {
    this.renderDrawer();
    this.setDrawer(true);
    // Chỉ lúc vừa mở mới cho các dòng hàng hiện lần lượt (đổi số lượng không diễn lại)
    const drawer = document.getElementById('cartDrawer');
    drawer?.classList.add('is-entering');
    clearTimeout(this.enterTimer);
    this.enterTimer = setTimeout(() => drawer?.classList.remove('is-entering'), 900);
    document.getElementById('closeCartDrawer')?.focus({ preventScroll: true });
  },

  closeDrawer() {
    this.setDrawer(false);
  },

  showToast(message, type = 'success') {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      container.setAttribute('role', 'status');
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }

    const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}" aria-hidden="true"></i><span></span>`;
    toast.querySelector('span').textContent = message;

    container.appendChild(toast);
    while (container.children.length > 3) container.firstElementChild.remove();
    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  },

  init() {
    this.updateBadges();
    this.renderDrawer();

    document.addEventListener('click', event => {
      const opener = event.target.closest('[data-action="open-cart"]');
      if (opener) {
        event.preventDefault();
        this.openDrawer();
        return;
      }
      if (event.target.closest('#cartOverlay, #closeCartDrawer')) {
        this.closeDrawer();
        return;
      }
      const button = event.target.closest('[data-cart-action]');
      if (!button) return;
      const id = Number(button.dataset.id);
      if (button.dataset.cartAction === 'inc') this.updateQuantity(id, 1);
      if (button.dataset.cartAction === 'dec') this.updateQuantity(id, -1);
      if (button.dataset.cartAction === 'remove') this.removeItem(id);
    });

    // Đồng bộ khi giỏ hàng đổi ở tab khác
    window.addEventListener('storage', event => {
      if (event.key === this.STORAGE_KEY || event.key === this.COUPON_KEY) this.refresh();
    });
  }
};

document.addEventListener('DOMContentLoaded', () => Cart.init());
