/**
 * Satu-satunya sumber alamat backend.
 * Ubah lewat frontend/.env (VITE_API_BASE_URL), bukan di file lain.
 */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api'
).replace(/\/+$/, '');
