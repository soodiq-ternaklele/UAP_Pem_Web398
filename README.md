<<<<<<< HEAD
# FlipPlay — Demo Modul 6

Aplikasi demo katalog konten **FlipPlay** yang terdiri dari REST API Laravel dengan autentikasi JWT dan frontend vanilla JavaScript (Vite). Pengguna dapat melihat katalog secara publik, sedangkan pengelolaan konten hanya dapat dilakukan oleh akun dengan role **creator** melalui Creator Studio.

## Fitur Utama

- Registrasi akun baru (role selalu `user`) dan login dengan JWT.
- Katalog konten publik: daftar, pencarian (judul/genre/tipe), paginasi, dan modal detail.
- Creator Studio: tambah konten, edit konten, hapus konten, serta unggah/ganti cover gambar.
- Otorisasi berlapis:
  - Menu Creator Studio disembunyikan untuk role `user`.
  - Route guard di frontend menolak akses langsung ke `creator-studio.html`.
  - Middleware backend (`auth:api` + `role:creator`) tetap menolak request tanpa token (401) dan role `user` (403).
- Penanganan sesi dan error terpusat di frontend (`apiFetch`): 401 (sesi berakhir), 403, 404, 422 (error validasi per field), 500, dan kegagalan koneksi.
- Penyimpanan cover di `storage/app/public/contents` dan akses publik lewat symlink `public/storage`.
- Antarmuka responsif (desktop, tablet, mobile) dengan font lokal dan tema gelap.

## Peran dan Hak Akses

| Kemampuan | Publik / `user` | `creator` |
| --- | --- | --- |
| Lihat katalog & detail konten | Ya | Ya |
| Registrasi / login | Ya | Ya (login) |
| Lihat menu Creator Studio | Tidak | Ya |
| Tambah / edit / hapus konten + unggah cover | Tidak (403) | Ya |
| Akses langsung `creator-studio.html` | Dialihkan ke beranda/login | Diizinkan |

Akun baru dari halaman registrasi selalu dibuat sebagai `user`. Promosi role hanya dapat dilakukan lewat database/seeder.

## Teknologi

- **Backend:** Laravel 12 (PHP >= 8.2), MySQL/MariaDB (atau SQLite), `php-open-source-saver/jwt-auth` 2.10 (HS256).
- **Frontend:** HTML, CSS, JavaScript ES Modules, Vite 4.5.14, font lokal Bricolage Grotesque & Plus Jakarta Sans.
- **Dokumentasi & pengujian API:** `API_DOCUMENTATION.md`, `FlipPlay.postman_collection.json`.

## Struktur Proyek

```text
.
├── flipplay-api/                     # Laravel API (backend)
├── frontend/                         # Halaman, CSS, dan JS frontend (Vite)
├── API_DOCUMENTATION.md              # Dokumentasi endpoint API
├── FlipPlay.postman_collection.json  # Koleksi Postman
└── README.md
```

## Prasyarat

- PHP **8.2+** dengan ekstensi umum Laravel (pdo_mysql/pdo_sqlite, mbstring, openssl, fileinfo, gd atau imagick untuk validasi gambar).
- **Composer** 2.x.
- **MySQL/MariaDB** yang berjalan (mis. Laragon/XAMPP) atau SQLite bila memilih alternatif.
- **Node.js 18+** dan npm.
- Git (opsional).

## Menjalankan Backend

1. Masuk ke folder backend dan pasang dependensi:

   ```powershell
   cd flipplay-api
   composer install
   ```

2. Salin env template lalu buat application key:

   ```powershell
   Copy-Item .env.example .env
   php artisan key:generate
   ```

