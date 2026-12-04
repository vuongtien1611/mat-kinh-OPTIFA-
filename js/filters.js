/**
 * OPTIFA - FILTERS & CATALOG CONTROLLER (js/filters.js)
 * Bộ lọc đa tiêu chí, sắp xếp, phân trang và đồng bộ URL query.
 */

const CatalogFilter = {
  CATEGORIES: {
    'gong-kinh': {
      value: 'Gọng kính', title: 'Gọng kính', crumb: 'Gọng kính',
      banner: 'https://file.hstatic.net/200000689681/collection/1920_x_580_kinh_mat_copy_495a73f8e1e64c3191a4cdc3c459dc51_2048x2048.png',
      ratio: '1296 / 391'
    },
    'kinh-mat': {
      value: 'Kính mát', title: 'Kính râm', crumb: 'Kính mát',
      banner: 'assets/banners/optifa/collection-kinh-mat.jpg',
      ratio: '1296 / 244'
    },
    'trong-kinh': { value: null, title: 'Tròng kính', crumb: 'Tròng kính' }
  },

  GROUPS: [
    { key: 'categories', field: 'category', param: 'type', label: 'Loại sản phẩm' },
    { key: 'genders', field: 'gender', param: 'gender', label: 'Giới tính', order: ['Unisex', 'Nam', 'Nữ', 'Trẻ em'] },
    { key: 'prices', param: 'price', label: 'Theo giá' },
    { key: 'brands', field: 'brand', param: 'brand', label: 'Theo thương hiệu' },
    { key: 'shapes', field: 'shape', param: 'shape', label: 'Kiểu dáng' },
    { key: 'frameTypes', field: 'frame_type', param: 'frame', label: 'Loại gọng' },
    { key: 'materials', field: 'material', param: 'material', label: 'Chất liệu gọng' },
    { key: 'origins', field: 'origin', param: 'origin', label: 'Xuất xứ', collapsed: true }
  ],

  VISIBLE_OPTIONS: 5,

  state: {
    category: 'all',
    categories: [],
    genders: [],
    prices: [],
    brands: [],
    shapes: [],
    frameTypes: [],
    materials: [],
    origins: [],
    minPrice: null,
    maxPrice: null,
    sale: false,
    wishlist: false,
    collection: '',
    sortBy: 'default',
    currentPage: 1,
    pageSize: 20,
    searchQuery: ''
  },

  init() {
    this.grid = document.getElementById('catalogProductsGrid');
    if (!this.grid || typeof PRODUCTS_DATA === 'undefined') return;
    this.collapsed = new Set(this.GROUPS.filter(g => g.collapsed).map(g => g.key));
    this.expanded = new Set();
    this.parseUrlParams();
    // Lưới 3 cột (768-1199px) hiển thị 18 sản phẩm để hàng cuối đầy đủ
    const threeColumns = window.matchMedia('(min-width: 768px) and (max-width: 1199px)');
    const setPageSize = () => { this.state.pageSize = threeColumns.matches ? 18 : 20; };
    setPageSize();
    threeColumns.addEventListener('change', () => { setPageSize(); this.state.currentPage = 1; this.applyFilters(); });
    this.renderHeading();
    this.setupEventListeners();
    this.renderFilterOptions();
    this.applyFilters({ updateUrl: false });
  },

  parseUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const s = this.state;
    if (this.CATEGORIES[params.get('cat')]) s.category = params.get('cat');
    this.GROUPS.forEach(group => {
      const raw = params.getAll(group.param).flatMap(v => v.split('|')).filter(Boolean);
      // Khớp không phân biệt hoa thường/dấu gạch: brand=rayban vẫn ra Ray-Ban
      s[group.key] = raw.map(v => this.canonical(group, v));
    });
    s.searchQuery = (params.get('q') || '').trim();
    s.sale = params.get('sale') === '1';
    s.wishlist = params.get('wishlist') === '1';
    s.collection = ['new', 'online'].includes(params.get('collection')) ? params.get('collection') : '';
    const number = key => (params.get(key) && Number.isFinite(Number(params.get(key))) ? Number(params.get(key)) : null);
    s.minPrice = number('min');
    s.maxPrice = number('max');
    if (['price-asc', 'price-desc', 'name-asc', 'name-desc', 'discount'].includes(params.get('sort'))) s.sortBy = params.get('sort');
    s.currentPage = Math.max(1, parseInt(params.get('page'), 10) || 1);
  },

  canonical(group, value) {
    if (!group.field) return value;
    const squash = v => MV.fold(v).replace(/[^a-z0-9]/g, '');
    const hit = PRODUCTS_DATA.find(p => squash(p[group.field]) === squash(value));
    return hit ? hit[group.field] : value;
  },

  renderHeading() {
    const s = this.state;
    const config = this.CATEGORIES[s.category];
    let title = config ? config.title : 'Tất cả sản phẩm';
    if (s.wishlist) title = 'Sản phẩm yêu thích';
    else if (s.searchQuery) title = `Kết quả tìm kiếm “${s.searchQuery}”`;
    else if (s.sale) title = 'Sản phẩm đang giảm giá';
    else if (s.collection === 'new') title = 'Sản phẩm mới về';
    else if (s.collection === 'online') title = 'Độc quyền online';
    else if (!config && s.brands.length === 1) title = `Kính ${s.brands[0]}`;

    document.getElementById('catalogTitle').textContent = title;
    document.getElementById('catalogCrumb').textContent = config && !s.wishlist ? config.crumb : title;
    document.title = `${title} | ${BUSINESS.brand}`;

    const banner = document.getElementById('catalogBanner');
    const showBanner = !s.wishlist && !s.searchQuery;
    const image = MV.asset(config?.banner || 'assets/banners/optifa/collection-san-pham.jpg');
    if (banner) {
      banner.hidden = !showBanner || s.category === 'trong-kinh';
      if (!banner.hidden) {
        banner.style.setProperty('--banner-ratio', config?.ratio || this.CATEGORIES['kinh-mat'].ratio);
        banner.querySelector('img').src = image;
        banner.querySelector('img').alt = title;
      }
    }

    const lens = s.category === 'trong-kinh';
    document.getElementById('lensLanding').hidden = !lens;
    document.getElementById('catalogLayout').hidden = lens;
  },

  setupEventListeners() {
    const sidebar = document.getElementById('filterSidebar');

    const sort = document.getElementById('catalogSort');
    sort.value = this.state.sortBy;
    sort.addEventListener('change', e => {
      this.state.sortBy = e.target.value;
      this.state.currentPage = 1;
      this.applyFilters();
    });

    const min = document.getElementById('priceMin');
    const max = document.getElementById('priceMax');
    min.value = this.state.minPrice ?? '';
    max.value = this.state.maxPrice ?? '';
    const applyPrice = () => {
      let low = min.value === '' ? null : Math.max(0, Number(min.value));
      let high = max.value === '' ? null : Math.max(0, Number(max.value));
      if (low !== null && high !== null && low > high) {
        [low, high] = [high, low];
        min.value = low;
        max.value = high;
      }
      this.state.minPrice = low;
      this.state.maxPrice = high;
      this.state.currentPage = 1;
      this.applyFilters();
    };
    document.getElementById('applyPriceBtn').addEventListener('click', applyPrice);
    [min, max].forEach(input => input.addEventListener('keydown', e => { if (e.key === 'Enter') applyPrice(); }));

    sidebar.addEventListener('change', event => {
      const box = event.target.closest('input[data-filter]');
      if (box) this.toggleFilterItem(box.dataset.filter, box.value);
    });

    sidebar.addEventListener('click', event => {
      const title = event.target.closest('[data-filter-toggle]');
      if (title) {
        const key = title.dataset.filterToggle;
        const group = title.closest('.filter-group');
        const collapsed = group.classList.toggle('is-collapsed');
        title.setAttribute('aria-expanded', String(!collapsed));
        if (collapsed) this.collapsed.add(key);
        else this.collapsed.delete(key);
      }
      const more = event.target.closest('[data-filter-more]');
      if (more) {
        const key = more.dataset.filterMore;
        if (this.expanded.has(key)) this.expanded.delete(key);
        else this.expanded.add(key);
        this.renderFilterOptions();
      }
    });

    document.addEventListener('click', event => {
      if (event.target.closest('[data-clear-filters]')) this.resetFilters();
      const chip = event.target.closest('[data-remove-filter]');
      if (chip) this.removeChip(chip.dataset.removeFilter, chip.dataset.value);
      const page = event.target.closest('[data-page]');
      if (page && page.closest('#catalogPagination')) this.goToPage(Number(page.dataset.page));
    });

    const setSheet = open => {
      sidebar.classList.toggle('mobile-open', open);
      document.getElementById('filterOverlay').classList.toggle('active', open);
      document.getElementById('toggleMobileFilter').setAttribute('aria-expanded', String(open));
      MV.lockScroll();
    };
    document.getElementById('toggleMobileFilter').addEventListener('click', () => setSheet(true));
    document.querySelectorAll('[data-close-filter]').forEach(el => el.addEventListener('click', () => setSheet(false)));
    window.addEventListener('closeOverlays', () => setSheet(false));
    window.matchMedia('(min-width: 992px)').addEventListener('change', e => { if (e.matches) setSheet(false); });

    window.addEventListener('wishlistUpdated', () => { if (this.state.wishlist) this.applyFilters({ updateUrl: false }); });
  },

  // Tập sản phẩm theo trang đang xem (danh mục, tìm kiếm...), trước khi tích bộ lọc
  baseProducts() {
    const s = this.state;
    const config = this.CATEGORIES[s.category];
    const wished = s.wishlist ? ProductManager.getWishlist() : null;
    let list = PRODUCTS_DATA.filter(p => {
      if (config?.value && p.category !== config.value) return false;
      if (wished && !wished.includes(p.id)) return false;
      if (s.sale && !p.discount) return false;
      if (s.collection && p.badge !== s.collection.toUpperCase()) return false;
      return true;
    });
    if (s.searchQuery) list = searchProducts(list, s.searchQuery);
    return list;
  },

  priceMatch(price, band) {
    const [min, max] = band.split('-').map(Number);
    return price >= min && price < max;
  },

  matches(product, skipKey) {
    const s = this.state;
    for (const group of this.GROUPS) {
      const selected = s[group.key];
      if (group.key === skipKey || !selected.length) continue;
      if (group.key === 'prices') {
        if (!selected.some(band => this.priceMatch(product.price, band))) return false;
      } else if (!selected.includes(product[group.field])) {
        return false;
      }
    }
    if (s.minPrice !== null && product.price < s.minPrice) return false;
    if (s.maxPrice !== null && product.price > s.maxPrice) return false;
    return true;
  },

  renderFilterOptions() {
    const base = this.baseProducts();
    const container = document.getElementById('filterGroups');

    container.innerHTML = this.GROUPS.map(group => {
      if (group.key === 'categories' && this.state.category !== 'all') return '';
      const selected = this.state[group.key];
      // Số lượng tính theo các nhóm lọc khác đang chọn
      const pool = base.filter(p => this.matches(p, group.key));
      let options;

      if (group.key === 'prices') {
        options = Object.entries(ProductManager.PRICE_BANDS)
          .map(([value, label]) => [value, label, pool.filter(p => this.priceMatch(p.price, value)).length]);
      } else {
        const values = [...new Set([...base.map(p => p[group.field]), ...selected].filter(Boolean))];
        const count = value => pool.filter(p => p[group.field] === value).length;
        options = values.map(value => [value, value, count(value)]);
        if (group.order) options.sort((a, b) => group.order.indexOf(a[0]) - group.order.indexOf(b[0]));
        else options.sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1], 'vi'));
      }
      if (!options.length) return '';

      const expanded = this.expanded.has(group.key);
      const limit = group.key === 'prices' ? options.length : this.VISIBLE_OPTIONS;
      const visible = expanded ? options : options.filter((o, i) => i < limit || selected.includes(o[0]));
      const collapsed = this.collapsed.has(group.key) && !selected.length;

      return `
        <div class="filter-group${collapsed ? ' is-collapsed' : ''}">
          <button type="button" class="filter-group-title" data-filter-toggle="${group.key}" aria-expanded="${!collapsed}">
            <span>${group.label}</span><i class="fa-solid fa-minus" aria-hidden="true"></i>
          </button>
          <div class="filter-group-body">
            <div class="filter-options">
              ${visible.map(([value, label, count]) => `
                <label class="filter-checkbox-label${count === 0 && !selected.includes(value) ? ' is-empty' : ''}">
                  <input type="checkbox" data-filter="${group.key}" value="${MV.esc(value)}" ${selected.includes(value) ? 'checked' : ''}>
                  <span>${MV.esc(label)}</span>
                  <span class="filter-count">(${count})</span>
                </label>`).join('')}
            </div>
            ${options.length > limit ? `<button type="button" class="filter-more" data-filter-more="${group.key}">${expanded ? 'Thu gọn' : 'Xem thêm'}</button>` : ''}
          </div>
        </div>`;
    }).join('');
  },

  toggleFilterItem(stateProp, value) {
    const list = this.state[stateProp];
    const index = list.indexOf(value);
    if (index > -1) list.splice(index, 1);
    else list.push(value);
    this.state.currentPage = 1;
    this.applyFilters();
  },

  removeChip(key, value) {
    const s = this.state;
    if (key === 'q') {
      s.searchQuery = '';
      const search = document.getElementById('headerSearchInput');
      if (search) search.value = '';
    }
    else if (key === 'sale') s.sale = false;
    else if (key === 'collection') s.collection = '';
    else if (key === 'wishlist') s.wishlist = false;
    else if (key === 'range') {
      s.minPrice = s.maxPrice = null;
      document.getElementById('priceMin').value = '';
      document.getElementById('priceMax').value = '';
    } else {
      s[key] = s[key].filter(v => v !== value);
    }
    if (['q', 'sale', 'collection', 'wishlist'].includes(key)) this.renderHeading();
    s.currentPage = 1;
    this.applyFilters();
  },

  resetFilters() {
    const s = this.state;
    this.GROUPS.forEach(group => { s[group.key] = []; });
    s.minPrice = s.maxPrice = null;
    s.searchQuery = '';
    s.sale = s.wishlist = false;
    s.collection = '';
    s.currentPage = 1;
    document.getElementById('priceMin').value = '';
    document.getElementById('priceMax').value = '';
    const search = document.getElementById('headerSearchInput');
    if (search) search.value = '';
    this.renderHeading();
    this.applyFilters();
  },

  applyFilters({ updateUrl = true } = {}) {
    const results = this.baseProducts().filter(p => this.matches(p));
    const s = this.state;

    const sorters = {
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      'name-asc': (a, b) => a.title.localeCompare(b.title, 'vi'),
      'name-desc': (a, b) => b.title.localeCompare(a.title, 'vi'),
      discount: (a, b) => (parseInt(a.discount, 10) || 0) - (parseInt(b.discount, 10) || 0)
    };
    if (sorters[s.sortBy]) results.sort(sorters[s.sortBy]);

    const totalPages = Math.max(1, Math.ceil(results.length / s.pageSize));
    s.currentPage = Math.min(s.currentPage, totalPages);

    this.renderFilterOptions();
    this.renderActiveFilterBadges();
    this.renderResults(results);
    this.renderPagination(totalPages);
    if (updateUrl) this.syncUrl();
  },

  syncUrl() {
    const s = this.state;
    const params = new URLSearchParams();
    if (s.category !== 'all') params.set('cat', s.category);
    if (s.searchQuery) params.set('q', s.searchQuery);
    this.GROUPS.forEach(group => { if (s[group.key].length) params.set(group.param, s[group.key].join('|')); });
    if (s.minPrice !== null) params.set('min', s.minPrice);
    if (s.maxPrice !== null) params.set('max', s.maxPrice);
    if (s.sale) params.set('sale', '1');
    if (s.wishlist) params.set('wishlist', '1');
    if (s.collection) params.set('collection', s.collection);
    if (s.sortBy !== 'default') params.set('sort', s.sortBy);
    if (s.currentPage > 1) params.set('page', s.currentPage);
    const query = params.toString();
    try {
      window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
    } catch (error) {
      // Một số trình duyệt chặn replaceState khi mở trực tiếp bằng file://
      console.warn(error);
    }
  },

  renderActiveFilterBadges() {
    const container = document.getElementById('activeFiltersBar');
    const s = this.state;
    const chips = [];
    if (s.searchQuery) chips.push(['q', '', `Tìm: “${s.searchQuery}”`]);
    if (s.sale) chips.push(['sale', '', 'Đang giảm giá']);
    if (s.wishlist) chips.push(['wishlist', '', 'Yêu thích']);
    if (s.collection) chips.push(['collection', '', s.collection === 'new' ? 'Hàng mới về' : 'Độc quyền online']);
    this.GROUPS.forEach(group => s[group.key].forEach(value => {
      const label = group.key === 'prices' && Object.hasOwn(ProductManager.PRICE_BANDS, value) ? ProductManager.PRICE_BANDS[value] : value;
      chips.push([group.key, value, `${group.label.replace('Theo ', '')}: ${label}`]);
    }));
    if (s.minPrice !== null || s.maxPrice !== null) {
      chips.push(['range', '', `Giá: ${MV.money(s.minPrice || 0)} - ${s.maxPrice === null ? 'trở lên' : MV.money(s.maxPrice)}`]);
    }

    container.innerHTML = chips.length ? `
      ${chips.map(([key, value, label]) => `
        <button type="button" class="active-filter-badge" data-remove-filter="${key}" data-value="${MV.esc(value)}">
          ${MV.esc(label)} <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>`).join('')}
      <button type="button" class="btn-clear-filters" data-clear-filters>Xóa tất cả</button>` : '';

    const counter = document.getElementById('filterToggleCount');
    counter.textContent = chips.length;
    counter.hidden = chips.length === 0;
  },

  renderResults(results) {
    const s = this.state;
    document.getElementById('catalogCount').textContent = `(${results.length})`;
    document.getElementById('filterApplyCount').textContent = results.length;

    if (results.length === 0) {
      const wishlistEmpty = s.wishlist && ProductManager.getWishlist().length === 0;
      this.grid.innerHTML = `
        <div class="empty-state grid-empty">
          <i class="${wishlistEmpty ? 'fa-regular fa-heart' : 'fa-solid fa-magnifying-glass'}" aria-hidden="true"></i>
          <h2>${wishlistEmpty ? 'Bạn chưa lưu sản phẩm yêu thích' : 'Chưa có sản phẩm phù hợp'}</h2>
          <p>${wishlistEmpty ? 'Nhấn biểu tượng trái tim trên sản phẩm để lưu lại.' : 'Vui lòng thử điều chỉnh bộ lọc hoặc từ khóa khác.'}</p>
          <button type="button" class="btn btn--navy" data-clear-filters>Xem tất cả sản phẩm</button>
        </div>`;
      return;
    }

    const start = (s.currentPage - 1) * s.pageSize;
    ProductManager.renderList(this.grid, results.slice(start, start + s.pageSize), 'simple');
  },

  renderPagination(totalPages) {
    const container = document.getElementById('catalogPagination');
    if (totalPages <= 1) {
      container.innerHTML = '';
      return;
    }
    const current = this.state.currentPage;
    const pages = [...new Set([1, current - 1, current, current + 1, totalPages])]
      .filter(p => p >= 1 && p <= totalPages)
      .sort((a, b) => a - b);
    const button = (page, label, aria, disabled = false, active = false) => `
      <button type="button" class="page-btn${active ? ' active' : ''}" data-page="${page}" aria-label="${aria}"${active ? ' aria-current="page"' : ''}${disabled ? ' disabled' : ''}>${label}</button>`;

    let html = button(current - 1, '<i class="fa-solid fa-chevron-left"></i>', 'Trang trước', current === 1);
    pages.forEach((page, i) => {
      if (i && page - pages[i - 1] > 1) html += '<span class="page-gap">…</span>';
      html += button(page, page, `Trang ${page}`, false, page === current);
    });
    html += button(current + 1, '<i class="fa-solid fa-chevron-right"></i>', 'Trang sau', current === totalPages);
    container.innerHTML = html;
  },

  goToPage(page) {
    this.state.currentPage = page;
    this.applyFilters();
    document.getElementById('catalogLayout').scrollIntoView({ behavior: MV.scrollBehavior, block: 'start' });
  }
};

document.addEventListener('DOMContentLoaded', () => CatalogFilter.init());
