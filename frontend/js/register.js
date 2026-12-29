import './theme.js';
import { register } from './auth.js';
import {
  initHeader,
  clearFormErrors,
  showFieldErrors,
  setAlert,
  hideAlert,
  setButtonLoading,
  initPasswordToggles,
} from './ui.js';

initHeader({ active: '' });
initPasswordToggles();

const form = document.querySelector('#register-form');
const alertEl = document.querySelector('#register-alert');
const submitBtn = document.querySelector('#register-submit');

let isRedirecting = false;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (isRedirecting) return;

  clearFormErrors(form);
  hideAlert(alertEl);

  const payload = {
    name: form.name.value.trim(),
    email: form.email.value.trim(),
    password: form.password.value,
    password_confirmation: form.password_confirmation.value,
  };

  setButtonLoading(submitBtn, true, 'Membuat akun...');

  try {
    await register(payload);
    isRedirecting = true;

    setAlert(
      alertEl,
      'Registrasi berhasil! Akun baru dibuat dengan role user. Mengalihkan ke halaman login...',
      'success'
    );
    form.reset();

    const query = new URLSearchParams({ registered: '1', email: payload.email });
    window.setTimeout(() => {
      window.location.href = `/login.html?${query.toString()}`;
    }, 1300);
  } catch (error) {
    if (error.status === 422 && error.errors) {
      showFieldErrors(form, error.errors);
      setAlert(alertEl, 'Periksa kembali data yang ditandai di bawah.', 'error');
    } else {
      setAlert(alertEl, error.message || 'Registrasi gagal. Coba lagi.', 'error');
    }
    setButtonLoading(submitBtn, false);
  }
});
