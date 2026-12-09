# ER Studio — Digital Account Store Information System (`er-store`)

Sistem Informasi manajemen data operasional untuk toko online jualan/sewa akun digital **ER Studio** (Gemini Pro / Google One Family). Dirancang khusus untuk **2 Admin (Rico & Evan)** dengan autentikasi multiuser dan audit log lengkap.

## Fitur Utama

- **Multiuser Admin (Rico & Evan)**: Login aman dengan HTTP-only cookie session, ganti password/profil, dan Audit Log untuk setiap perubahan data.
- **Dashboard Ringkasan**: Current Balance kas, Total Inflow & Outflow, Active Subscribers, peringatan akun hampir habis (≤ 30 hari), kapasitas slot per host account, dan ringkasan dividen Evan vs Rico.
- **Sewa Akun (Subscriptions)**: Semua kolom spreadsheet (`Email Slot`, `Still in Family?`, `Account Type`, `User Email`, `Phone No.`, `Duration`, `Start Date`, `End Date`, `Days Left` otomatis, `Status`, `Total Price Paid`, `Comments`), dukungan akun Sharing (1 slot) & Personal (5 slot), tab Current & Archive (Legacy), Quick Extend, toggle inline, dan Price List terintegrasi.
- **Master Akun (Host Accounts)**: Manajemen inventaris 18+ akun host (`Accounts`, `Password type`, `2 FA`, `Authenticator activated date`, `Promo claimed?`, `Promo expired`, `Start Date`, `Tier/Plan`, `Duration`, `Access Via`, `Reimburse`, `Claim Using`, `Price`, `Slot Terisi` live, `Max Slot`).
- **Modal & Expenses (Outflow)**: Pencatatan modal beli akun & maintenance (`Date`, `Cost Description`, `Qty`, `Unit`, `Price/Qty`, `Total Price` otomatis, `Bayar ke siapa?`, `Udah dibayar belum?`, `Comments`).
- **Cashflow ER Studio**: Buku kas lengkap dengan baris **AUTO-UPDATE** yang otomatis tersinkronisasi dari Pendapatan Sewa & Modal Outflow, plus helper Pembagian Dividen (Evan & Rico) dan Running Balance.
- **Tracker 365 Hari**: Tampilan timeline/kalender langganan per tahun & kalkulator split pendapatan Evan vs Rico.
- **Export CSV**: Ekspor setiap tabel ke format CSV kapan saja.

## Menjalankan Secara Lokal

Prasyarat: **Node.js 22.5+ / 24+** (menggunakan built-in `node:sqlite`, tanpa perlu setup database eksternal).

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Database SQLite (`data/er-store.db`) akan dibuat dan diisi data awal secara otomatis saat pertama kali dijalankan.

### Akun Admin Default
- **Rico**: username `rico`, password `erstudio-rico`
- **Evan**: username `evan`, password `erstudio-evan`

*(Segera ubah password melalui menu **Admin & Log** setelah login.)*
