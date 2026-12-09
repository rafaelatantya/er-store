import { NextResponse } from "next/server";
import {
  enrichSubscription,
  getCashflowWithComputed,
  getDb,
  getHostAccountsWithSlots,
} from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";

function csvEscape(val: unknown): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCSV(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) => r.map(csvEscape).join(",")),
  ];
  return lines.join("\r\n");
}

export async function GET(request: Request) {
  const { error } = await requireAuth();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "subscriptions";
  const db = getDb();

  let csv = "";
  let filename = `er-store-${type}.csv`;

  if (type === "subscriptions" || type === "subscriptions-archive") {
    const isArchive = type === "subscriptions-archive" ? 1 : 0;
    const rows = (
      db
        .prepare("SELECT * FROM subscriptions WHERE is_archive = ? ORDER BY id ASC")
        .all(isArchive) as Record<string, unknown>[]
    ).map(enrichSubscription);
    csv = toCSV(
      [
        "No.",
        "Email Slot",
        "Still in Family?",
        "Account Type",
        "User Email",
        "Phone No.",
        "Duration (Months)",
        "Start Date",
        "End Date",
        "Days Left",
        "Status",
        "Total Price Paid",
        "Comments",
      ],
      rows.map((s, i) => [
        i + 1,
        s.email_slot,
        s.still_in_family ? "True" : "False",
        s.account_type,
        s.user_email,
        s.phone_no,
        s.duration_months,
        s.start_date,
        s.end_date,
        s.days_left,
        s.computed_status,
        s.total_price_paid,
        s.comments,
      ])
    );
  } else if (type === "host-accounts") {
    const hosts = getHostAccountsWithSlots();
    csv = toCSV(
      [
        "Accounts (@gmail.com)",
        "Password type",
        "2 FA",
        "Authenticator activated date",
        "Promo claimed?",
        "Promo expired",
        "Start Date",
        "Tier/Plan",
        "Duration (Months)",
        "Access Via",
        "Reimburse",
        "Claim Using",
        "Price",
        "Slot Terisi",
        "Max Slot",
      ],
      hosts.map((h) => [
        h.account_email,
        h.password_type,
        h.two_fa,
        h.authenticator_date,
        h.promo_claimed,
        h.promo_expired,
        h.start_date,
        h.tier_plan,
        h.duration_months,
        h.access_via,
        h.reimburse,
        h.claim_using,
        h.price,
        h.live_slots_occupied,
        h.max_slot,
      ])
    );
  } else if (type === "expenses") {
    const rows = db
      .prepare("SELECT * FROM expenses ORDER BY id ASC")
      .all() as Record<string, unknown>[];
    csv = toCSV(
      [
        "No.",
        "Date",
        "Cost Description",
        "Qty",
        "Unit",
        "Price/Qty",
        "Total Price",
        "Bayar ke siapa?",
        "Udah dibayar belum?",
        "Comments",
      ],
      rows.map((e, i) => [
        i + 1,
        e.date,
        e.cost_description,
        e.qty,
        e.unit,
        e.price_per_qty,
        e.total_price,
        e.paid_to,
        e.is_paid ? "True" : "False",
        e.comments,
      ])
    );
  } else if (type === "cashflow") {
    const cf = getCashflowWithComputed();
    csv = toCSV(
      ["No.", "Date", "Description", "Inflow", "Outflow", "Running Balance", "Comments"],
      cf.entries.map((c, i) => [
        i + 1,
        c.date,
        c.description,
        c.inflow,
        c.outflow,
        c.running_balance,
        c.comments,
      ])
    );
  } else {
    return NextResponse.json({ error: "Tipe export tidak dikenal." }, { status: 400 });
  }

  filename = `er-store-${type}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
