/**
 * Component Loader
 * Tự động tìm tất cả các thẻ placeholder có data-component
 * và nạp file HTML tương ứng từ /components/<tên>.html
 */
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

export function syncInitialScrollPosition() {
  const rawHash = window.location.hash;
  if (rawHash && rawHash.length > 1) {
    let targetId = '';
    try {
      targetId = decodeURIComponent(rawHash.slice(1));
    } catch {
      targetId = rawHash.slice(1);
    }
    const targetEl = targetId ? document.getElementById(targetId) : null;
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'auto', block: 'start' });
      return;
    }
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function initDeferredFooterMedia() {
  document.querySelectorAll('.video-embed-box').forEach(box => {
    const iframe = box.querySelector('iframe[data-src]');
    const trigger = box.querySelector('.video-embed-trigger');
    if (!iframe || !trigger) return;

    trigger.addEventListener('click', () => {
      const videoSrc = iframe.getAttribute('data-src');
      if (videoSrc && !iframe.getAttribute('src')) {
        iframe.setAttribute('src', videoSrc);
      }
      trigger.remove();
    });
  });
}

function syncActiveNavItem() {
  const navItems = document.querySelectorAll('#navMenu > .nav-item');
  if (!navItems.length) return;

  const rawPath = window.location.pathname || '/';
  const normalizedPath = rawPath === '/index.html' ? '/' : rawPath;
  const aliasMap = {
    '/expert-detail.html': '/experts.html',
    '/post-detail.html': '/posts.html'
  };
  const matchPath = aliasMap[normalizedPath] || normalizedPath;

  navItems.forEach(item => {
    item.classList.remove('active');
    const links = item.querySelectorAll('a[href]');
    for (const link of links) {
      const href = link.getAttribute('href');
      if (href === matchPath) {
        item.classList.add('active');
        if (href === normalizedPath) {
          link.setAttribute('aria-current', 'page');
        }
        break;
      }
    }
  });
}

async function syncPublicSettings() {
  const targets = document.querySelectorAll('[data-setting="contact_email"]');
  if (!targets.length) return;

  try {
    let settings = null;
    const cached = sessionStorage.getItem('share_public_settings');
    if (cached) {
      settings = JSON.parse(cached);
    } else {
      const resp = await fetch('/api/settings/public');
      if (resp.ok) {
        const data = await resp.json();
        settings = data?.settings || null;
        if (settings) {
          sessionStorage.setItem('share_public_settings', JSON.stringify(settings));
        }
      }
    }

    if (settings && settings.contact_email) {
      targets.forEach(el => {
        el.textContent = settings.contact_email;
        if (el.tagName === 'A') {
          el.setAttribute('href', `mailto:${settings.contact_email}`);
        }
      });
    }
  } catch {
    // Giữ nguyên dữ liệu tĩnh nếu không gọi được API
  }
}

export async function loadComponents() {
  const placeholders = document.querySelectorAll('[data-component]');
  
  const loadPromises = Array.from(placeholders).map(async (placeholder) => {
    const name = placeholder.getAttribute('data-component');
    if (!name) return;

    try {
      const resp = await fetch(`/components/${name}.html`);
      if (!resp.ok) {
        throw new Error(`HTTP error! status: ${resp.status}`);
      }
      const html = await resp.text();
      placeholder.outerHTML = html;
    } catch (error) {
      console.error(`Lỗi khi nạp component "${name}":`, error);
    }
  });

  await Promise.all(loadPromises);
  syncActiveNavItem();
  initDeferredFooterMedia();
  syncPublicSettings();
  syncInitialScrollPosition();
}
