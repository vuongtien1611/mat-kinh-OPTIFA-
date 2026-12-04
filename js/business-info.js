/**
 * OPTIFA - THÔNG TIN DOANH NGHIỆP (js/business-info.js)
 * Nguồn duy nhất cho tên thương hiệu, hotline, website và chi nhánh. Chỉ sửa tại đây.
 * Nạp trước js/layout.js trên mọi trang.
 *
 * Trong HTML tĩnh, không gõ lại thông tin mà dùng thuộc tính:
 *   data-biz="brand | brandFull | hotline | websiteLabel | branch1Name | branch1Address | branch2Name | branch2Address"
 *   data-biz-href="hotline | website"
 */

const BUSINESS = Object.freeze({
  brand: 'OPTIFA',
  brandFull: 'OPTIFA Family Eye Care',
  hotline: '0932 184 470',
  hotlineHref: 'tel:0932184470',
  zaloHref: 'https://zalo.me/0932184470',
  website: 'https://optifa.vn',
  websiteLabel: 'optifa.vn',
  hours: '08:00 – 21:00 (Hằng ngày)',

  // mapVerified: chỉ đặt true khi đã kiểm tra bản đồ định vị đúng địa chỉ (khi đó mới hiện nút chỉ đường)
  branches: Object.freeze([
    Object.freeze({
      id: 1,
      name: 'OPTIFA – Chi nhánh 1',
      address: '10A Trương Vĩnh Ký, P. Tân Thành, Quận Tân Phú, TP. Hồ Chí Minh',
      city: 'TP. Hồ Chí Minh',
      mapVerified: true
    }),
    Object.freeze({
      id: 2,
      name: 'OPTIFA – Chi nhánh 2',
      address: '208/3 Đường Số 05, P. Bình Hưng Hòa, Quận Bình Tân, TP. Hồ Chí Minh',
      city: 'TP. Hồ Chí Minh',
      mapVerified: false
    })
  ]),

  // Các đường dẫn bản đồ chỉ truyền nguyên văn địa chỉ, không dùng tọa độ tự đặt
  mapEmbedUrl(branch) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(branch.address)}&z=17&hl=vi&output=embed`;
  },

  mapSearchUrl(branch) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branch.address)}`;
  },

  directionsUrl(branch) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(branch.address)}`;
  },

  value(key) {
    const branch = /^branch(\d+)(Name|Address)$/.exec(key);
    if (branch) return this.branches[Number(branch[1]) - 1]?.[branch[2].toLowerCase()] ?? '';
    return typeof this[key] === 'string' ? this[key] : '';
  },

  // Điền thông tin vào các phần tử đánh dấu data-biz trong phạm vi cho trước
  bind(root = document) {
    root.querySelectorAll('[data-biz]').forEach(el => {
      el.textContent = this.value(el.dataset.biz);
    });
    root.querySelectorAll('[data-biz-href]').forEach(el => {
      el.setAttribute('href', el.dataset.bizHref === 'hotline' ? this.hotlineHref : this.website);
    });
  }
});

document.addEventListener('DOMContentLoaded', () => BUSINESS.bind());
