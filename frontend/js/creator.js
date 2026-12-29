import './theme.js';
import { apiFetch } from './api.js';
import { getToken, getRole } from './session.js';
import {
  initHeader,
  coverMarkup,
  escapeHtml,
  formatDate,
  typeLabel,
  toast,
  clearFormErrors,
  showFieldErrors,
  setAlert,
  hideAlert,
  icons,
} from './ui.js';

// ---------------------------------------------------------------------------
// Route guard Creator Studio
// Menyembunyikan menu saja tidak cukup: pengguna bisa mengetik URL langsung.
// Pemeriksaan ini hanya lapis UI; backend tetap memeriksa role lewat middleware.
// ---------------------------------------------------------------------------
function checkCreatorAccess() {
  const token = getToken();
  const role = getRole();

  if (!token) {
    window.location.replace('/login.html?reason=required');
    return false;
  }

  if (role !== 'creator') {
    window.location.replace('/index.html?forbidden=1');
    return false;
  }

  return true;
}

if (!checkCreatorAccess()) {
  throw new Error('Akses ditolak: halaman ini hanya untuk role creator.');
}

initHeader({ active: 'studio' });

// ---------------------------------------------------------------------------
// Elemen DOM
// ---------------------------------------------------------------------------
const gate = document.querySelector('#creator-gate');
const app = document.querySelector('#creator-app');

const form = document.querySelector('#content-form');
const formTitle = document.querySelector('#form-title');
const formMode = document.querySelector('#form-mode');
const formAlert = document.querySelector('#form-alert');
const submitBtn = document.querySelector('#submit-btn');
const cancelBtn = document.querySelector('#cancel-edit-btn');

const fileInput = document.querySelector('#thumbnail');
const uploadZone = document.querySelector('#upload-zone');
const uploadEmpty = document.querySelector('#upload-empty');
const uploadPreview = document.querySelector('#upload-preview');
const previewImg = document.querySelector('#upload-preview-img');
const fileNameEl = document.querySelector('#upload-file-name');
const fileMetaEl = document.querySelector('#upload-file-meta');
const thumbnailHint = document.querySelector('#thumbnail-hint');

const listEl = document.querySelector('#studio-list');
const paginationEl = document.querySelector('#studio-pagination');
const refreshBtn = document.querySelector('#refresh-btn');
const statTotalEl = document.querySelector('#stat-total');
const statPageEl = document.querySelector('#stat-page');

const state = {
  page: 1,
  editingId: null,
  editingItem: null,
  items: new Map(),
  itemsOnPage: 0,
};

let previewObjectUrl = null;
let listRequestSeq = 0;

// ---------------------------------------------------------------------------
// Preview upload
// ---------------------------------------------------------------------------
function revokePreviewUrl() {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
}

function showPreview(src, name, meta, kind = 'file') {
  uploadEmpty.hidden = true;
  uploadPreview.hidden = false;
  uploadZone.classList.add('has-preview');
  previewImg.hidden = false;
  previewImg.dataset.kind = kind;
  previewImg.src = src;
  fileNameEl.textContent = name;
  fileMetaEl.textContent = meta;
}

function resetPreview() {
  revokePreviewUrl();
  previewImg.removeAttribute('src');
  previewImg.dataset.kind = '';
  uploadPreview.hidden = true;
  uploadEmpty.hidden = false;
  uploadZone.classList.remove('has-preview');
  fileNameEl.textContent = '';
  fileMetaEl.textContent = '';
  fileInput.value = '';
}

