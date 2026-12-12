(function (global) {
  'use strict';

  var STORAGE_DISMISS_KEY = 'hoantien_zalo_browser_dismissed';
  var OVERLAY_ID = 'zalo-browser-prompt-overlay';

  function isZaloInAppBrowser(ua, winObj) {
    var userAgent = String(ua || '');
    if (/zalo/i.test(userAgent)) {
      return true;
    }
    if (!winObj) {
      return false;
    }
    if (typeof winObj.ZaloJavaScriptInterface !== 'undefined' || typeof winObj.zaloJSV2 !== 'undefined') {
      return true;
    }
    try {
      var handlers = winObj.webkit && winObj.webkit.messageHandlers;
      if (handlers && (handlers.zalo || handlers.ZaloWebview)) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function detectPlatform(ua, platform, maxTouchPoints) {
    var userAgent = String(ua || '');
    var navPlatform = String(platform || '');
    var isAndroid = /Android/i.test(userAgent);
    var isIOS =
      /iPhone|iPad|iPod/i.test(userAgent) ||
      (navPlatform === 'MacIntel' && Number(maxTouchPoints || 0) > 1);
    return {
      isAndroid: isAndroid,
      isIOS: isIOS
    };
  }

  function buildCleanShareUrl(href) {
    try {
      var url = new URL(String(href || 'https://hoantienonline.io.vn/dashboard'));
      url.searchParams.delete('preview_zalo_modal');
      url.searchParams.delete('zalo_prompt');
      return url.toString();
    } catch (_) {
      return String(href || 'https://hoantienonline.io.vn/dashboard');
    }
  }

  function buildAndroidIntentUrl(targetUrl) {
    try {
      var url = new URL(String(targetUrl || ''));
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return '';
      }
      var scheme = url.protocol.replace(/:$/, '');
      var hostAndPathAndSearchAndHash = url.host + url.pathname + url.search + url.hash;
      return (
        'intent://' +
        hostAndPathAndSearchAndHash +
        '#Intent;scheme=' +
        scheme +
        ';package=com.android.chrome;S.browser_fallback_url=' +
        encodeURIComponent(url.toString()) +
        ';end'
      );
    } catch (_) {
      return '';
    }
  }

  function hasPreviewQuery(href) {
    try {
      var url = new URL(String(href || ''), 'https://hoantienonline.io.vn');
      return (
        url.searchParams.get('preview_zalo_modal') === '1' ||
        url.searchParams.get('zalo_prompt') === '1'
      );
    } catch (_) {
      return false;
    }
  }

  function shouldAutoShowPrompt(href, ua, winObj, storage) {
    try {
      var url = new URL(String(href || ''), 'https://hoantienonline.io.vn');
      if (url.searchParams.has('to')) {
        return false;
      }
      if (hasPreviewQuery(url.toString())) {
        return true;
      }
    } catch (_) {}

    try {
      if (storage && typeof storage.getItem === 'function') {
        if (storage.getItem(STORAGE_DISMISS_KEY) === '1') {
          return false;
        }
      }
    } catch (_) {}

    return isZaloInAppBrowser(ua, winObj);
  }

  function copyTextSafely(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true;
        },
        function () {
          return fallbackExecCopy(text);
        }
      );
    }
    return Promise.resolve(fallbackExecCopy(text));
  }

  function fallbackExecCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  function renderPromptModal(options) {
    if (typeof document === 'undefined' || !document.body) return null;

    var existing = document.getElementById(OVERLAY_ID);
    if (existing) {
      existing.remove();
    }

    var opts = options || {};
    var isPreview = Boolean(opts.preview);
    var platformInfo = detectPlatform(
      navigator.userAgent,
      navigator.platform,
      navigator.maxTouchPoints
    );
    var cleanUrl = buildCleanShareUrl(global.location ? global.location.href : '');
    var step1Pill = platformInfo.isAndroid ? '⋮' : '•••';
    var step2Pill = platformInfo.isIOS ? 'Mở bằng Safari' : 'Mở bằng trình duyệt';

    var overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.className = 'zbp-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'zbp-title');

    overlay.innerHTML =
      '<div class="zbp-sheet">' +
      '  <div class="zbp-handle" aria-hidden="true"></div>' +
      '  <button type="button" class="zbp-close" aria-label="Đóng">×</button>' +
      '  <div class="zbp-hero-icons" aria-hidden="true">' +
      '    <span class="zbp-icon-zalo">' +
      '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>' +
      '      </svg>' +
      '    </span>' +
      '    <span class="zbp-icon-arrow">→</span>' +
      '    <span class="zbp-icon-browser">' +
      '      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '        <circle cx="12" cy="12" r="10"/>' +
      '        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>' +
      '      </svg>' +
      '    </span>' +
      '  </div>' +
      '  <h2 id="zbp-title" class="zbp-title">Mở bằng trình duyệt cho mượt hơn</h2>' +
      '  <p class="zbp-subtitle">Trình duyệt trong Zalo không lưu đăng nhập — mỗi lần mở lại phải đăng nhập lại.</p>' +
      '  <ul class="zbp-benefits">' +
      '    <li class="zbp-benefit">' +
      '      <span class="zbp-benefit-check" aria-hidden="true">' +
      '        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
      '          <polyline points="20 6 9 17 4 12"/>' +
      '        </svg>' +
      '      </span>' +
      '      <span>Đăng nhập Google 1 lần, lần sau vào thẳng</span>' +
      '    </li>' +
      '    <li class="zbp-benefit">' +
      '      <span class="zbp-benefit-check" aria-hidden="true">' +
      '        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
      '          <polyline points="20 6 9 17 4 12"/>' +
      '        </svg>' +
      '      </span>' +
      '      <span>Xem ví &amp; đơn hàng nhanh, không bị out</span>' +
      '    </li>' +
      '  </ul>' +
      '  <button type="button" class="zbp-btn-primary" id="zbp-open-browser-btn">' +
      '    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>' +
      '      <polyline points="15 3 21 3 21 9"/>' +
      '      <line x1="10" y1="14" x2="21" y2="3"/>' +
      '    </svg>' +
      '    <span>Mở trình duyệt</span>' +
      '  </button>' +
      '  <p class="zbp-fallback-note" id="zbp-fallback-note">Nếu không tự mở, hãy làm theo 2 bước bên dưới nhé!</p>' +
      '  <div class="zbp-guide" id="zbp-guide-box">' +
      '    <div class="zbp-guide-title">KHÔNG MỞ ĐƯỢC? LÀM 2 BƯỚC</div>' +
      '    <div class="zbp-step">' +
      '      <span class="zbp-step-num">1</span>' +
      '      <span>Bấm</span>' +
      '      <span class="zbp-key-pill">' + step1Pill + '</span>' +
      '      <span>ở góc trên bên phải</span>' +
      '    </div>' +
      '    <div class="zbp-step">' +
      '      <span class="zbp-step-num">2</span>' +
      '      <span>Chọn</span>' +
      '      <span class="zbp-action-pill">' + step2Pill + '</span>' +
      '    </div>' +
      '    <button type="button" class="zbp-btn-copy" id="zbp-copy-link-btn">' +
      '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>' +
      '        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>' +
      '      </svg>' +
      '      <span id="zbp-copy-label">Chép link để dán vào trình duyệt</span>' +
      '    </button>' +
      '  </div>' +
      '  <button type="button" class="zbp-dismiss-link" id="zbp-dismiss-btn">Để sau, tiếp tục trong Zalo</button>' +
      '</div>';

    document.body.appendChild(overlay);
    document.body.classList.add('zbp-modal-open');

    requestAnimationFrame(function () {
      overlay.classList.add('is-open');
    });

    var closeBtn = overlay.querySelector('.zbp-close');
    var dismissBtn = overlay.querySelector('#zbp-dismiss-btn');
    var openBtn = overlay.querySelector('#zbp-open-browser-btn');
    var copyBtn = overlay.querySelector('#zbp-copy-link-btn');
    var copyLabel = overlay.querySelector('#zbp-copy-label');
    var guideBox = overlay.querySelector('#zbp-guide-box');
    var fallbackNote = overlay.querySelector('#zbp-fallback-note');
    var copyTimer = null;

    function closeModal() {
      if (!isPreview) {
        try {
          global.sessionStorage && global.sessionStorage.setItem(STORAGE_DISMISS_KEY, '1');
        } catch (_) {}
      }
      overlay.classList.remove('is-open');
      document.body.classList.remove('zbp-modal-open');
      document.removeEventListener('keydown', onKeyDown);
      setTimeout(function () {
        if (overlay.parentNode) {
          overlay.parentNode.removeChild(overlay);
        }
      }, 220);
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        closeModal();
      }
    }

    document.addEventListener('keydown', onKeyDown);

    closeBtn.addEventListener('click', closeModal);
    dismissBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) {
        closeModal();
      }
    });

    openBtn.addEventListener('click', function () {
      if (platformInfo.isAndroid) {
        var intentUrl = buildAndroidIntentUrl(cleanUrl);
        if (intentUrl) {
          global.location.href = intentUrl;
        }
      } else if (platformInfo.isIOS) {
        var safariUrl = cleanUrl.replace(/^http(s?):\/\//i, 'x-safari-http$1://');
        global.location.href = safariUrl;
      } else {
        global.open(cleanUrl, '_blank', 'noopener');
        return;
      }

      setTimeout(function () {
        if (document.visibilityState === 'visible') {
          if (guideBox) guideBox.classList.add('is-highlighted');
          if (fallbackNote) fallbackNote.classList.add('is-visible');
        }
      }, 700);
    });

    copyBtn.addEventListener('click', function () {
      copyTextSafely(cleanUrl).then(function (ok) {
        if (!ok) return;
        if (copyTimer) clearTimeout(copyTimer);
        copyBtn.classList.add('is-copied');
        copyLabel.textContent = '✓ Đã chép link! Dán vào Chrome / Safari';
        copyTimer = setTimeout(function () {
          copyBtn.classList.remove('is-copied');
          copyLabel.textContent = 'Chép link để dán vào trình duyệt';
        }, 2500);
      });
    });

    return overlay;
  }

  function initZaloBrowserPrompt() {
    if (typeof document === 'undefined' || typeof global.location === 'undefined') {
      return;
    }
    var href = global.location.href;
    var storage = null;
    try {
      storage = global.sessionStorage;
    } catch (_) {}

    if (shouldAutoShowPrompt(href, navigator.userAgent, global, storage)) {
      renderPromptModal({ preview: hasPreviewQuery(href) });
    }
  }

  global.HoanTienZaloBrowserPrompt = {
    isZaloInAppBrowser: isZaloInAppBrowser,
    detectPlatform: detectPlatform,
    buildCleanShareUrl: buildCleanShareUrl,
    buildAndroidIntentUrl: buildAndroidIntentUrl,
    shouldAutoShowPrompt: shouldAutoShowPrompt,
    renderPromptModal: renderPromptModal,
    init: initZaloBrowserPrompt
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initZaloBrowserPrompt);
    } else {
      initZaloBrowserPrompt();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
