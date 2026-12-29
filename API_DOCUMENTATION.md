# Dokumentasi API FlipPlay

REST API untuk aplikasi FlipPlay (Demo Modul 5). Backend dibangun dengan **Laravel 12** dan autentikasi **JWT** (`php-open-source-saver/jwt-auth`).

- **Base URL lokal:** `http://127.0.0.1:8000/api`
- **Format data:** JSON (`Accept: application/json`, `Content-Type: application/json`) kecuali upload/update konten yang memakai `multipart/form-data`.
- **Koleksi Postman:** [`FlipPlay.postman_collection.json`](FlipPlay.postman_collection.json)

---

## 1. Autentikasi dan Otorisasi

### 1.1 JWT Bearer Token

1. Login melalui `POST /auth/login` untuk mendapatkan token.
2. Sertakan token pada header request terproteksi:

```http
Authorization: Bearer <token>
Accept: application/json
```

- Algoritma default: `HS256` (`JWT_ALGO`).
- Masa berlaku default: 60 menit (`JWT_TTL=60`), ditampilkan sebagai `expires_in: 3600` detik.
- Respons login menyediakan `token` dan `access_token` dengan nilai yang sama agar kompatibel dengan berbagai klien.
- Logout memanggil `POST /auth/logout`; token di-blacklist sehingga tidak dapat dipakai kembali (request berikutnya mendapat 401).
- Frontend menyimpan token dan data user di `localStorage` (khusus demo).

### 1.2 Role

| Role | Asal | Hak akses |
| --- | --- | --- |
| `user` | Registrasi publik (`POST /auth/register`), akun demo | Baca konten publik, akses endpoint `/auth/me` dan `/auth/logout` |
| `creator` | Seeder (`kreator@flipplay.com`) | Semua hak `user` + CRUD konten (`POST`, `PUT/PATCH`, `DELETE`) |

Registrasi selalu memaksa `role = "user"`; field `role` yang dikirim klien diabaikan. Otorisasi role ditegakkan di backend dengan middleware `auth:api` dan `role:creator` (`app/Http/Middleware/CheckRole.php`).

### 1.3 Matriks Endpoint

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Publik | Registrasi akun role `user` |
| `POST` | `/auth/login` | Publik | Login, mengembalikan JWT |
| `GET` | `/auth/me` | Token valid | Profil user yang sedang login |
| `POST` | `/auth/logout` | Token valid | Nonaktifkan token saat ini |
| `GET` | `/contents` | Publik | Daftar konten (paginasi + pencarian) |
| `GET` | `/contents/{content}` | Publik | Detail satu konten |
| `POST` | `/contents` | `creator` | Tambah konten + upload cover opsional |
| `PUT`, `PATCH` | `/contents/{content}` | `creator` | Perbarui konten + ganti cover opsional |
| `DELETE` | `/contents/{content}` | `creator` | Hapus konten beserta cover-nya |

### 1.4 Format Respons Umum

Respons sukses berupa JSON. Resource tunggal dibungkus `data`; daftar berisi `data`, `links`, dan `meta`.

```json
{
  "message": "Pesan opsional",
  "data": {}
}
```

Format error:

| Status | Kondisi | Contoh body |
| --- | --- | --- |
| `401` | Token tidak ada/tidak valid/kedaluwarsa (middleware `auth:api`) | `{"message":"Unauthenticated."}` |
| `401` | Email/password salah saat login | `{"message":"Email atau password salah."}` |
| `403` | Token valid tetapi role bukan `creator` pada endpoint Creator Studio | `{"message":"Akses ditolak. Anda tidak memiliki hak akses."}` |
| `404` | Konten tidak ditemukan | `{"message":"Konten tidak ditemukan."}` |
| `404` | Endpoint tidak ada | `{"message":"Endpoint tidak ditemukan."}` |
| `422` | Validasi gagal; detail per field ada di `errors` | Lihat contoh di bawah |
| `500` | Kesalahan server | JSON error; detail stack trace hanya muncul bila `APP_DEBUG=true` |

Contoh error validasi `422`:

