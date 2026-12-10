# ER Studio — Digital Account Store Information System (`er-store`)

Sistem Informasi manajemen data operasional untuk toko online jualan/sewa akun digital **ER Studio** (Gemini Pro / Google One Family). Dirancang khusus untuk **2 Admin (Rico & Evan)** dengan autentikasi multiuser, **Idempotency-Key**, dan arsitektur hemat beban server untuk **Cloudflare Pages / Workers + D1 (Free Tier)**.

## Optimasi Free Tier & Arsitektur

- **1-Request Batched Bootstrap (`/api/bootstrap`)**: Seluruh tabel diambil sekaligus dalam 1 HTTP request (= 1 D1 batch round-trip). Pindah tab, search, filter, dan kalkulasi di UI berjalan **100% di memori browser (0 request ke server)**.
- **Idempotency-Key (`Idempotency-Key` header + tabel `idempotency_keys`)**: Setiap mutasi (`POST`/`PUT`/`DELETE`) otomatis mengirim UUID unik. Klik ganda atau retry jaringan mengembalikan respons tersimpan (`X-Idempotent-Replay: true`) tanpa duplikasi data.
- **Dual Database Adapter (`src/lib/db.ts`)**: Otomatis memakai **Cloudflare D1 (`env.DB`)** di Cloudflare dan **local `node:sqlite`** saat dijalankan di lokal (`npm run dev`).
- **Web Crypto Auth (`crypto.subtle`)**: PBKDF2-SHA256 + HMAC-SHA256 native tanpa dependensi Node crypto berat (< 2ms CPU per request).

## Menjalankan di Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Database SQLite (`data/er-store.db`) akan otomatis dibuat dan diisi data awal saat pertama kali dijalankan.

### Akun Admin Default
- **Rico**: username `rico`, password `erstudio-rico`
- **Evan**: username `evan`, password `erstudio-evan`

## Deploy ke Cloudflare (Free Tier + D1)

1. **Login Wrangler & buat database D1 gratis**:
   ```bash
   npx wrangler login
   npx wrangler d1 create er-store-db
   ```
   Salin `database_id` yang muncul ke `wrangler.jsonc`.

2. **Jalankan migrasi skema D1**:
   ```bash
   npm run db:migrate:remote
   ```

3. **Set secret key session & deploy**:
   ```bash
   npx wrangler secret put ER_STORE_AUTH_SECRET
   npm run cf:deploy
   ```
   Saat pertama kali dibuka, seluruh data awal ER Studio (2 admin, 19 host account, 24+35 subscriptions, 11 expenses, 9 cashflow) otomatis ter-seed ke D1.
