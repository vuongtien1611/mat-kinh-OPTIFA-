/**
 * OPTIFA - HERO SLIDER (js/slider.js)
 * Banner chính: tự động chuyển, nút điều hướng, chấm chỉ mục, vuốt trên cảm ứng.
 */

class HeroSlider {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    if (!this.container) return;

    this.track = this.container.querySelector('.slider-track');
    this.slides = [...this.container.querySelectorAll('.slide-item')];
    this.prevBtn = this.container.querySelector('.slider-nav-prev');
    this.nextBtn = this.container.querySelector('.slider-nav-next');
    this.dotsContainer = this.container.querySelector('.slider-dots');

    this.currentIndex = 0;
    this.totalSlides = this.slides.length;
    this.intervalId = null;
    this.autoPlayDelay = 5000;
    this.hovered = false;
    this.offscreen = false;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.init();
  }

  init() {
    if (!this.track || this.totalSlides === 0) return;

    if (this.dotsContainer) {
      this.dotsContainer.innerHTML = '';
      this.slides.forEach((slide, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'slider-dot';
        dot.setAttribute('aria-label', `Chuyển đến banner ${i + 1}`);
        dot.addEventListener('click', () => {
          this.goToSlide(i);
          this.startAutoPlay();
        });
        this.dotsContainer.appendChild(dot);
      });
    }

    this.prevBtn?.addEventListener('click', () => { this.prev(); this.startAutoPlay(); });
    this.nextBtn?.addEventListener('click', () => { this.next(); this.startAutoPlay(); });

    // Tạm dừng khi rê chuột, khi đang dùng bàn phím hoặc khi tab bị ẩn
    // Chỉ tính chuột thật: chạm trên cảm ứng không được làm banner đứng yên
    this.container.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse') return;
      this.hovered = true;
      this.stopAutoPlay();
    });
    this.container.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'mouse') return;
      this.hovered = false;
      this.startAutoPlay();
    });
    this.container.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) this.stopAutoPlay(); });
    this.container.addEventListener('focusout', () => this.startAutoPlay());
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stopAutoPlay() : this.startAutoPlay()));

    let startX = 0;
    let swiped = false;
    this.container.addEventListener('touchstart', e => {
      startX = e.touches[0].clientX;
      swiped = false;
      this.stopAutoPlay();
    }, { passive: true });
    this.container.addEventListener('touchend', e => {
      const distance = e.changedTouches[0].clientX - startX;
      if (Math.abs(distance) > 45) {
        swiped = true;
        if (distance < 0) this.next();
        else this.prev();
      }
      this.hovered = false;
      this.startAutoPlay();
    }, { passive: true });
    // Vuốt không được kích hoạt liên kết của banner
    this.container.addEventListener('click', e => {
      if (swiped && e.target.closest('.slide-item')) e.preventDefault();
      swiped = false;
    });

    // Banner khuất khỏi màn hình thì ngừng tự chuyển
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        const offscreen = !entry.isIntersecting;
        if (offscreen === this.offscreen) return;
        this.offscreen = offscreen;
        if (offscreen) this.stopAutoPlay();
        else this.startAutoPlay();
      }, { threshold: 0.2 }).observe(this.container);
    }

    this.container.style.setProperty('--autoplay', `${this.autoPlayDelay}ms`);
    this.goToSlide(0);
    this.container.classList.add('is-ready');
    this.startAutoPlay();
  }

  goToSlide(index) {
    const previous = this.currentIndex;
    this.currentIndex = (index + this.totalSlides) % this.totalSlides;
    this.slides.forEach((slide, i) => {
      const active = i === this.currentIndex;
      slide.classList.toggle('is-active', active);
      slide.classList.toggle('is-prev', i === previous && !active);
      slide.inert = !active;
    });
    // Tải trước ảnh kế tiếp để lúc chuyển không bị trống
    [this.currentIndex, this.currentIndex + 1].forEach(i => {
      const image = this.slides[i % this.totalSlides].querySelector('img');
      if (image) image.loading = 'eager';
    });
    this.dotsContainer?.querySelectorAll('.slider-dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === this.currentIndex);
      dot.setAttribute('aria-current', String(i === this.currentIndex));
    });
  }

  next() {
    this.goToSlide(this.currentIndex + 1);
  }

  prev() {
    this.goToSlide(this.currentIndex - 1);
  }

  startAutoPlay() {
    this.stopAutoPlay();
    if (this.reducedMotion || this.hovered || this.offscreen || document.hidden || this.totalSlides < 2) return;
    this.intervalId = setInterval(() => this.next(), this.autoPlayDelay);
    void this.container.offsetWidth; // chạy lại vạch tiến độ từ đầu
    this.container.classList.add('is-playing');
  }

  stopAutoPlay() {
    clearInterval(this.intervalId);
    this.intervalId = null;
    this.container.classList.remove('is-playing');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.heroSlider = new HeroSlider('heroSlider');
});
