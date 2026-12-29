import { API_BASE_URL } from './config.js';
import { getToken, clearSession } from './session.js';

export class ApiError extends Error {
  constructor(message, { status = 0, body = null, errors = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    this.errors = errors;
  }
}

let isRedirecting = false;

function currentPage() {
  return window.location.pathname.split('/').pop() || 'index.html';
}

function handleExpiredSession() {
  clearSession();

  if (isRedirecting || currentPage() === 'login.html') return;
  isRedirecting = true;
  window.location.replace('/login.html?reason=expired');
}

/**
 * Pembungkus tunggal untuk semua request ke API FlipPlay.
 * - Menempelkan Authorization: Bearer <token>
 * - Content-Type JSON hanya untuk body non-FormData
 * - Menangani 401 (hapus sesi -> login), 403, 404, 422, 500
 */
export async function apiFetch(endpoint, options = {}) {
  const { headers: customHeaders = {}, ...rest } = options;
  const token = getToken();
  const isFormData = typeof FormData !== 'undefined' && rest.body instanceof FormData;

  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  // Jangan set Content-Type untuk FormData: browser yang menambahkan
  // multipart/form-data beserta boundary-nya.
  if (rest.body !== undefined && rest.body !== null && !isFormData) {
    const hasContentType = Object.keys(headers).some(
      (key) => key.toLowerCase() === 'content-type'
    );
    if (!hasContentType) headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...rest, headers });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server. Pastikan backend FlipPlay sedang berjalan.',
      { status: 0 }
    );
  }

  if (response.status === 401) {
    const body = await response.json().catch(() => null);
    handleExpiredSession();
    throw new ApiError(body?.message || 'Sesi berakhir. Silakan login kembali.', {
      status: 401,
      body,
    });
  }

  if (response.status === 204) return null;

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const fallbackMessage =
      {
        403: 'Akses ditolak. Anda tidak memiliki izin untuk tindakan ini.',
        404: 'Data yang dicari tidak ditemukan.',
        422: 'Data yang dikirim belum valid.',
        500: 'Terjadi kesalahan pada server. Coba beberapa saat lagi.',
      }[response.status] || 'Terjadi kesalahan pada server.';

    throw new ApiError(body?.message || fallbackMessage, {
      status: response.status,
      body,
      errors: body?.errors || null,
    });
  }

  return body;
}