```json
{
  "message": "Judul konten wajib diisi. (and 2 more errors)",
  "errors": {
    "title": ["Judul konten wajib diisi."],
    "type": ["Jenis konten wajib diisi."],
    "genre": ["Genre konten wajib diisi."]
  }
}
```

> Di lingkungan produksi set `APP_DEBUG=false` dan jangan tampilkan stack trace.

---

## 2. Autentikasi

### 2.1 Registrasi — `POST /auth/register`

- **Akses:** publik
- **Body JSON:**

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `name` | string | Ya | Maks. 255 karakter |
| `email` | string | Ya | Format email valid, unik di tabel `users` |
| `password` | string | Ya | Minimal 8 karakter, harus sama dengan `password_confirmation` |
| `password_confirmation` | string | Ya | Konfirmasi password |

Contoh request:

```json
{
  "name": "Peserta Demo",
  "email": "peserta@example.com",
  "password": "password123",
  "password_confirmation": "password123"
}
```

**Respons `201 Created`:**

```json
{
  "message": "Registrasi berhasil.",
  "user": {
    "id": 7,
    "name": "Peserta Demo",
    "email": "peserta@example.com",
    "role": "user"
  }
}
```

**Respons `422 Unprocessable Entity`** jika field kosong/tidak valid, email sudah terdaftar, atau konfirmasi password tidak cocok. Contoh pesan: `Email sudah terdaftar.`, `Password minimal 8 karakter.`, `Konfirmasi password tidak cocok.`

---

### 2.2 Login — `POST /auth/login`

- **Akses:** publik
- **Body JSON:**

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `email` | string | Ya | Format email valid |
| `password` | string | Ya | Password akun |

Contoh request:

```json
{
  "email": "kreator@flipplay.com",
  "password": "password"
}
```

**Respons `200 OK`:**

```json
{
  "message": "Login berhasil.",
  "token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...<token>",
  "access_token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...<token>",
  "token_type": "bearer",
  "expires_in": 3600,
  "user": {
    "id": 4,
    "name": "Creator FlipPlay",
    "email": "kreator@flipplay.com",
    "role": "creator"
  }
}
```

- Simpan `token` (atau `access_token`) dan `user.role`.
- **Respons `401 Unauthorized`:** `{"message":"Email atau password salah."}`.
- **Respons `422`:** jika format email/password tidak valid.

---

### 2.3 Profil User — `GET /auth/me`

- **Akses:** token valid (semua role)
- **Header:** `Authorization: Bearer <token>`

**Respons `200 OK`:**

```json
{
  "data": {
    "id": 4,
    "name": "Creator FlipPlay",
    "email": "kreator@flipplay.com",
    "role": "creator"
  }
}
```

**Respons `401`:** token tidak ada, tidak valid, sudah logout, atau kedaluwarsa.

---

### 2.4 Logout — `POST /auth/logout`

- **Akses:** token valid (semua role)
- **Header:** `Authorization: Bearer <token>`
- **Body:** tidak ada

**Respons `200 OK`:**

```json
{
  "message": "Berhasil logout. Token telah dinonaktifkan."
}
```

Token yang digunakan langsung di-blacklist. Memakai token tersebut lagi ke endpoint terproteksi menghasilkan `401 Unauthenticated.`

---

## 3. Konten

Model konten (`Media`) memiliki field: `id`, `title`, `type`, `genre`, `thumbnail_path` (path relatif di disk `public`), `created_at`, `updated_at`.

Representasi resource konten:

```json
{
  "id": 8,
  "title": "AADO newgen",
  "type": "Movie",
  "genre": "Drama",
  "thumbnail": "http://127.0.0.1:8000/storage/contents/0rMmY8NNO3wBkvSSON5XiJbvGVOhghUMDAr1g6jM.jpg",
  "thumbnail_path": "contents/0rMmY8NNO3wBkvSSON5XiJbvGVOhghUMDAr1g6jM.jpg",
  "created_at": "2026-12-10T13:14:27.000000Z",
  "updated_at": "2026-12-10T13:14:27.000000Z"
}
```

