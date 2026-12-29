import './theme.js';
import { apiFetch } from './api.js';
import {
  initHeader,
  coverMarkup,
  escapeHtml,
  formatDate,
  typeLabel,
  icons,
} from './ui.js';

initHeader({ active: 'home' });

const listEl = document.querySelector('#content-list');
const paginationEl = document.querySelector('#pagination');
const resultCountEl = document.querySelector('#result-count');
const statTotalEl = document.querySelector('#stat-total');
const searchForm = document.querySelector('#search-form');
const searchInput = document.querySelector('#search-input');
const bannerRoot = document.querySelector('#banner-root');
const modal = document.querySelector('#detail-modal');

const state = {
  page: 1,
  search: '',
};

let currentItems = new Map();
let requestSeq = 0;
let stickyBanner = '';
let lastFocused = null;

function alertMarkup(message, type = 'error') {
  return `
    <div class="alert alert-${type} alert-dismissible" role="alert">
      <span>${escapeHtml(message)}</span>
      <button type="button" class="alert-close" data-dismiss-alert aria-label="Tutup pesan">&times;</button>
    </div>`;
}

function syncUrl() {
  const query = new URLSearchParams();
  if (state.search) query.set('search', state.search);
  if (state.page > 1) query.set('page', String(state.page));
  const qs = query.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
}

function renderSkeletons(count = 8) {
  listEl.setAttribute('aria-busy', 'true');
  listEl.innerHTML = Array.from(
    { length: count },
    () => `
      <div class="content-card skeleton-card" aria-hidden="true">
        <div class="skeleton skeleton-cover"></div>
        <div class="content-card-body">
          <div class="skeleton skeleton-line short"></div>
          <div class="skeleton skeleton-line"></div>
          <div class="skeleton skeleton-line tiny"></div>
        </div>
      </div>`
  ).join('');
  paginationEl.innerHTML = '';
}

function renderPagination(meta) {
  const current = Number(meta.current_page) || 1;
  const last = Number(meta.last_page) || 1;

  if (last <= 1) {
    paginationEl.innerHTML = '';
    return;
  }

  const pages = [];
  for (let page = 1; page <= last; page += 1) {
    if (page === 1 || page === last || Math.abs(page - current) <= 1) {
      pages.push(page);
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...');
    }
  }

  paginationEl.innerHTML = `
    <button type="button" class="page-btn page-nav" data-page="${current - 1}" ${current <= 1 ? 'disabled' : ''} aria-label="Halaman sebelumnya">&larr;</button>
    ${pages
      .map((page) =>
        page === '...'
          ? '<span class="page-ellipsis" aria-hidden="true">…</span>'
          : `<button type="button" class="page-btn ${page === current ? 'is-active' : ''}" data-page="${page}" ${page === current ? 'aria-current="page"' : ''} aria-label="Halaman ${page}">${page}</button>`
      )
      .join('')}
    <button type="button" class="page-btn page-nav" data-page="${current + 1}" ${current >= last ? 'disabled' : ''} aria-label="Halaman berikutnya">&rarr;</button>`;
}

