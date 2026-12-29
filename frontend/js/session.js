export const STORAGE_KEYS = {
  token: 'token',
  role: 'userRole',
  user: 'user',
};

export function getToken() {
  return localStorage.getItem(STORAGE_KEYS.token);
}

export function getRole() {
  return localStorage.getItem(STORAGE_KEYS.role);
}

export function getUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.user);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession({ token, user }) {
  localStorage.setItem(STORAGE_KEYS.token, token);
  localStorage.setItem(STORAGE_KEYS.role, user.role);
  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.role);
  localStorage.removeItem(STORAGE_KEYS.user);
}