- `thumbnail` adalah URL publik siap pakai (atau `null` jika tidak ada cover).
- `thumbnail_path` adalah path file di `storage/app/public` (mis. `contents/namafile.jpg`) dan bisa `null`.
- Cover baru disimpan ke `storage/app/public/contents` dan diakses lewat `public/storage/contents/...`.

### 3.1 Daftar Konten — `GET /contents`

- **Akses:** publik
- **Query string (opsional):**

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `search` | string | Pencarian `LIKE` pada `title`, `genre`, atau `type` |
| `page` | integer | Nomor halaman (default `1`) |

- Urutan: terbaru (`created_at` menurun).
- Jumlah per halaman: **8**.
- `links` mempertahankan query `search` (`withQueryString`).

Contoh: `GET /contents?search=AADO&page=1`

**Respons `200 OK`:**

```json
{
  "data": [
    {
      "id": 8,
      "title": "AADO newgen",
      "type": "Movie",
      "genre": "Drama",
      "thumbnail": "http://127.0.0.1:8000/storage/contents/0rMmY8NNO3wBkvSSON5XiJbvGVOhghUMDAr1g6jM.jpg",
      "thumbnail_path": "contents/0rMmY8NNO3wBkvSSON5XiJbvGVOhghUMDAr1g6jM.jpg",
      "created_at": "2026-12-10T13:14:27.000000Z",
      "updated_at": "2026-12-10T13:14:27.000000Z"
    },
    {
      "id": 7,
      "title": "AADO NEW",
      "type": "Movie",
      "genre": "Drama",
      "thumbnail": "http://127.0.0.1:8000/storage/contents/7pJgjuBfxbN9KLewTFo44IqOgyZVmwcq5fmAjNmm.jpg",
      "thumbnail_path": "contents/7pJgjuBfxbN9KLewTFo44IqOgyZVmwcq5fmAjNmm.jpg",
      "created_at": "2026-12-10T13:03:12.000000Z",
      "updated_at": "2026-12-10T13:03:12.000000Z"
    }
  ],
  "links": {
    "first": "http://127.0.0.1:8000/api/contents?search=AADO&page=1",
    "last": "http://127.0.0.1:8000/api/contents?search=AADO&page=1",
    "prev": null,
    "next": null
  },
  "meta": {
    "current_page": 1,
    "from": 1,
    "last_page": 1,
    "links": [
      {
        "url": null,
        "label": "&laquo; Previous",
        "page": null,
        "active": false
      },
      {
        "url": "http://127.0.0.1:8000/api/contents?search=AADO&page=1",
        "label": "1",
        "page": 1,
        "active": true
      },
      {
        "url": null,
        "label": "Next &raquo;",
        "page": null,
        "active": false
      }
    ],
    "path": "http://127.0.0.1:8000/api/contents",
    "per_page": 8,
    "to": 3,
    "total": 3
  }
}
```

Jika tidak ada hasil, `data` berupa array kosong dan `meta.total` bernilai `0`.

---

### 3.2 Detail Konten — `GET /contents/{content}`

- **Akses:** publik
- **Path parameter:** `content` = ID konten (integer).

**Respons `200 OK`:**

```json
{
  "data": {
    "id": 8,
    "title": "AADO newgen",
    "type": "Movie",
    "genre": "Drama",
    "thumbnail": "http://127.0.0.1:8000/storage/contents/0rMmY8NNO3wBkvSSON5XiJbvGVOhghUMDAr1g6jM.jpg",
    "thumbnail_path": "contents/0rMmY8NNO3wBkvSSON5XiJbvGVOhghUMDAr1g6jM.jpg",
    "created_at": "2026-12-10T13:14:27.000000Z",
    "updated_at": "2026-12-10T13:14:27.000000Z"
  }
}
```

**Respons `404 Not Found`:**

```json
{
  "message": "Konten tidak ditemukan."
}
```

---

### 3.3 Tambah Konten — `POST /contents`