function renderContents(items, meta) {
  listEl.removeAttribute('aria-busy');
  currentItems = new Map(items.map((item) => [Number(item.id), item]));

  const total = Number(meta.total ?? items.length);
  statTotalEl.textContent = String(total);

  if (total === 0) {
    resultCountEl.textContent = state.search
      ? `Tidak ada hasil untuk "${state.search}"`
      : 'Belum ada konten';
  } else {
    const from = meta.from ?? 1;
    const to = meta.to ?? items.length;
    resultCountEl.textContent = state.search
      ? `Menampilkan ${from}–${to} dari ${total} hasil untuk "${state.search}"`
      : `Menampilkan ${from}–${to} dari ${total} konten`;
  }

  if (items.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-mark" aria-hidden="true">${icons.search}</div>
        <h3>${state.search ? 'Konten tidak ditemukan' : 'Katalog masih kosong'}</h3>
        <p>${
          state.search
            ? `Tidak ada konten yang cocok dengan "${escapeHtml(state.search)}". Coba kata kunci lain.`
            : 'Konten yang ditambahkan lewat Creator Studio akan muncul di sini.'
        }</p>
        ${
          state.search
            ? '<button type="button" class="btn btn-primary btn-sm" data-action="reset-search">Hapus pencarian</button>'
            : ''
        }
      </div>`;
    paginationEl.innerHTML = '';
    return;
  }

  listEl.innerHTML = items
    .map(
      (item) => `
      <article class="content-card" tabindex="0" role="button" data-content-id="${escapeHtml(item.id)}" aria-label="Lihat detail ${escapeHtml(item.title)}">
        ${coverMarkup(item)}
        <div class="content-card-body">
          <div class="badge-row">
            <span class="badge badge-type">${escapeHtml(typeLabel(item.type))}</span>
            <span class="badge badge-genre">${escapeHtml(item.genre || 'Lainnya')}</span>
          </div>
          <h3 class="content-title">${escapeHtml(item.title)}</h3>
          <div class="content-foot">
            <span>${escapeHtml(formatDate(item.updated_at || item.created_at))}</span>
            <span class="content-link">Detail <span aria-hidden="true">&rarr;</span></span>
          </div>
        </div>
      </article>`
    )
    .join('');

  renderPagination(meta);
}

function renderError(error) {
  listEl.removeAttribute('aria-busy');
  paginationEl.innerHTML = '';
  resultCountEl.textContent = 'Gagal memuat konten';
  statTotalEl.textContent = '—';
  listEl.innerHTML = `
    <div class="empty-state">
      <div class="empty-mark" aria-hidden="true">${icons.alert}</div>
      <h3>Konten gagal dimuat</h3>
      <p>${escapeHtml(error.message || 'Terjadi kesalahan pada server.')}</p>
      <button type="button" class="btn btn-primary btn-sm" data-action="retry">Coba lagi</button>
    </div>`;
}

async function loadContents({ scroll = false } = {}) {
  const requestId = ++requestSeq;

  bannerRoot.innerHTML = stickyBanner;
  renderSkeletons();
  resultCountEl.textContent = 'Memuat konten...';
  syncUrl();

  const query = new URLSearchParams();
  if (state.search) query.set('search', state.search);
  query.set('page', String(state.page));

  try {
    const result = await apiFetch(`/contents?${query.toString()}`);
    if (requestId !== requestSeq) return;

    const items = Array.isArray(result?.data) ? result.data : Array.isArray(result) ? result : [];
    const meta = result?.meta || {
      current_page: state.page,
      last_page: 1,
      total: items.length,
      from: items.length ? 1 : 0,
      to: items.length,
    };

    if (meta.current_page && Number(meta.current_page) !== state.page) {
      state.page = Number(meta.current_page);
      syncUrl();
    }

    renderContents(items, meta);

    if (scroll) {
      document.querySelector('#katalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } catch (error) {
    if (requestId !== requestSeq || error.status === 401) return;
    renderError(error);
  }
}

function openModal(id) {
  const item = currentItems.get(Number(id));
  if (!item) return;

  lastFocused = document.activeElement;

  modal.querySelector('#modal-cover').innerHTML = coverMarkup(item, {
    className: 'cover-modal',
  });
  modal.querySelector('#modal-badges').innerHTML = `
    <span class="badge badge-type">${escapeHtml(typeLabel(item.type))}</span>
    <span class="badge badge-genre">${escapeHtml(item.genre || 'Lainnya')}</span>`;
  modal.querySelector('#modal-title').textContent = item.title || 'Tanpa judul';
  modal.querySelector('#modal-desc').textContent =
    `"${item.title || 'Konten ini'}" adalah konten ${typeLabel(item.type).toLowerCase()} bergenre ${item.genre || 'umum'} yang tersedia di katalog FlipPlay.`;
  modal.querySelector('#modal-type').textContent = typeLabel(item.type);
  modal.querySelector('#modal-genre').textContent = item.genre || '-';
  modal.querySelector('#modal-updated').textContent = formatDate(item.updated_at || item.created_at);

  modal.hidden = false;
  document.body.classList.add('modal-open');
  modal.querySelector('.modal-close')?.focus();
}

function closeModal() {
  if (modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove('modal-open');
  lastFocused?.focus?.();
}

// --- Event listeners -------------------------------------------------------

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  state.search = searchInput.value.trim();
  state.page = 1;
  loadContents({ scroll: true });
});

searchInput.addEventListener('search', () => {
  if (searchInput.value === '' && state.search !== '') {
    state.search = '';
    state.page = 1;
    loadContents({ scroll: true });
  }
});

listEl.addEventListener('click', (event) => {
  const card = event.target.closest('[data-content-id]');
  if (card) {
    openModal(card.dataset.contentId);
    return;
  }

  const action = event.target.closest('[data-action]');
  if (action?.dataset.action === 'retry') {
    loadContents();
  }
  if (action?.dataset.action === 'reset-search') {
    searchInput.value = '';
    state.search = '';
    state.page = 1;
    loadContents({ scroll: true });
  }
});

listEl.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const card = event.target.closest?.('[data-content-id]');
  if (!card) return;
  event.preventDefault();
  openModal(card.dataset.contentId);
});

paginationEl.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-page]');
  if (!button || button.disabled) return;
  const page = Number(button.dataset.page);
  if (!Number.isFinite(page) || page < 1 || page === state.page) return;
  state.page = page;
  loadContents({ scroll: true });
});

bannerRoot.addEventListener('click', (event) => {
  if (event.target.closest('[data-dismiss-alert]')) {
    stickyBanner = '';
    bannerRoot.innerHTML = '';
  }
});

modal.addEventListener('click', (event) => {
  if (event.target.closest('[data-close-modal]')) closeModal();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeModal();
});

// --- Inisialisasi ----------------------------------------------------------

const initialParams = new URLSearchParams(window.location.search);
state.search = initialParams.get('search') || '';
state.page = Math.max(1, Number.parseInt(initialParams.get('page') || '1', 10) || 1);
searchInput.value = state.search;

if (initialParams.get('forbidden') === '1') {
  stickyBanner = alertMarkup(
    'Anda tidak memiliki akses ke Creator Studio. Halaman tersebut hanya untuk akun dengan role creator.',
    'warning'
  );
}

loadContents();