function formatFileSize(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// ---------------------------------------------------------------------------
// Mode form: tambah vs edit
// ---------------------------------------------------------------------------
function setSubmitting(loading) {
  const editing = Boolean(state.editingId);

  submitBtn.disabled = loading;
  submitBtn.classList.toggle('is-loading', loading);
  submitBtn.textContent = loading
    ? editing
      ? 'Memperbarui...'
      : 'Menyimpan...'
    : editing
      ? 'Perbarui Konten'
      : 'Simpan Konten';
  cancelBtn.disabled = loading;
}

function resetForm() {
  state.editingId = null;
  state.editingItem = null;

  form.reset();
  resetPreview();
  clearFormErrors(form);
  hideAlert(formAlert);

  formTitle.textContent = 'Tambah konten';
  formMode.textContent = 'Baru';
  cancelBtn.hidden = true;
  thumbnailHint.hidden = true;
  setSubmitting(false);
}

function enterEditMode(item) {
  revokePreviewUrl();

  state.editingId = Number(item.id);
  state.editingItem = item;

  form.title.value = item.title || '';
  form.type.value = item.type || '';
  form.genre.value = item.genre || '';
  fileInput.value = '';
  clearFormErrors(form);
  hideAlert(formAlert);

  formTitle.textContent = 'Edit konten';
  formMode.textContent = 'Mode edit';
  cancelBtn.hidden = false;
  thumbnailHint.hidden = false;

  if (item.thumbnail) {
    showPreview(
      item.thumbnail,
      'Cover saat ini',
      'Pilih file baru untuk mengganti cover',
      'existing'
    );
  } else {
    resetPreview();
  }

  setSubmitting(false);
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  form.title.focus({ preventScroll: true });
}

// ---------------------------------------------------------------------------
// Daftar konten
// ---------------------------------------------------------------------------
function renderListSkeletons(count = 4) {
  listEl.setAttribute('aria-busy', 'true');
  paginationEl.innerHTML = '';
  listEl.innerHTML = Array.from(
    { length: count },
    () => `
      <div class="studio-item skeleton-item" aria-hidden="true">
        <div class="skeleton skeleton-thumb"></div>
        <div class="studio-item-info">
          <div class="skeleton skeleton-line short"></div>
          <div class="skeleton skeleton-line"></div>
          <div class="skeleton skeleton-line tiny"></div>
        </div>
      </div>`
  ).join('');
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

function updateStats(meta) {
  statTotalEl.textContent = String(meta.total ?? state.itemsOnPage);
  statPageEl.textContent = `${meta.current_page ?? 1}/${meta.last_page ?? 1}`;
}

function renderList(items, meta) {
  listEl.removeAttribute('aria-busy');
  state.items = new Map(items.map((item) => [Number(item.id), item]));
  state.itemsOnPage = items.length;

  if (items.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state compact">
        <div class="empty-mark" aria-hidden="true">${icons.film}</div>
        <h3>Belum ada konten</h3>
        <p>Mulai dengan menambahkan konten pertama lewat form di samping.</p>
      </div>`;
    paginationEl.innerHTML = '';
    return;
  }

  listEl.innerHTML = items
    .map(
      (item) => `
      <article class="studio-item" data-id="${escapeHtml(item.id)}">
        ${coverMarkup(item, { className: 'cover-thumb' })}
        <div class="studio-item-info">
          <div class="badge-row">
            <span class="badge badge-type">${escapeHtml(typeLabel(item.type))}</span>
            <span class="badge badge-genre">${escapeHtml(item.genre || 'Lainnya')}</span>
          </div>
          <h3>${escapeHtml(item.title)}</h3>
          <p class="studio-item-meta">Diperbarui ${escapeHtml(formatDate(item.updated_at || item.created_at))}</p>
        </div>
        <div class="studio-item-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-action="edit" data-id="${escapeHtml(item.id)}">
            ${icons.edit}<span>Edit</span>
          </button>
          <button type="button" class="btn btn-danger-ghost btn-sm" data-action="delete" data-id="${escapeHtml(item.id)}">
            ${icons.trash}<span>Hapus</span>
          </button>
        </div>
      </article>`
    )
    .join('');

  renderPagination(meta);
}

function renderListError(error) {
  listEl.removeAttribute('aria-busy');
  paginationEl.innerHTML = '';
  listEl.innerHTML = `
    <div class="empty-state compact">
      <div class="empty-mark" aria-hidden="true">${icons.alert}</div>
      <h3>Gagal memuat konten</h3>
      <p>${escapeHtml(error.message || 'Terjadi kesalahan pada server.')}</p>
      <button type="button" class="btn btn-primary btn-sm" data-action="retry-list">Coba lagi</button>
    </div>`;
}

async function loadContents(page = state.page) {
  const requestId = ++listRequestSeq;
  renderListSkeletons();

  try {
    const result = await apiFetch(`/contents?page=${encodeURIComponent(page)}`);
    if (requestId !== listRequestSeq) return;

    const items = Array.isArray(result?.data) ? result.data : [];
    const meta = result?.meta || {
      current_page: page,
      last_page: 1,
      total: items.length,
    };

    // Halaman bisa saja sudah tidak ada (mis. setelah menghapus konten terakhir).
    if (meta.last_page && page > meta.last_page) {
      return loadContents(meta.last_page);
    }

    state.page = Number(meta.current_page) || page;
    renderList(items, meta);
    updateStats(meta);
  } catch (error) {
    if (requestId !== listRequestSeq || error.status === 401) return;
    renderListError(error);
  }
}

// ---------------------------------------------------------------------------
// Aksi: tambah / perbarui / hapus
// ---------------------------------------------------------------------------
async function handleSubmit(event) {
  event.preventDefault();
  clearFormErrors(form);
  hideAlert(formAlert);

  const wasEditing = Boolean(state.editingId);
  const formData = new FormData();

  formData.append('title', form.title.value.trim());
  formData.append('type', form.type.value.trim());
  formData.append('genre', form.genre.value.trim());

  const file = fileInput.files?.[0];
  if (file) formData.append('thumbnail', file);

  let endpoint = '/contents';
  if (wasEditing) {
    // Method spoofing: request dikirim sebagai POST multipart (agar upload
    // file diproses PHP), lalu Laravel membacanya sebagai PATCH.
    formData.append('_method', 'PATCH');
    endpoint = `/contents/${state.editingId}`;
  }

  setSubmitting(true);

  try {
    await apiFetch(endpoint, { method: 'POST', body: formData });

    toast(wasEditing ? 'Konten berhasil diperbarui.' : 'Konten berhasil ditambahkan.', 'success');

    const targetPage = wasEditing ? state.page : 1;
    resetForm();
    await loadContents(targetPage);
  } catch (error) {
    if (error.status === 422 && error.errors) {
      showFieldErrors(form, error.errors);
      setAlert(formAlert, 'Periksa kembali isian yang ditandai di bawah.', 'error');
    } else if (error.status === 403) {
      setAlert(formAlert, 'Akses ditolak. Hanya akun dengan role creator yang dapat mengelola konten.', 'error');
    } else if (error.status === 404) {
      setAlert(formAlert, 'Konten tidak ditemukan. Mungkin sudah dihapus; daftar akan dimuat ulang.', 'error');
      resetForm();
      await loadContents(state.page);
    } else if (error.status !== 401) {
      setAlert(formAlert, error.message || 'Gagal menyimpan konten. Coba lagi.', 'error');
    }
  } finally {
    setSubmitting(false);
  }
}

async function deleteContent(id, button) {
  const item = state.items.get(Number(id));
  if (!item) return;

  const confirmed = window.confirm(
    `Hapus konten "${item.title}"?\n\nTindakan ini tidak dapat dibatalkan.`
  );
  if (!confirmed) return;

  const originalMarkup = button.innerHTML;
  button.disabled = true;
  button.textContent = 'Menghapus...';

  try {
    await apiFetch(`/contents/${id}`, { method: 'DELETE' });
    toast('Konten berhasil dihapus.', 'success');

    if (state.editingId === Number(id)) resetForm();

    const nextPage =
      state.itemsOnPage === 1 && state.page > 1 ? state.page - 1 : state.page;
    await loadContents(nextPage);
  } catch (error) {
    button.disabled = false;
    button.innerHTML = originalMarkup;

    if (error.status === 404) {
      toast('Konten sudah tidak ditemukan. Memuat ulang daftar...', 'error');
      await loadContents(state.page);
    } else if (error.status === 403) {
      toast('Akses ditolak. Hanya creator yang dapat menghapus konten.', 'error');
    } else if (error.status !== 401) {
      toast(error.message || 'Gagal menghapus konten.', 'error');
    }
  }
}

// ---------------------------------------------------------------------------
// Event binding
// ---------------------------------------------------------------------------
function bindEvents() {
  form.addEventListener('submit', handleSubmit);

  cancelBtn.addEventListener('click', () => resetForm());

  fileInput.addEventListener('change', () => {
    const errorEl = form.querySelector('#error-thumbnail');
    if (errorEl) errorEl.textContent = '';
    fileInput.removeAttribute('aria-invalid');

    const file = fileInput.files?.[0];

    if (!file) {
      if (state.editingItem?.thumbnail) {
        showPreview(
          state.editingItem.thumbnail,
          'Cover saat ini',
          'Pilih file baru untuk mengganti cover',
          'existing'
        );
      } else {
        resetPreview();
      }
      return;
    }

    revokePreviewUrl();
    previewObjectUrl = URL.createObjectURL(file);
    showPreview(
      previewObjectUrl,
      file.name,
      `${(file.type || 'gambar').replace('image/', '').toUpperCase()} · ${formatFileSize(file.size)}`,
      'file'
    );
  });

  previewImg.addEventListener('error', () => {
    // Cover lama dari server bisa saja sudah tidak tersedia.
    if (previewImg.dataset.kind === 'existing') {
      uploadPreview.hidden = true;
      uploadEmpty.hidden = false;
      uploadZone.classList.remove('has-preview');
    }
  });

  listEl.addEventListener('click', async (event) => {
    const retry = event.target.closest('[data-action="retry-list"]');
    if (retry) {
      loadContents(state.page);
      return;
    }

    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const id = Number(button.dataset.id);

    if (button.dataset.action === 'edit') {
      const item = state.items.get(id);
      if (item) enterEditMode(item);
    } else if (button.dataset.action === 'delete') {
      await deleteContent(id, button);
    }
  });

  paginationEl.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-page]');
    if (!button || button.disabled) return;
    const page = Number(button.dataset.page);
    if (!Number.isFinite(page) || page < 1 || page === state.page) return;
    loadContents(page);
  });

  refreshBtn.addEventListener('click', async () => {
    refreshBtn.disabled = true;
    refreshBtn.classList.add('is-spinning');
    await loadContents(state.page);
    refreshBtn.disabled = false;
    refreshBtn.classList.remove('is-spinning');
  });
}

// ---------------------------------------------------------------------------
// Bootstrap: validasi sesi ke backend sebelum menampilkan halaman
// ---------------------------------------------------------------------------
async function bootstrap() {
  try {
    const result = await apiFetch('/auth/me');
    const user = result?.data ?? result;

    if (!user || user.role !== 'creator') {
      window.location.replace('/index.html?forbidden=1');
      return;
    }

    gate.hidden = true;
    app.hidden = false;

    bindEvents();
    await loadContents(1);
  } catch (error) {
    // 401 sudah ditangani apiFetch (hapus sesi -> halaman login).
    if (error.status === 401) return;

    gate.innerHTML = `
      <div class="gate-box">
        <div class="empty-mark" aria-hidden="true">${icons.alert}</div>
        <p>Gagal memeriksa sesi: ${escapeHtml(error.message || 'terjadi kesalahan')}</p>
        <button type="button" class="btn btn-primary btn-sm" id="gate-retry-btn">Coba lagi</button>
        <a class="btn btn-ghost btn-sm" href="/login.html">Ke halaman login</a>
      </div>`;

    gate.querySelector('#gate-retry-btn')?.addEventListener('click', () => {
      window.location.reload();
    });
  }
}

bootstrap();
