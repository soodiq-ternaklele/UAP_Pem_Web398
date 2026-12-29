import './theme.js';
import { login } from './auth.js';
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

const form = document.querySelector('#login-form');
const alertEl = document.querySelector('#login-alert');
const submitBtn = document.querySelector('#login-submit');

// Pesan dari query string (redirect setelah logout / sesi berakhir / registrasi).
const params = new URLSearchParams(window.location.search);
const reasonMessages = {
  expired: ['Sesi berakhir. Silakan login kembali.', 'warning'],
  required: ['Silakan login terlebih dahulu untuk membuka Creator Studio.', 'info'],
  logout: ['Anda telah keluar. Sampai jumpa lagi!', 'success'],
};

if (reasonMessages[params.get('reason')]) {
  const [message, type] = reasonMessages[params.get('reason')];
  setAlert(alertEl, message, type);
}

if (params.get('registered') === '1') {
  setAlert(alertEl, 'Registrasi berhasil. Silakan masuk dengan akun baru Anda.', 'success');
}

if (params.get('email')) {
  form.email.value = params.get('email');
}

// Klik akun demo -> isi form otomatis (tidak langsung submit).
document.querySelectorAll('.demo-account').forEach((button) => {
  button.addEventListener('click', () => {
    form.email.value = button.dataset.email || '';
    form.password.value = button.dataset.password || '';
    clearFormErrors(form);
    hideAlert(alertEl);
    document.querySelectorAll('.demo-account').forEach((item) => item.classList.remove('is-selected'));
    button.classList.add('is-selected');
    form.email.focus();
  });
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFormErrors(form);
  hideAlert(alertEl);

  const email = form.email.value.trim();
  const password = form.password.value;

  setButtonLoading(submitBtn, true, 'Sedang login...');

  try {
    const user = await login(email, password);
    setAlert(
      alertEl,
      `Login berhasil sebagai ${user.name} (${user.role}). Mengalihkan ke beranda...`,
      'success'
    );
    window.location.href = '/index.html';
  } catch (error) {
    if (error.status === 422 && error.errors) {
      showFieldErrors(form, error.errors);
      setAlert(alertEl, 'Periksa kembali email dan password Anda.', 'error');
    } else if (error.status === 401) {
      setAlert(alertEl, error.message || 'Email atau password salah.', 'error');
    } else {
      setAlert(alertEl, error.message || 'Login gagal. Coba lagi.', 'error');
    }
    setButtonLoading(submitBtn, false);
  }
});