3. Siapkan database. Buat database MySQL bernama `flipplay_dbz` (sesuaikan `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` di `.env` jika berbeda):

   ```sql
   CREATE DATABASE flipplay_dbz CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

   Alternatif SQLite: ubah `.env` menjadi `DB_CONNECTION=sqlite` dan buat file `database/database.sqlite`. Pastikan baris `DB_DATABASE`/`DB_HOST` MySQL dinonaktifkan/dihapus bila memakai SQLite.

4. Buat secret JWT:

   ```powershell
   php artisan jwt:secret
   ```

5. Buat symlink storage publik (agar cover dapat diakses dari `/storage/...`):

   ```powershell
   php artisan storage:link
   ```

6. Jalankan migrasi dan seeder (membuat akun demo `user` dan `creator`):

   ```powershell
   php artisan migrate --seed
   ```

   Katalog awal kosong pada instalasi baru; login sebagai creator lalu tambahkan konten lewat Creator Studio. Untuk mereset database pengembangan lokal: `php artisan migrate:fresh --seed` (**menghapus seluruh data**).

7. Jalankan server backend:

   ```powershell
   php artisan serve --host=127.0.0.1 --port=8000
   ```

   Cek cepat: `http://127.0.0.1:8000/api/contents` mengembalikan JSON `data`, `links`, dan `meta`.

> Jika mengubah `.env` saat server berjalan, hentikan lalu jalankan ulang server atau `php artisan config:clear`.

## Menjalankan Frontend

1. Buka terminal baru di folder `frontend/`:

   ```powershell
   cd frontend
   npm install
   Copy-Item .env.example .env
   ```

2. Pastikan isi `.env` mengarah ke backend (tanpa garis miring di akhir):

   ```env
   VITE_API_BASE_URL=http://127.0.0.1:8000/api
   ```

3. Jalankan Vite:

   ```powershell
   npm run dev
   ```

   Buka `http://127.0.0.1:5173` di browser.

Perintah lain:

- `npm run build` — build produksi ke `frontend/dist/`.
- `npm run preview` — pratinjau hasil build di `http://127.0.0.1:4173`.

Pastikan backend aktif di `127.0.0.1:8000` dan frontend di `127.0.0.1:5173` (atau sesuaikan `VITE_API_BASE_URL`). Konfigurasi CORS backend mengizinkan origin tersebut untuk `api/*` dan `storage/*`.

## Akun Demo

| Role | Email | Password | 
| --- | --- | --- | --- |
| `user` | `demo@flipplay.com` | `password` |  |
| `creator` | `kreator@flipplay.com` | `password` |  |

Kedua akun dibuat oleh `DemoUserSeeder` dan `CreatorSeeder` saat `php artisan migrate --seed`.

## Alur Demo dan Verifikasi

Skenario yang sudah diverifikasi end-to-end (frontend Playwright + pengujian API):

- **A. Pengunjung publik** — beranda menampilkan katalog, pencarian, paginasi, dan detail konten tanpa login.
- **B. Login sebagai `user`** — diarahkan ke beranda, menu Creator Studio tidak tampil. Membuka `http://127.0.0.1:5173/creator-studio.html` langsung akan dialihkan ke `/index.html?forbidden=1` dengan pesan peringatan.
- **C. Akses API dengan token `user`** — `POST/PATCH/DELETE /api/contents...` ditolak dengan **403** `Akses ditolak. Anda tidak memiliki hak akses.`
- **D. Login sebagai `creator`** — menu Creator Studio tampil. Di studio:
  - submit form kosong menampilkan error validasi per field (422);
  - tambah konten dengan cover → 201, konten dan gambar tampil di beranda;
  - edit konten dengan cover baru → cover lama diganti dan file lama dihapus;
  - edit konten tanpa memilih file → cover lama dipertahankan;
  - hapus konten dengan konfirmasi → 200 dan konten hilang dari katalog.
- **E. Registrasi, sesi, dan logout** — registrasi baru menghasilkan role `user` (validasi 422 tampil per field); sesi kedaluwarsa/token tidak valid mengarahkan ke `/login.html?reason=expired`; logout menghapus token di sisi klien dan menonaktifkannya di backend (token lama selanjutnya mendapat 401).

## Konfigurasi Environment

### Backend (`flipplay-api/.env`)

