import { getToken, getRole, getUser } from './session.js';
import { logout } from './auth.js';

export const icons = {
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>`,
  arrowRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z"></path></svg>`,
  edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v5M14 11v5"></path></svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"></path><path d="M21 3v6h-6"></path></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M8 3v4M16 3v4M3 10h18"></path></svg>`,
  upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4"></path><path d="m7 9 5-5 5 5"></path><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"></path></svg>`,
  logout: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><path d="m16 17 5-5-5-5"></path><path d="M21 12H9"></path></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"></path></svg>`,
  alert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4"></path><path d="M12 17h.01"></path><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"></path></svg>`,
  film: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"></rect><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"></path></svg>`,
};

const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

function capitalize(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const TYPE_LABELS = {
  movie: 'Film',
  film: 'Film',
  video: 'Video',
  series: 'Series',
  podcast: 'Podcast',
  music: 'Musik',
  documentary: 'Dokumenter',
  animation: 'Animasi',
};

export function typeLabel(type) {
  if (!type) return 'Konten';
  const key = String(type).trim().toLowerCase();
  return TYPE_LABELS[key] || capitalize(type);
}

export function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function initials(name) {
  const parts = String(name || '?')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function coverHue(text) {
  let hash = 0;
  const value = String(text || 'FlipPlay');
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) % 360;
  }
  return hash;
}

/**
 * Markup cover konten: gambar dari API (item.thumbnail) di atas fallback
 * dekoratif bila gambar kosong atau gagal dimuat.
 */
export function coverMarkup(item = {}, { className = '' } = {}) {
  const title = String(item.title || 'Tanpa judul');
  const label = escapeHtml(typeLabel(item.type));
  const hue = coverHue(title);
  const initial = escapeHtml((title.trim().charAt(0) || 'F').toUpperCase());
  const image = item.thumbnail
    ? `<img src="${escapeHtml(item.thumbnail)}" alt="Cover ${escapeHtml(title)}" loading="lazy" onerror="this.hidden=true">`
    : '';

  return `
    <div class="cover ${className}" style="--cover-hue:${hue}">
      <div class="cover-fallback" aria-hidden="true">
        <span class="cover-ring"></span>
        <span class="cover-initial">${initial}</span>
        <span class="cover-caption">${label}</span>
      </div>
      ${image}
      <span class="cover-badge">${label}</span>
    </div>`;
}

/**
 * Navigasi berbasis role:
 * - Menu Creator Studio hanya ditampilkan untuk role "creator".
 * - Menu ini hanya UI; backend tetap memeriksa role lewat middleware.
 */
export function initHeader({ active = '' } = {}) {
  const token = getToken();
  const role = getRole();
  const user = getUser();

  const studioLink = document.querySelector('#creator-studio-menu');
  if (studioLink) {
    const isCreator = Boolean(token) && role === 'creator';
    studioLink.classList.toggle('hidden', !isCreator);
  }

  document.querySelectorAll('[data-nav]').forEach((link) => {
    const isActive = link.dataset.nav === active;
    link.classList.toggle('is-active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });

  const actions = document.querySelector('#header-actions');
  if (actions) {
    if (token && user) {
      actions.innerHTML = `
        <span class="user-chip" title="${escapeHtml(user.email || '')}">
          <span class="avatar" aria-hidden="true">${escapeHtml(initials(user.name))}</span>
          <span class="user-chip-text">
            <strong>${escapeHtml(user.name || 'Pengguna')}</strong>
            <small>${escapeHtml(role || user.role || 'user')}</small>
          </span>
        </span>
        <button type="button" class="btn btn-ghost btn-sm" id="logout-btn">
          ${icons.logout}
          <span>Keluar</span>
        </button>`;

      const logoutBtn = actions.querySelector('#logout-btn');
      logoutBtn?.addEventListener('click', async () => {
        logoutBtn.disabled = true;
        logoutBtn.innerHTML = '<span>Keluar...</span>';
        await logout();
      });
    } else {
      actions.innerHTML = `
        <a class="btn btn-ghost btn-sm" href="/login.html">Masuk</a>
        <a class="btn btn-primary btn-sm" href="/register.html">Daftar</a>`;
    }
  }

  const toggle = document.querySelector('#menu-toggle');
  const header = document.querySelector('.site-header');
  if (toggle && header) {
    toggle.addEventListener('click', () => {
      const isOpen = header.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });
  }
}

export function clearFormErrors(form) {
  form.querySelectorAll('.field-error').forEach((el) => {
    el.textContent = '';
  });
  form.querySelectorAll('[aria-invalid="true"]').forEach((el) => {
    el.removeAttribute('aria-invalid');
  });
  const alert = form.querySelector('.form-alert');
  if (alert) {
    alert.hidden = true;
    alert.textContent = '';
  }
}

export function showFieldErrors(form, errors) {
  Object.entries(errors || {}).forEach(([field, messages]) => {
    const message = Array.isArray(messages) ? messages[0] : String(messages);
    let target = form.querySelector(`#error-${field}`);

    // Laravel menaruh error "confirmed" pada field password.
    if (!target && field === 'password_confirmation') {
      target = form.querySelector('#error-password');
    }

    if (target) {
      target.textContent = message;
    }

    const input = form.querySelector(`[name="${field}"]`);
    if (input) {
      input.setAttribute('aria-invalid', 'true');
    }
  });
}

export function setAlert(element, message, type = 'error') {
  if (!element) return;
  element.hidden = false;
  element.className = `alert alert-${type}`;
  element.textContent = message;
}

export function hideAlert(element) {
  if (!element) return;
  element.hidden = true;
  element.textContent = '';
}

export function initPasswordToggles(root = document) {
  root.querySelectorAll('[data-toggle-password]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.querySelector(button.dataset.togglePassword);
      if (!input) return;

      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Sembunyikan' : 'Tampilkan';
      button.setAttribute(
        'aria-label',
        show ? 'Sembunyikan password' : 'Tampilkan password'
      );
    });
  });
}

export function setButtonLoading(button, loading, loadingText = 'Memproses...') {
  if (!button) return;

  if (loading) {
    if (!button.dataset.originalLabel) {
      button.dataset.originalLabel = button.textContent.trim();
    }
    button.disabled = true;
    button.classList.add('is-loading');
    button.textContent = loadingText;
  } else {
    button.disabled = false;
    button.classList.remove('is-loading');
    if (button.dataset.originalLabel) {
      button.textContent = button.dataset.originalLabel;
    }
  }
}

let toastRoot = null;

export function toast(message, type = 'success') {
  if (!toastRoot) {
    toastRoot = document.createElement('div');
    toastRoot.id = 'toast-root';
    toastRoot.className = 'toast-root';
    toastRoot.setAttribute('role', 'status');
    toastRoot.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastRoot);
  }

  const element = document.createElement('div');
  element.className = `toast toast-${type}`;
  element.innerHTML = `<span class="toast-mark" aria-hidden="true"></span><span>${escapeHtml(message)}</span>`;
  toastRoot.appendChild(element);

  requestAnimationFrame(() => element.classList.add('is-visible'));

  window.setTimeout(() => {
    element.classList.remove('is-visible');
    window.setTimeout(() => element.remove(), 300);
  }, 3600);
}
