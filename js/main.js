/**
 * OPTIFA - MAIN CORE JAVASCRIPT (js/main.js)
 * Menu, tìm kiếm nhanh, đồng hồ đếm ngược, lên đầu trang, bản tin, mã giảm giá, accordion.
 */

const HOT_KEYWORDS = ['AMO', 'Oakley', 'Cartier', 'Gọng kính nữ', 'Kính mát nữ', 'Kính mát nam', 'Ray-Ban', 'Prada', 'Bolon', 'Molsion'];

document.addEventListener('DOMContentLoaded', () => {
  initMegaMenu();
  initMobileDrawer();
  initLiveSearch();
  initCountdowns();
  initBackToTop();
  initNewsletter();
  initCouponButtons();
  initAccordions();
  initAccountButtons();
  initEscapeKey();
});

// 1. Mega menu: rê chuột / bàn phím dùng CSS; màn hình cảm ứng chạm lần đầu để mở
function initMegaMenu() {
  const items = [...document.querySelectorAll('.nav-item.has-mega')];
  const closeAll = except => items.forEach(item => { if (item !== except) item.classList.remove('is-open'); });

  items.forEach(item => {
    item.querySelector('.nav-link').addEventListener('click', event => {
      if (window.matchMedia('(hover: none)').matches && !item.classList.contains('is-open')) {
        event.preventDefault();
        closeAll(item);
        item.classList.add('is-open');
      }
    });
  });

  document.addEventListener('click', event => {
    if (!event.target.closest('.nav-item.has-mega')) closeAll();
  });
}

// 2. Mobile Drawer Navigation
function setMobileDrawer(open) {
  const drawer = document.getElementById('mobileDrawer');
  const overlay = document.getElementById('mobileDrawerOverlay');
  const opener = document.getElementById('openMobileMenu');
  if (!drawer || !overlay) return;
  drawer.classList.toggle('active', open);
  overlay.classList.toggle('active', open);
  drawer.setAttribute('aria-hidden', String(!open));
  drawer.inert = !open;
  opener?.setAttribute('aria-expanded', String(open));
  MV.lockScroll();
}

function initMobileDrawer() {
  document.getElementById('openMobileMenu')?.addEventListener('click', () => {
    setMobileDrawer(true);
    document.getElementById('closeMobileMenu')?.focus({ preventScroll: true });
  });
  document.getElementById('closeMobileMenu')?.addEventListener('click', () => setMobileDrawer(false));
  document.getElementById('mobileDrawerOverlay')?.addEventListener('click', () => setMobileDrawer(false));

  document.querySelectorAll('.mobile-nav-toggle').forEach(toggle => {
    toggle.addEventListener('click', () => {
      const parent = toggle.closest('.mobile-nav-item');
      const open = parent.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.querySelector('i').className = `fa-solid ${open ? 'fa-minus' : 'fa-plus'}`;
    });
  });

  // Chuyển sang giao diện desktop thì đóng ngăn kéo
  window.matchMedia('(min-width: 992px)').addEventListener('change', e => { if (e.matches) setMobileDrawer(false); });
}

// 3. Live Search & Hot Suggestions
function initLiveSearch() {
  const input = document.getElementById('headerSearchInput');
  const form = document.getElementById('headerSearchForm');
  const dropdown = document.getElementById('searchSuggestionsDropdown');
  if (!input || !form || !dropdown) return;

  const current = new URLSearchParams(window.location.search).get('q');
  if (current) input.value = current;

  const open = () => {
    renderSearchSuggestions(input.value.trim(), dropdown);
    dropdown.classList.add('active');
  };
  const close = () => dropdown.classList.remove('active');

  input.addEventListener('focus', open);
  let timer = null;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(open, 180);
  });

  document.addEventListener('click', event => {
    if (!event.target.closest('.header-search')) close();
  });
  form.parentElement.addEventListener('focusout', event => {
    if (event.relatedTarget && !form.parentElement.contains(event.relatedTarget)) close();
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') { close(); input.blur(); }
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const q = input.value.trim();
    if (q) window.location.href = MV.products({ q });
    else input.focus();
  });
}

function renderSearchSuggestions(query, dropdown) {
  if (!query) {
    dropdown.innerHTML = `
      <p class="suggest-heading">Tìm kiếm nhiều nhất</p>
      <ul class="suggest-keywords">
        ${HOT_KEYWORDS.map(k => `<li><a href="${MV.products({ q: k })}">${MV.esc(k)}</a></li>`).join('')}
      </ul>`;
    return;
  }

  if (typeof PRODUCTS_DATA === 'undefined') return;
  const matched = searchProducts(PRODUCTS_DATA, query);

  if (matched.length === 0) {
    dropdown.innerHTML = `<p class="suggest-empty">Không tìm thấy sản phẩm cho “<strong>${MV.esc(query)}</strong>”</p>`;
    return;
  }

  dropdown.innerHTML = `
    <p class="suggest-heading">Gợi ý sản phẩm (${matched.length})</p>
    <ul class="suggest-products">
      ${matched.slice(0, 5).map(p => `
        <li>
          <a href="${MV.page('product-detail', `?id=${p.id}`)}">
            <img src="${MV.asset(p.image_local)}" alt="" width="52" height="52">
            <span class="suggest-title">${MV.esc(p.title)}</span>
            <span class="suggest-price">${p.price_formatted}</span>
          </a>
        </li>`).join('')}
    </ul>
    <a class="suggest-all" href="${MV.products({ q: query })}">Xem tất cả kết quả <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>`;
}

