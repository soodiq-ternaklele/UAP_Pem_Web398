import { apiFetch } from './api.js';
import { getToken, saveSession, clearSession } from './session.js';

/**
 * POST /auth/login
 * Response backend: { token, access_token, token_type, expires_in, user }
 * Token diambil dari result.token, role dari result.user.role.
 */
export async function login(email, password) {
  const result = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

  const token = result?.token || result?.access_token;
  const user = result?.user;

  if (!token || !user) {
    throw new Error('Respons login dari server tidak lengkap.');
  }

  saveSession({ token, user });
  return user;
}

/**
 * POST /auth/register
 * Payload: { name, email, password, password_confirmation }
 */
export async function register(payload) {
  return apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Logout: panggil endpoint Laravel agar token di-blacklist,
 * lalu bersihkan localStorage dan kembali ke halaman login.
 * Token tetap dihapus meskipun request logout gagal (finally).
 */
export async function logout() {
  const token = getToken();

  try {
    if (token) {
      await apiFetch('/auth/logout', { method: 'POST' });
    }
  } catch (error) {
    console.warn('Endpoint logout tidak dapat dihubungi:', error);
  } finally {
    clearSession();
    window.location.replace('/login.html?reason=logout');
  }
}
