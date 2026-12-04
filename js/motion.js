/**
 * OPTIFA - MOTION SYSTEM (js/motion.js)
 * Nạp sau cùng. File này chỉ bổ sung chuyển động: nếu thiếu hoặc lỗi, website vẫn hiển thị
 * và hoạt động đầy đủ. Kiểu dáng chuyển động nằm trong css/motion.css.
 */

const Motion = {
  EASE: 'cubic-bezier(0.22, 1, 0.36, 1)',
  reducedQuery: window.matchMedia('(prefers-reduced-motion: reduce)'),

  get enabled() {
    return !this.reducedQuery.matches && typeof Element.prototype.animate === 'function';
  },

  init() {
    // Mỗi nhóm tách riêng: một nhóm lỗi không kéo theo nhóm khác
    [
      this.initReveal, this.initHeader, this.initCommerce, this.initCollapse,
      this.initDetail, this.initQuantity, this.initDragScroll, this.initForms
    ].forEach(setup => {
      try {
        setup.call(this);
      } catch (error) {
        console.warn('Một nhóm hiệu ứng bị tắt:', error);
        this.finishAll();
      }
    });
  },

  inViewport(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > 0 && r.left < window.innerWidth && r.right > 0;
  },

  // Gắn lớp hiệu ứng ngắn hạn, diễn lại được nhiều lần
  replay(elements, className, duration = 700) {
    elements.forEach(el => {
      el.classList.remove(className);
      void el.offsetWidth;
      el.classList.add(className);
      clearTimeout(el[`timer_${className}`]);
      el[`timer_${className}`] = setTimeout(() => el.classList.remove(className), duration);
    });
  },

  /* ---------------------------------------------------------------- 1. Cuộn hiện dần */
  // [bộ chọn, kiểu]. Không chọn khối lồng nhau, không chọn ảnh lớn đầu trang (tránh làm chậm hiển thị)
  REVEAL: [
    ['main .section-head, main .section-heading, .center-heading, .center-intro, .page-title, .about-lead, .blog-heading, .blog-categories, .charity-block > h2, .quick-links > h2, .about-brands > .container > h2, .about-brands > .container > p, .about-brands > .container > .btn', 'up'],
    ['.flash-sale__head, .showcase__tabs, .promo-tabs, .brand-index, .brand-group, .detail-tabs, .genuine, .warranty-table, .policy-section-title, .policy-section-block > p, .policy-section-block > .bullet-list, .accordion-item, .quick-links > ul, .quick-links > p', 'up'],
    ['.product-grid > .product-card', 'up'],
    ['.coupon-list > .coupon-card, .usp-grid > li, .focus-grid > li, .service-grid > .service-card, .reel-strip > a, .lens-grid > .lens-card, .post-grid > .post-card, .project-grid > a, .brand-feature-grid > .brand-feature, .step-timeline > li, .timeline > li, .return-steps li, .exclusion-grid > li, .contact-channels > a', 'up'],
    ['.brand-grid > li, .about-brands__grid > li', 'zoom'],
    ['.brand-banners > a:first-child, .vision-item:first-child, .blog-featured > .post-card', 'left'],
    ['.brand-banners > a:last-child, .vision-item--right, .popular-post, .core-values__inner > img, .contact-info, .map-box', 'right'],
    ['.wide-banner', 'zoom'],
    ['.flash-sale__more, .showcase__more, .shelf-toolbar, .shelf-more', 'fade'],
    ['.newsletter-box', 'up'],
    // Khối có nút bấm, ô nhập chỉ mờ dần (không di chuyển) để không làm lệch thao tác
    ['.footer-grid, .core-values__inner > div, .detail-info-box, .detail-aside > .panel, .cart-aside, .contact-form, .store-finder', 'fade']
  ],

  KINDS: { up: 'rv--up', fade: 'rv--fade', left: 'rv--left', right: 'rv--right', zoom: 'rv--zoom' },

  // Khối do JavaScript dựng ra: chưa từng được vẽ nên hiện dần được mà không nháy
  RENDERED: '.product-grid, #blogFeatured, #blogPopular, #blogCharity, #blogGrid, #brandDirectory, .site-footer, .section-newsletter',

  SCROLLERS: '.flash-sale__grid, .coupon-list, .reel-strip, .gender-pills, .quickview-thumbs, .detail-thumbs-strip, .vto-strip, .vto-colors',

  initReveal() {
    this.pending = new Set();
    if (!this.enabled || !('IntersectionObserver' in window)) return;

    this.seen = new WeakSet();
    this.groups = new Map();
    this.painted = performance.getEntriesByName('first-contentful-paint').length > 0;
    this.observer = new IntersectionObserver(entries => this.onIntersect(entries), { rootMargin: '0px 0px -40px 0px' });

    // Lưới an toàn: khối đã bị cuộn lướt qua, hoặc đang nằm trong khung nhìn mà chưa được kích hoạt, thì cho hiện luôn
    const rescue = () => this.pending.forEach(el => {
      if (el.classList.contains('is-in')) return;
      const box = el.getBoundingClientRect();
      if (!box.height) return;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const passed = box.bottom <= 0;
      const missed = this.inViewport(el) && (atBottom || box.top < window.innerHeight - 60);
      if (passed || missed) this.finish(el);
    });
    setTimeout(rescue, 2500);
    let settle = null;
    window.addEventListener('scroll', () => {
      clearTimeout(settle);
      if (this.pending.size) settle = setTimeout(rescue, 300);
    }, { passive: true });
    document.addEventListener('focusin', event => {
      const hidden = event.target.closest('.rv');
      if (hidden) this.finish(hidden);
    });
    window.addEventListener('beforeprint', () => this.finishAll());
    this.reducedQuery.addEventListener('change', event => { if (event.matches) this.finishAll(); });

    this.scan(document.body, false);

    // Sản phẩm, bài viết dựng lại sau khi lọc hoặc chuyển trang cũng hiện dần (nhịp nhanh hơn)
    const main = document.getElementById('main');
    if (main) {
      new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
        if (node.nodeType === 1) this.scan(node, true);
      }))).observe(main, { childList: true, subtree: true });
    }
  },

  scan(root, late) {
    if (this.reducedQuery.matches) return;
    this.REVEAL.forEach(([selector, kind]) => {
      if (root.matches(selector)) this.register(root, kind, late);
      root.querySelectorAll(selector).forEach(el => this.register(el, kind, late));
    });
  },

  register(el, kind, late) {
    if (this.seen.has(el) || el.parentElement.closest('.rv')) return;
    this.seen.add(el);
    // Trang đã vẽ xong thì khối tĩnh đang nhìn thấy được giữ nguyên, tránh ẩn rồi hiện lại
    if (!late && this.painted && !el.closest(this.RENDERED) && this.inViewport(el)) return;

    el.classList.add('rv', this.KINDS[kind]);
    if (late) el.style.setProperty('--rv-dur', '380ms');
    this.pending.add(el);

    // Trong dải kéo ngang, cả nhóm hiện cùng lượt khi dải vào khung nhìn
    const parent = el.parentElement;
    if (parent.matches(this.SCROLLERS) && parent.scrollWidth > parent.clientWidth + 4) {
      if (!this.groups.has(parent)) this.groups.set(parent, []);
      this.groups.get(parent).push(el);
      this.observer.observe(parent);
    } else {
      this.observer.observe(el);
    }
  },

  onIntersect(entries) {
    const batch = [];
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      this.observer.unobserve(entry.target);
      const items = this.groups.get(entry.target) || [entry.target];
      this.groups.delete(entry.target);
      items.filter(el => this.pending.has(el)).forEach(el => {
        // Cuộn ngược lên khối đã lướt qua: hiện ngay, không diễn lại
        if (entry.boundingClientRect.top < 0) this.finish(el);
        else batch.push(el);
      });
    });

    batch
      .map(el => ({ el, box: el.getBoundingClientRect() }))
      .sort((a, b) => a.box.top - b.box.top || a.box.left - b.box.left)
      .forEach(({ el }, index) => {
        const step = el.classList.contains('rv--zoom') ? 45 : 70;
        this.play(el, Math.min(index, 8) * step);
      });
  },

  play(el, delay) {
    el.style.setProperty('--rv-delay', `${delay}ms`);
    el.rvEnd = event => { if (event.target === el) this.finish(el); };
    el.addEventListener('animationend', el.rvEnd);
    el.classList.add('is-in');
    // Dự phòng khi animationend không phát (khối bị ẩn giữa chừng)
    el.rvTimer = setTimeout(() => this.finish(el), delay + 1200);
  },

  // Trả khối về trạng thái tự nhiên để không còn lớp nào xung đột với hover
  finish(el) {
    clearTimeout(el.rvTimer);
    if (el.rvEnd) el.removeEventListener('animationend', el.rvEnd);
    el.classList.remove('rv', 'is-in', ...Object.values(this.KINDS));
    el.style.removeProperty('--rv-delay');
    el.style.removeProperty('--rv-dur');
    this.pending.delete(el);
    this.observer?.unobserve(el);
  },

  finishAll() {
    this.pending?.forEach(el => this.finish(el));
  },

  /* ---------------------------------------------------------------- 2. Header */
  initHeader() {
    const header = document.querySelector('.site-header');
    if (!header) return;
    const strip = document.querySelector('.promo-strip');
    const spacer = document.getElementById('headerStickySpacer');
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    let queued = false;
    let fullHeight = 0;
    let restoreTimer = null;

    const measureFullHeight = () => {
      if (!header.classList.contains('is-stuck')) {
        fullHeight = header.offsetHeight;
      }
      return fullHeight || header.offsetHeight;
    };

    const resetMobileSpacer = () => {
      if (spacer) {
        spacer.classList.remove('is-active');
        spacer.style.height = '';
      }
    };

    const update = () => {
      queued = false;
      const y = Math.max(0, window.scrollY || window.pageYOffset || 0);
      const stripH = strip?.offsetHeight || 0;

      if (!mobileQuery.matches) {
        resetMobileSpacer();
        header.classList.remove('is-restoring');
        header.classList.toggle('is-stuck', y > stripH + 4);
        return;
      }

      const isStuck = header.classList.contains('is-stuck');
      const enterY = stripH + 54;
      const exitY = Math.max(12, Math.round(stripH * 0.6));

      if (!isStuck && y > enterY) {
        const h = measureFullHeight();
        if (spacer) {
          spacer.style.height = `${h}px`;
          spacer.classList.add('is-active');
        }
        clearTimeout(restoreTimer);
        header.classList.remove('is-restoring');
        header.classList.add('is-stuck');
      } else if (isStuck && y <= exitY) {
        header.classList.remove('is-stuck');
        resetMobileSpacer();
        header.classList.add('is-restoring');
        clearTimeout(restoreTimer);
        restoreTimer = setTimeout(() => header.classList.remove('is-restoring'), 320);
        measureFullHeight();
      } else if (!isStuck) {
        measureFullHeight();
      }
    };

    const schedule = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    mobileQuery.addEventListener?.('change', update);
    update();

    if (strip && 'IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => strip.classList.toggle('is-offscreen', !entry.isIntersecting)).observe(strip);
    }
  },

  /* ---------------------------------------------------------------- 3. Giỏ hàng & yêu thích */
  initCommerce() {
    // Ghi nhớ nút vừa bấm trước khi các trình xử lý khác chạy
    document.addEventListener('click', event => { this.trigger = event.target.closest('button, a'); }, true);

    let count = Cart.getCount();
    window.addEventListener('cartUpdated', () => {
      const next = Cart.getCount();
      if (next !== count) this.replay(document.querySelectorAll('.cart-badge-count'), 'is-bump');
      count = next;
    });

    window.addEventListener('cartItemAdded', event => {
      if (event.detail.silent || !this.enabled) return;
      if (this.trigger?.matches('button')) this.replay([this.trigger], 'is-added', 1200);
      this.flyToCart(this.trigger);
    });

    window.addEventListener('wishlistUpdated', event => {
      const { id, added } = event.detail || {};
      this.replay(document.querySelectorAll('.wishlist-badge-count'), 'is-bump');
      if (added) this.replay(document.querySelectorAll(`[data-action="wishlist"][data-id="${id}"]`), 'is-pop');
    });
  },

  // Ảnh sản phẩm bay về biểu tượng giỏ để người mua thấy món hàng đã đi đâu
  flyToCart(trigger) {
    const scope = trigger?.closest('.product-card, .quickview-grid, #detailView');
    const image = scope?.querySelector('.img-main, .quickview-main-img, #detailMainImg');
    const target = [...document.querySelectorAll('[data-action="open-cart"]')].find(el => this.inViewport(el));
    if (!image || !target || !this.inViewport(image)) return;

    const from = image.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    // Ảnh lớn được thu về tối đa 220px trước khi bay cho gọn mắt
    const size = Math.min(from.width, from.height, 220);
    const ghost = document.createElement('img');
    ghost.src = image.currentSrc || image.src;
    ghost.alt = '';
    ghost.className = 'fly-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, {
      left: `${from.left + (from.width - size) / 2}px`,
      top: `${from.top + (from.height - size) / 2}px`,
      width: `${size}px`,
      height: `${size}px`
    });
    document.body.appendChild(ghost);

    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const end = 30 / size;
    const flight = ghost.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 0.95 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 70}px) scale(${(1 + end) / 2})`, opacity: 0.95, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${end})`, opacity: 0.25 }
    ], { duration: 700, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' });

    const land = () => {
      ghost.remove();
      this.replay([target], 'is-bump');
    };
    flight.onfinish = land;
    flight.oncancel = () => ghost.remove();
    // Tab chạy nền làm animation đứng yên: vẫn dọn bản sao
    setTimeout(() => ghost.remove(), 1600);
  },

  /* ---------------------------------------------------------------- 4. Đóng / mở chiều cao */
  COLLAPSIBLES: [
    ['.footer-col--collapsible > .footer-col-title', trigger => trigger.nextElementSibling],
    ['[data-accordion-trigger]', trigger => trigger.parentElement.querySelector('.accordion-body')],
    ['.mobile-nav-toggle', trigger => trigger.closest('.mobile-nav-item').querySelector('.mobile-sub-menu')],
    ['[data-filter-toggle]', trigger => trigger.closest('.filter-group').querySelector('.filter-group-body')]
  ],

  initCollapse() {
    // Đo ở pha capture (trước khi lớp đổi), diễn ở khung hình kế tiếp (sau khi đổi)
    document.addEventListener('click', event => {
      if (!this.enabled) return;
      for (const [selector, find] of this.COLLAPSIBLES) {
        const trigger = event.target.closest(selector);
        const panel = trigger && find(trigger);
        if (!panel) continue;
        panel.motionAnimation?.finish();
        const before = { height: panel.offsetHeight, display: getComputedStyle(panel).display };
        requestAnimationFrame(() => this.collapse(panel, before));
        return;
      }
    }, true);
  },

  collapse(panel, before) {
    const height = panel.offsetHeight;
    const opening = !before.height && height > 0;
    const closing = before.height > 0 && !height;
    if (!opening && !closing) return;

    if (closing) panel.style.display = before.display;
    panel.style.overflow = 'hidden';
    const style = getComputedStyle(panel);
    const shut = { height: '1px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 };
    const full = { height: `${height || before.height}px`, paddingTop: style.paddingTop, paddingBottom: style.paddingBottom, opacity: 1 };
    const animation = panel.animate(opening ? [shut, full] : [full, shut], { duration: opening ? 340 : 260, easing: opening ? this.EASE : 'cubic-bezier(0.45, 0, 0.2, 1)' });
    const restore = () => {
      panel.style.overflow = '';
      if (closing) panel.style.display = '';
      panel.motionAnimation = null;
    };
    panel.motionAnimation = animation;
    animation.onfinish = restore;
    animation.oncancel = restore;
  },

  /* ---------------------------------------------------------------- 5. Ảnh sản phẩm: chuyển & phóng to */
  initDetail() {
    // Ảnh đổi khi chọn ảnh nhỏ: hiện dần ngay lúc ảnh mới tải xong
    document.addEventListener('load', event => {
      const image = event.target;
      if (!image.matches?.('#detailMainImg, .quickview-main-img')) return;
      const strip = image.id ? document.getElementById('detailThumbsStrip') : null;
      const thumb = strip?.querySelector('.detail-thumb-item.active');
      if (thumb) {
        strip.scrollTo({
          left: thumb.offsetLeft - strip.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2,
          behavior: MV.scrollBehavior
        });
      }
      // Lần đầu là ảnh chính của trang / popup: hiện ngay
      if (!image.dataset.shown) {
        image.dataset.shown = 'true';
        return;
      }
      if (this.enabled) {
        image.animate([{ opacity: 0.15, scale: 0.97 }, { opacity: 1, scale: 1 }], { duration: 420, easing: this.EASE });
      }
    }, true);

    const box = document.querySelector('.detail-main-img-box');
    box?.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return;
      const r = box.getBoundingClientRect();
      box.style.setProperty('--zoom-x', `${(((event.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      box.style.setProperty('--zoom-y', `${(((event.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    });
  },

  /* ---------------------------------------------------------------- 6. Số lượng */
  initQuantity() {
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-qty-step], [data-cart-action="inc"], [data-cart-action="dec"]');
      if (!button || !this.enabled) return;
      const up = button.dataset.qtyStep === '1' || button.dataset.cartAction === 'inc';
      const stepper = button.closest('.qty-stepper');
      const id = button.dataset.id;
      requestAnimationFrame(() => {
        // Giỏ hàng dựng lại dòng sau mỗi lần đổi nên tìm lại theo mã sản phẩm
        const inputs = button.dataset.cartAction
          ? document.querySelectorAll(`.cart-item[data-id="${id}"] .qty-value, .cart-row[data-id="${id}"] .qty-value`)
          : [stepper.querySelector('.qty-value')];
        inputs.forEach(input => input.animate(
          [{ translate: `0 ${up ? 9 : -9}px`, opacity: 0 }, { translate: '0 0', opacity: 1 }],
          { duration: 260, easing: this.EASE }
        ));
      });
    });
  },

  /* ---------------------------------------------------------------- 7. Kéo ngang bằng chuột */
  initDragScroll() {
    let drag = null;
    let swallowClick = false;
    const scrollable = target => {
      const el = target.closest?.(this.SCROLLERS);
      return el && el.scrollWidth > el.clientWidth + 4 ? el : null;
    };

    document.addEventListener('pointerover', event => {
      if (event.pointerType !== 'mouse') return;
      const el = event.target.closest(this.SCROLLERS);
      el?.classList.toggle('is-draggable', el.scrollWidth > el.clientWidth + 4);
    });
    document.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      const el = scrollable(event.target);
      if (el) drag = { el, x: event.clientX, left: el.scrollLeft, moved: false };
    });
    document.addEventListener('pointermove', event => {
      if (!drag) return;
      const distance = event.clientX - drag.x;
      if (!drag.moved && Math.abs(distance) > 6) {
        drag.moved = true;
        drag.el.classList.add('is-dragging');
      }
      if (drag.moved) drag.el.scrollLeft = drag.left - distance;
    });
    const release = () => {
      if (!drag) return;
      if (drag.moved) {
        // Thả chuột sau khi kéo không được mở liên kết bên dưới
        swallowClick = true;
        setTimeout(() => { swallowClick = false; }, 0);
        drag.el.classList.remove('is-dragging');
      }
      drag = null;
    };
    document.addEventListener('pointerup', release);
    document.addEventListener('pointercancel', release);
    document.addEventListener('click', event => {
      if (!swallowClick) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);
    document.addEventListener('dragstart', event => { if (scrollable(event.target)) event.preventDefault(); });
  },

  /* ---------------------------------------------------------------- 8. Biểu mẫu */
  initForms() {
    document.addEventListener('invalid', event => this.replay([event.target], 'is-shake', 500), true);
    document.addEventListener('submit', event => {
      if (event.submitter) this.replay([event.submitter], 'is-added');
    }, true);
  }
};

document.addEventListener('DOMContentLoaded', () => Motion.init());