- **Akses:** token JWT dengan role `creator`
- **Content-Type:** `multipart/form-data` (dengan cover) atau `application/json` (tanpa cover)

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `title` | string | Ya | Maks. 255, unik di tabel `media` |
| `type` | string | Ya | Maks. 50 (mis. `movie`, `video`, `series`, `podcast`) |
| `genre` | string | Ya | Maks. 100 (mis. `Drama`, `Komedi`) |
| `thumbnail` | file | Tidak | Gambar `jpg`, `jpeg`, `png`, atau `webp`, maks. **10 MB** |

Contoh request multipart (curl):

```bash
curl -X POST "http://127.0.0.1:8000/api/contents" \
  -H "Authorization: Bearer <TOKEN_CREATOR>" \
  -H "Accept: application/json" \
  -F "title=Senja di Ujung Kota" \
  -F "type=movie" \
  -F "genre=Drama" \
  -F "thumbnail=@C:/path/cover.jpg"
```

> Di PowerShell gunakan `curl.exe` (bukan alias `curl`). Jangan menulis header `Content-Type` multipart secara manual; biarkan klien menambahkan boundary.

**Respons `201 Created`:**

```json
{
  "data": {
    "id": 10,
    "title": "Senja di Ujung Kota",
    "type": "movie",
    "genre": "Drama",
    "thumbnail": "http://127.0.0.1:8000/storage/contents/abc123contoh.jpg",
    "thumbnail_path": "contents/abc123contoh.jpg",
    "created_at": "2026-12-24T08:00:00.000000Z",
    "updated_at": "2026-12-24T08:00:00.000000Z"
  }
}
```

Tanpa file cover, `thumbnail` dan `thumbnail_path` bernilai `null`. Field `thumbnail` juga boleh dihilangkan.

**Respons error:**

- `401` — token tidak ada / tidak valid.
- `403` — token role `user`: `{"message":"Akses ditolak. Anda tidak memiliki hak akses."}`.
- `422` — validasi gagal, misalnya judul sudah dipakai (`Judul konten sudah digunakan.`), tipe/genre kosong, file bukan gambar (`File harus berupa gambar.`), format salah (`Format gambar yang diizinkan: jpg, jpeg, png, webp.`), atau file terlalu besar (`Ukuran gambar maksimal 10 MB.`).

---

### 3.4 Perbarui Konten — `PUT|PATCH /contents/{content}`

- **Akses:** token JWT dengan role `creator`
- **Path parameter:** `content` = ID konten.

**Mode JSON** (tanpa upload file): gunakan `PATCH` atau `PUT` dengan body JSON. Semua field bersifat opsional (`sometimes`) dan hanya field yang dikirim yang diubah.

```bash
curl -X PATCH "http://127.0.0.1:8000/api/contents/10" \
  -H "Authorization: Bearer <TOKEN_CREATOR>" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d "{\"title\":\"Senja di Ujung Kota (Remastered)\",\"genre\":\"Drama\"}"
```

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `title` | string | Tidak* | Maks. 255, unik selain konten ini sendiri |
| `type` | string | Tidak* | Maks. 50 |
| `genre` | string | Tidak* | Maks. 100 |
| `thumbnail` | file | Tidak | `jpg`, `jpeg`, `png`, `webp`, maks. 10 MB |

\* Opsional saat update; jika dikirim tidak boleh kosong.

**Mode multipart dengan cover (direkomendasikan untuk upload):** karena PHP tidak memproses file pada request `PATCH`/`PUT` multipart secara native, gunakan `POST` dengan field `_method=PATCH` (method spoofing Laravel). Frontend FlipPlay memakai pola ini.

```bash
curl -X POST "http://127.0.0.1:8000/api/contents/10" \
  -H "Authorization: Bearer <TOKEN_CREATOR>" \
  -H "Accept: application/json" \
  -F "_method=PATCH" \
  -F "title=Senja di Ujung Kota (Remastered)" \
  -F "type=movie" \
  -F "genre=Drama" \
  -F "thumbnail=@C:/path/cover-baru.jpg"
```

Perilaku penting:

- **Dengan file `thumbnail` baru:** file baru disimpan ke `storage/app/public/contents`, cover lama dihapus dari disk, dan `thumbnail_path` diperbarui.
- **Tanpa file `thumbnail` (field tidak dikirim/kosong):** cover lama **dipertahankan**; tidak ada file yang dihapus.
- `_method` juga menerima `PUT` (`_method=PUT`).

