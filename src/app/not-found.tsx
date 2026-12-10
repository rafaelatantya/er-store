import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-xs">
        <p className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
          404 — Halaman Tidak Ditemukan
        </p>
        <h1 className="mt-2 text-lg font-bold text-slate-900">
          ER Studio Store
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Halaman yang kamu buka tidak tersedia atau memerlukan login admin.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center justify-center px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}