// Mọi từ khóa phải xuất hiện, không phân biệt dấu và dấu gạch (Ray-Ban = rayban)
function searchProducts(list, query) {
  const squash = s => MV.fold(s).replace(/[-_.]/g, '');
  const words = squash(query).split(/\s+/).filter(Boolean);
  return list.filter(p => {
    const text = squash([p.title, p.brand, p.sku, p.category, p.gender, p.shape, p.material].join(' '));
    return words.every(word => text.includes(word));
  });
}

// 4. Countdown (giảm sốc: hết ngày; trang khuyến mãi: hết tháng)
function initCountdowns() {
  document.querySelectorAll('[data-countdown]').forEach(box => {
    const mode = box.dataset.countdown;
    const target = () => {
      const now = new Date();
      return mode === 'month'
        ? new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)
        : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    };
    const set = (unit, value) => {
      const el = box.querySelector(`[data-unit="${unit}"]`);
      if (el) el.textContent = String(value).padStart(2, '0');
    };
    const tick = () => {
      const diff = Math.max(0, target() - new Date());
      set('days', Math.floor(diff / 86400000));
      set('hours', Math.floor(diff / 3600000) % 24);
      set('minutes', Math.floor(diff / 60000) % 60);
      set('seconds', Math.floor(diff / 1000) % 60);
    };
    tick();
    setInterval(tick, 1000);
  });
}

// 5. Back to Top Button
function initBackToTop() {
  const btn = document.getElementById('backToTopBtn');
  if (!btn) return;
  const toggle = () => btn.classList.toggle('active', window.scrollY > 400);
  window.addEventListener('scroll', toggle, { passive: true });
  toggle();
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: MV.scrollBehavior }));
}

// 6. Newsletter Subscription Form (mô phỏng, không gửi dữ liệu đi)
function initNewsletter() {
  const form = document.getElementById('newsletterForm');
  if (!form) return;
  form.addEventListener('submit', event => {
    event.preventDefault();
    const input = form.querySelector('input[type="email"]');
    Cart.showToast(`Đã ghi nhận đăng ký cho ${input.value} (bản demo, không gửi email).`, 'success');
    form.reset();
  });
}

// 7. Nút lấy / sao chép mã giảm giá
function initCouponButtons() {
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-copy-code]');
    if (!button) return;
    const code = button.dataset.copyCode;
    try {
      await navigator.clipboard.writeText(code);
      Cart.showToast(`Đã sao chép mã ${code}. Dán mã tại trang giỏ hàng.`, 'success');
    } catch {
      Cart.showToast(`Mã của bạn: ${code}. Hãy nhập tại trang giỏ hàng.`, 'info');
    }
  });
}

// 8. Cột footer trên mobile, kênh mạng xã hội và câu hỏi thường gặp
function initAccordions() {
  document.addEventListener('click', event => {
    const socialBtn = event.target.closest('[data-social-pending]');
    if (socialBtn) {
      const channel = socialBtn.dataset.socialPending;
      Cart.showToast(`Kênh ${channel} chính thức của ${BUSINESS.brand} đang được cập nhật.`, 'info');
      return;
    }

    const trigger = event.target.closest('.footer-col--collapsible > .footer-col-title, [data-accordion-trigger]');
    if (!trigger) return;
    const open = trigger.parentElement.classList.toggle('is-open');
    trigger.setAttribute('aria-expanded', String(open));
  });
}

// 9. Tài khoản: dự án chưa có backend nên chỉ giải thích rõ, không thu thập thông tin đăng nhập
function initAccountButtons() {
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-action="account"]');
    if (!button) return;
    openInfoModal(button.dataset.mode, `
      <p>Website ${BUSINESS.brand} hiện chưa có hệ thống tài khoản nên <strong>không đăng nhập hay lưu mật khẩu</strong>.</p>
      <p>Giỏ hàng và danh sách yêu thích vẫn được lưu ngay trên trình duyệt của bạn.</p>
      <div class="info-modal__actions">
        <a class="btn btn--navy" href="${MV.products({ wishlist: '1' })}">Xem yêu thích</a>
        <a class="btn btn--outline" href="${MV.page('cart')}">Xem giỏ hàng</a>
      </div>`);
  });
}

// body là HTML tĩnh do mã của dự án tạo ra; dữ liệu người dùng phải được MV.esc trước
function openInfoModal(title, body) {
  document.getElementById('infoModalTitle').textContent = title;
  document.getElementById('infoModalBody').innerHTML = body;
  ProductManager.setModal('infoModal', true);
}

function initEscapeKey() {
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    document.querySelectorAll('.modal-overlay.active').forEach(m => ProductManager.setModal(m.id, false));
    Cart.closeDrawer();
    setMobileDrawer(false);
    document.querySelectorAll('.nav-item.is-open').forEach(item => item.classList.remove('is-open'));
    window.dispatchEvent(new CustomEvent('closeOverlays'));
  });
}
