# ER Studio Store (`er-store`)

> **Sistem Informasi Manajemen Data, Inventaris Akun Host, Modal, & Cashflow** untuk operasional toko akun digital **ER Studio** (Gemini Pro / Google One Family).

Dibangun dengan **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS v4**, dan **Dual SQLite / Cloudflare D1 Adapter**. Dirancang khusus untuk **2 Admin (Rico & Evan)** dengan beban server seminimal mungkin agar berjalan lancar di **Cloudflare Free Tier**.

---

## Fitur Utama

| Modul | Deskripsi |
| :--- | :--- |
| **Dashboard Ringkasan** | Current Balance kas, Total Inflow/Outflow, Pelanggan Aktif, Kapasitas Slot Family per host, Dividen Evan vs Rico, alert *Expired tapi Masih di Family*, dan *Hampir Habis (≤ 30 Hari)*. |
| **Sewa Akun (Subscriptions)** | Manajemen penjualan lengkap (`Email Slot`, `Still in Family?`, `Account Type` Sharing 1 slot / Personal 5 slot, `User Email`, `Phone No.`, `Duration`, `Start/End Date`, `Days Left` otomatis, `Status` otomatis, `Total Price Paid`, `Comments`), tab **Current & Arsip**, inline toggle, **Quick Extend (+1 bln)**, editor **Price List**, dan **Export CSV**. |
| **Master Akun (Host Accounts)** | Inventaris akun host (`Accounts`, `Password Type`, `2 FA`, `Auth Activated`, `Promo Claimed/Expired`, `Start Date`, `Tier/Plan`, `Duration`, `Access Via`, `Reimburse`, `Claim Using`, `Price`, `Slot Terisi` live otomatis, `Max Slot`). |
| **Modal & Outflow (Expenses)** | Pencatatan pembelian akun & biaya maintenance (`Date`, `Cost Description`, `Qty`, `Unit`, `Price/Qty`, `Total Price` otomatis, `Bayar ke siapa?`, `Udah dibayar belum?`, `Comments`). |
| **Cashflow Kas ER Studio** | Buku kas dengan **Running Balance**, baris `AUTO - UPDATE` yang otomatis tersinkronisasi dari omzet penjualan & total modal, serta fitur **Bagi Dividen (Evan & Rico)** dalam 1 request atomik. |
| **Tracker 365 Hari** | Visualisasi timeline 12 bulan untuk seluruh langganan aktif & expired per tahun + kalkulator **Split 50/50 Evan & Rico**. |
| **Multiuser & Audit Log** | 2 akun admin independen (`rico` & `evan`), manajemen nama/password, dan **Audit Log** otomatis untuk setiap aksi `LOGIN`, `CREATE`, `UPDATE`, `DELETE`, `AUTH`. |

---

## Arsitektur & Optimasi Free Tier

```mermaid
flowchart LR
    Browser["Browser (React + StoreContext)"]
    MW["Edge Middleware (HMAC Session Guard)"]
    API["Next.js App Router API + Idempotency-Key"]
    D1["Cloudflare D1 (Production)"]
    SQLite["Local node:sqlite (Development)"]

    Browser -->|"1x GET /api/bootstrap + Mutations w/ Idempotency-Key"| MW
    MW -->|"401 Unauthorized (0 DB hits)"| Browser
    MW -->|"Valid Session"| API
    API -->|"Batched Queries"| D1
    API -->|"Local Fallback"| SQLite
```

### Mengapa Beban Server Sangat Rendah?
1. **1-Request Batched Bootstrap (`/api/bootstrap`)**: Seluruh 7 tabel dimuat sekaligus dalam **1 HTTP request (= 1 D1 batch round-trip)** saat login.
2. **0 Server Request saat Navigasi & Pencarian**: Pindah tab, ketik search, ganti filter status/host, dan ganti tahun di Tracker 365 Hari berjalan **100% di memori browser** melalui `StoreContext`.
3. **Edge Middleware Auth Rejection**: Request tanpa cookie valid langsung ditolak (`401`) di Edge Middleware **sebelum menyentuh route handler atau D1**.
4. **Native Web Crypto (`crypto.subtle`)**: Password hashing (`PBKDF2-SHA256`) dan session signing (`HMAC-SHA256`) berjalan native di Cloudflare Workers & Node.js (< 2ms CPU).

---

## Keamanan, Session, & Idempotency-Key

- **Defense-in-Depth Auth**:
  - **Layer 1 (Edge Middleware)**: Memverifikasi tanda tangan HMAC-SHA256 & expiry cookie `er_store_session` pada semua `/api/*` (kecuali `/api/auth/login` & `/api/auth/logout`). Cookie rusak/expired otomatis dihapus.
  - **Layer 2 (Route Handler)**: Setiap endpoint tetap memanggil `requireAuth()`.
  - **Layer 3 (SSR Page Guard + Client 401 Listener)**: Halaman utama (`src/app/page.tsx`) memverifikasi session + keberadaan user di database pada SSR; di browser, respons `401` apa pun langsung mengembalikan user ke halaman login.