| Variabel | Keterangan |
| --- | --- |
| `APP_NAME`, `APP_ENV`, `APP_DEBUG`, `APP_URL` | Identitas dan mode aplikasi; set `APP_DEBUG=false` di produksi. |
| `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Koneksi database. |
| `JWT_SECRET` | Secret penandatangan token; diisi lewat `php artisan jwt:secret`. Jangan dibagikan. |
| `JWT_ALGO`, `JWT_TTL` | Algoritma (default `HS256`) dan masa berlaku token dalam menit (default `60` → `expires_in: 3600` detik). |

Template tanpa secret tersedia di `flipplay-api/.env.example`.

### Frontend (`frontend/.env`)

| Variabel | Keterangan |
| --- | --- |
| `VITE_API_BASE_URL` | Satu-satunya sumber alamat API, mis. `http://127.0.0.1:8000/api`. |

Template tersedia di `frontend/.env.example`. File `.env` lokal tidak boleh di-commit.

## Dokumentasi API dan Postman

- **[API_DOCUMENTATION.md](API_DOCUMENTATION.md)** — daftar endpoint, autentikasi, role, contoh request/response, serta format error.
- **[FlipPlay.postman_collection.json](FlipPlay.postman_collection.json)** — koleksi Postman siap impor.
  - Variabel koleksi: `base_url` dan `token` (token diisi otomatis oleh test script request **Login**).
  - Request **Create Content** menyimpan `content_id` dari respons untuk dipakai request **Update Content** dan **Delete Content**.
  - Pada field `thumbnail` (opsional), pilih file gambar dari komputer Anda.

## Catatan Implementasi

- **Base URL terpusat:** hanya `frontend/js/config.js` yang membaca `VITE_API_BASE_URL`.
- **`apiFetch` terpusat:** seluruh panggilan HTTP (termasuk login, registrasi, logout, dan CRUD) melewati `frontend/js/api.js`. Fungsi ini menempelkan `Authorization: Bearer <token>`, menangani `FormData` tanpa menetapkan `Content-Type` manual (boundary diisi browser), serta memetakan 401/403/404/422/500 menjadi pesan yang ramah pengguna.
- **Upload dan update:** membuat konten memakai `multipart/form-data`; update dengan file memakai `POST` + field `_method=PATCH` agar PHP memproses multipart dengan benar. Backend mempertahankan cover lama bila tidak ada file baru, dan menghapus file cover lama saat diganti atau saat konten dihapus.
- **Validasi konten:** `title` wajib & unik (maks. 255), `type` wajib (maks. 50), `genre` wajib (maks. 100), `thumbnail` opsional berupa gambar `jpg/jpeg/png/webp` maksimal 10 MB.
- **Keamanan role:** `role` tidak pernah diambil dari input registrasi; backend memaksa `user`. Pemeriksaan role dilakukan middleware `CheckRole` (`role:creator`), bukan hanya di tampilan.
- **Token:** JWT disimpan di `localStorage` untuk kebutuhan demo. Saat logout, token di-blacklist oleh `php-open-source-saver/jwt-auth`, sehingga token yang sama tidak dapat dipakai lagi.

## Troubleshooting

- **Gambar cover 404** — jalankan `php artisan storage:link` di `flipplay-api/`, lalu muat ulang halaman.
- **Frontend gagal memuat data / CORS** — pastikan backend berjalan di `http://127.0.0.1:8000`, nilai `VITE_API_BASE_URL` benar, dan setelah mengubah `.env` frontend jalankan ulang `npm run dev`.
- **401 setelah login / token selalu tidak valid** — pastikan `JWT_SECRET` sudah dibuat dengan `php artisan jwt:secret` lalu login ulang.
- **Database belum ada / koneksi ditolak** — nyalakan MySQL (mis. lewat Laragon), pastikan nama database dan kredensial di `.env` sesuai, lalu jalankan `php artisan migrate --seed`.
- **Error 419/CSRF saat memanggil API** — gunakan URL `/api/...` dan header `Accept: application/json`; route API tidak memakai CSRF token.


http://127.0.0.1:5173/creator-studio.html
=======
# UAP_Pemograman-Web-2024-398-
>>>>>>> 57476f7069f9cca968717509adcb150e772d4c26
