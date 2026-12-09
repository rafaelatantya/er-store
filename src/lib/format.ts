export function formatIDR(amount: number): string {
  const num = Number(amount) || 0;
  const isNegative = num < 0;
  const formatted = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(num));
  return isNegative ? `-${formatted}` : formatted;
}

export function formatShortIDR(amount: number): string {
  const num = Number(amount) || 0;
  if (Math.abs(num) >= 1_000_000) {
    return `Rp ${(num / 1_000_000).toFixed(2).replace(/\.00$/, "")}jt`;
  }
  if (Math.abs(num) >= 1_000) {
    return `Rp ${Math.round(num / 1_000)}k`;
  }
  return formatIDR(num);
}

export function computeDaysLeft(endDateStr: string): number {
  if (!endDateStr || endDateStr === "-" || endDateStr.trim() === "") return 0;
  const parsed = new Date(endDateStr + "T00:00:00");
  if (Number.isNaN(parsed.getTime())) return 0;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = parsed.getTime() - today.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export function addMonthsToDate(startDateStr: string, months: number): string {
  if (!startDateStr) return "";
  const parts = startDateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return "";
  const [y, m, d] = parts;
  const date = new Date(y, m - 1 + months, d);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function normalizeGmail(email: string): string {
  const trimmed = (email || "").trim().toLowerCase();
  if (!trimmed) return "";
  if (trimmed.includes("@")) return trimmed;
  return `${trimmed}@gmail.com`;
}

export function stripGmail(email: string): string {
  return (email || "").trim().toLowerCase().replace(/@gmail\.com$/i, "");
}

export function todayISO(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}