**Respons `200 OK`:** resource konten terbaru (dibungkus `data`), format sama dengan respons tambah konten.

**Respons error:** `401` (token), `403` (bukan creator), `404` (`Konten tidak ditemukan.`), `422` (validasi).

---

### 3.5 Hapus Konten — `DELETE /contents/{content}`

- **Akses:** token JWT dengan role `creator`
- **Path parameter:** `content` = ID konten.

```bash
curl -X DELETE "http://127.0.0.1:8000/api/contents/10" \
  -H "Authorization: Bearer <TOKEN_CREATOR>" \
  -H "Accept: application/json"
```

**Respons `200 OK`:**

```json
{
  "message": "Konten berhasil dihapus."
}
```

Konten dihapus dari database; jika memiliki cover, file cover juga dihapus dari `storage/app/public`.

**Respons error:** `401` (token), `403` (bukan creator), `404` (`Konten tidak ditemukan.`).

---

## 4. Ringkasan Aturan Validasi

| Endpoint | Field | Aturan |
| --- | --- | --- |
| `POST /auth/register` | `name` | required, string, max 255 |
| | `email` | required, email, unique `users` |
| | `password` | required, string, min 8, confirmed |
| `POST /auth/login` | `email` | required, email |
| | `password` | required, string |
| `POST /contents` | `title` | required, string, max 255, unique `media.title` |
| | `type` | required, string, max 50 |
| | `genre` | required, string, max 100 |
| | `thumbnail` | nullable, image, mimes `jpg,jpeg,png,webp`, max 10240 KB |
| `PUT/PATCH /contents/{id}` | `title` | sometimes, string, max 255, unique `media.title` (kecuali id ini) |
| | `type` | sometimes, string, max 50 |
| | `genre` | sometimes, string, max 100 |
| | `thumbnail` | nullable, image, mimes `jpg,jpeg,png,webp`, max 10240 KB |

---

## 5. Alur Pengujian Cepat (PowerShell / curl)

1. **Login creator** → simpan token:

   ```powershell
   $login = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/auth/login" `
     -ContentType "application/json" `
     -Body (@{ email = "kreator@flipplay.com"; password = "password" } | ConvertTo-Json)
   $token = $login.token
   ```

2. **Lihat katalog publik:**

   ```powershell
   Invoke-RestMethod "http://127.0.0.1:8000/api/contents" | ConvertTo-Json -Depth 6
   ```

3. **Tambah konten (multipart):**

   ```powershell
   curl.exe -X POST "http://127.0.0.1:8000/api/contents" `
     -H "Authorization: Bearer $token" -H "Accept: application/json" `
     -F "title=Konten Uji" -F "type=movie" -F "genre=Drama" `
     -F "thumbnail=@C:/path/cover.jpg"
   ```

4. **Update tanpa mengganti cover:**

   ```powershell
   curl.exe -X POST "http://127.0.0.1:8000/api/contents/<ID>" `
     -H "Authorization: Bearer $token" -H "Accept: application/json" `
     -F "_method=PATCH" -F "title=Konten Uji Diperbarui"
   ```

5. **Hapus konten:**

   ```powershell
   Invoke-RestMethod -Method Delete -Uri "http://127.0.0.1:8000/api/contents/<ID>" `
     -Headers @{ Authorization = "Bearer $token"; Accept = "application/json" }
   ```

6. **Uji otorisasi:**

   - Login sebagai `demo@flipplay.com / password` (role `user`), lalu coba `POST /contents` → harus **403**.
   - Tanpa header `Authorization`, coba `POST /contents` → harus **401**.
   - Setelah logout, pakai token lama ke `GET /auth/me` → harus **401**.

Untuk pengujian terstruktur, impor `FlipPlay.postman_collection.json` ke Postman: jalankan **Login** (token tersimpan otomatis), **Create Content** (ID tersimpan otomatis), lalu **Update** dan **Delete**.
