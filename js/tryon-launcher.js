/**
 * OPTIFA - TRY-ON LAUNCHER (js/tryon-launcher.js)
 * File nhỏ nạp trên mọi trang. Chỉ khi người dùng bấm thử kính mới nạp js/tryon/app.js
 * (cùng engine, cấu hình, css/tryon.css). Không tự mở camera khi tải trang.
 */

(() => {
  // Thư mục gốc của website, suy ra từ đường dẫn của chính file này
  const root = new URL('../', document.currentScript.src).href;
  const NOTICE = 'Thử kính trực tuyến';
  let app = null;
  let pending = null;
  let failures = 0;
  let request = 0;
  let noticeShown = false;

  const modal = () => document.getElementById('infoModal');
  const noticeOpen = () => noticeShown && Boolean(modal()?.classList.contains('active'));

  function notice(body) {
    noticeShown = true;
    openInfoModal(NOTICE, body);
  }

  function closeNotice() {
    if (noticeOpen()) ProductManager.setModal('infoModal', false);
    noticeShown = false;
  }

  function load() {
    if (!pending) {
      // Lần thử lại dùng địa chỉ mới vì trình duyệt có thể nhớ lần tải module bị lỗi
      const query = failures ? `?retry=${failures}` : '';
      pending = import(`${root}js/tryon/app.js${query}`)
        .then(module => module.load({ root, query }))
        .then(loaded => (app = loaded))
        .catch(error => {
          failures += 1;
          pending = null;
          throw error;
        });
    }
    return pending;
  }

  function showFailure(productId, opener) {
    notice(`
      <p role="alert">Không tải được công cụ thử kính. Hãy kiểm tra kết nối mạng rồi thử lại.</p>
      <div class="info-modal__actions">
        <button type="button" class="btn btn--navy" data-vto-retry>Thử lại</button>
        ${failures > 1 ? '<button type="button" class="btn btn--outline" data-vto-reload>Tải lại trang</button>' : ''}
      </div>`);
    const body = document.getElementById('infoModalBody');
    body.querySelector('[data-vto-retry]').addEventListener('click', () => {
      closeNotice();
      opener?.focus?.({ preventScroll: true });
      window.VirtualTryOn.open(productId);
    });
    body.querySelector('[data-vto-reload]')?.addEventListener('click', () => window.location.reload());
  }

  window.VirtualTryOn = {
    open(productId) {
      const id = Number(productId);
      const opener = document.activeElement;
      const ticket = ++request;

      if (window.location.protocol === 'file:') {
        notice(`
          <p>Thử kính trực tuyến không chạy khi mở trực tiếp tệp HTML (file://).</p>
          <p>Hãy mở website bằng <strong>Live Server</strong> (http://localhost) hoặc qua <strong>HTTPS</strong>.</p>`);
        return;
      }
      if (app) {
        app.open(id, { opener });
        return;
      }

      // Chỉ báo "đang mở" khi việc tải lâu hơn một nhịp
      const timer = setTimeout(() => {
        notice('<p role="status"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang mở thử kính…</p>');
      }, 350);
      let waited = false;

      load().then(loaded => {
        clearTimeout(timer);
        if (ticket !== request) return;
        waited = noticeShown;
        // Người dùng đã đóng hộp chờ: coi như hủy
        if (waited && !noticeOpen()) {
          noticeShown = false;
          return;
        }
        closeNotice();
        loaded.open(id, { opener });
      }).catch(error => {
        clearTimeout(timer);
        console.warn('Không nạp được thử kính:', error);
        if (ticket !== request || (noticeShown && !noticeOpen())) return;
        showFailure(id, opener);
      });
    },

    close() {
      request += 1;
      closeNotice();
      app?.close();
    }
  };
})();