- **Idempotency-Key Protection**:
  - Setiap request `POST`, `PUT`, dan `DELETE` mengirim header `Idempotency-Key: <uuid>`.
  - Request duplikat (double-click atau retry jaringan) dalam 24 jam mengembalikan respons tersimpan dengan header `X-Idempotent-Replay: true` tanpa menulis ulang ke database.

---

## Daftar API Endpoints

Semua endpoint di bawah ini **wajib login** (kecuali `login` & `logout`) dan mengembalikan `401 Unauthorized` jika belum terautentikasi.

| Endpoint | Methods | Keterangan |
| :--- | :--- | :--- |
| `/api/auth/login` | `POST` | Login admin (`rico` / `evan`), set HTTP-only signed cookie |
| `/api/auth/logout` | `POST` | Hapus session cookie |
| `/api/auth/me` | `GET` | Verifikasi session aktif & ambil profil terbaru dari DB |
| `/api/auth/users` | `GET`, `PUT` | Daftar admin & ubah nama tampilan / password |
| `/api/bootstrap` | `GET` | **1-request batched sync** seluruh data aplikasi |
| `/api/dashboard` | `GET` | Ringkasan KPI, kapasitas slot, dividen, dan alert |
| `/api/subscriptions` | `GET`, `POST`, `PUT`, `DELETE` | CRUD data sewa akun (mendukung `Idempotency-Key`) |
| `/api/host-accounts` | `GET`, `POST`, `PUT`, `DELETE` | CRUD master akun host & kapasitas slot |
| `/api/expenses` | `GET`, `POST`, `PUT`, `DELETE` | CRUD modal & biaya operasional |
| `/api/cashflow` | `GET`, `POST`, `PUT`, `DELETE` | Buku kas + `mode: "dividend_split"` atomik |
| `/api/price-list` | `GET`, `PUT` | Lihat & ubah daftar harga Sharing / Personal |
| `/api/audit-logs` | `GET` | Riwayat aktivitas admin |
| `/api/export` | `GET` | Export CSV (`?type=subscriptions\|subscriptions-archive\|host-accounts\|expenses\|cashflow`) |

---

## Menjalankan di Lokal

Prasyarat: **Node.js 22.5+ / 24+** (menggunakan built-in `node:sqlite`, tanpa setup database eksternal).

```bash
git clone https://github.com/rafaelatantya/er-store.git
cd er-store
npm install
npm run dev
```

Buka `http://localhost:3000`. File database `data/er-store.db` akan otomatis dibuat dan diisi data awal ER Studio saat pertama kali dijalankan.

### Akun Admin Default
- **Rico**: username `rico` | password `erstudio-rico`
- **Evan**: username `evan` | password `erstudio-evan`

> **Penting:** Segera ubah password default melalui menu **Admin & Audit Log** setelah login pertama kali.

---

## Deploy ke Cloudflare Pages / Workers + D1 (Free Tier)

1. **Login Wrangler & buat database D1 gratis**:
   ```bash
   npx wrangler login
   npx wrangler d1 create er-store-db
   ```
   Salin nilai `database_id` yang dihasilkan ke file `wrangler.jsonc`.

2. **Jalankan migrasi skema D1**:
   ```bash
   npm run db:migrate:remote
   ```

3. **Set secret key untuk signing cookie session & deploy**:
   ```bash
   npx wrangler secret put ER_STORE_AUTH_SECRET
   npm run cf:deploy
   ```

Saat aplikasi pertama kali diakses di Cloudflare, seluruh data awal ER Studio (2 admin, 19 akun host, 24+35 data sewa, 11 modal, 9 cashflow, dan price list) akan otomatis ter-seed ke D1.

---

## Struktur Proyek

```text
├── migrations/
│   └── 0001_init.sql          # Skema SQLite/D1 + index performa
├── src/
│   ├── middleware.ts          # Edge auth guard & security headers
│   ├── app/
│   │   ├── page.tsx           # SSR session guard entry
│   │   ├── not-found.tsx      # Halaman 404 bersih
│   │   └── api/               # REST API routes (bootstrap, CRUD, auth, export)
│   ├── context/
│   │   └── StoreContext.tsx   # Single-fetch client cache (0 request antar tab)
│   ├── components/            # UI modular (Dashboard, Sewa, Master, Modal, Cashflow, Tracker, Admin)
│   └── lib/
│       ├── db.ts              # Dual Cloudflare D1 / local node:sqlite adapter
│       ├── session-token.ts   # Pure Web Crypto PBKDF2 & HMAC-SHA256
│       ├── auth.ts            # Cookie helpers
│       ├── idempotency.ts     # Idempotency-Key middleware
│       ├── domain.ts          # Pure business logic (slot & cashflow calculations)
│       └── api-client.ts      # Client mutator w/ auto Idempotency-Key & 401 handler
├── open-next.config.ts        # Konfigurasi OpenNext Cloudflare
└── wrangler.jsonc             # Konfigurasi Cloudflare Worker & D1 binding
```
