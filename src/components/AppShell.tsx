"use client";

import React, { useState } from "react";
import {
  CalendarRange,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  RefreshCw,
  Shield,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { AdminUser } from "@/lib/types";
import OverviewTab from "./OverviewTab";
import SubscriptionsTab from "./SubscriptionsTab";
import HostAccountsTab from "./HostAccountsTab";
import ExpensesTab from "./ExpensesTab";
import CashflowTab from "./CashflowTab";
import TrackerTab from "./TrackerTab";
import AdminSettingsTab from "./AdminSettingsTab";

const NAV_ITEMS = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard },
  { id: "subscriptions", label: "Sewa Akun", icon: Users },
  { id: "hosts", label: "Master Akun", icon: Database },
  { id: "expenses", label: "Modal & Outflow", icon: Receipt },
  { id: "cashflow", label: "Cashflow Kas", icon: Wallet },
  { id: "tracker", label: "Tracker 365 Hari", icon: CalendarRange },
  { id: "settings", label: "Admin & Audit Log", icon: Shield },
];

export default function AppShell({
  user,
  onLogout,
}: {
  user: AdminUser;
  onLogout: () => void;
}) {
  const [activeTab, setActiveTab] = useState("overview");
  const [refreshKey, setRefreshKey] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    onLogout();
  }

  function triggerRefresh() {
    setRefreshKey((k) => k + 1);
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-60 bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
            ER
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-slate-900 leading-tight truncate">
              ER Studio Store
            </h1>
            <p className="text-[11px] text-slate-400 truncate">
              Data &amp; Cashflow Sisfor
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold uppercase shrink-0">
                {user.display_name.slice(0, 2)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {user.display_name}
                </p>
                <p className="text-[10px] font-mono text-slate-500 truncate">
                  @{user.username}
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Keluar"
              className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col shadow-xl z-10">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900">ER Studio Store</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold ${
                      active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-100">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
              >
                <LogOut className="w-4 h-4" />
                Keluar ({user.display_name})
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-600"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h2 className="text-base font-bold text-slate-900 truncate">
              {currentNav.label}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={triggerRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activeTab === "overview" && (
            <OverviewTab refreshKey={refreshKey} onNavigate={setActiveTab} />
          )}
          {activeTab === "subscriptions" && (
            <SubscriptionsTab refreshKey={refreshKey} onMutate={triggerRefresh} />
          )}
          {activeTab === "hosts" && (
            <HostAccountsTab refreshKey={refreshKey} onMutate={triggerRefresh} />
          )}
          {activeTab === "expenses" && (
            <ExpensesTab refreshKey={refreshKey} onMutate={triggerRefresh} />
          )}
          {activeTab === "cashflow" && (
            <CashflowTab refreshKey={refreshKey} onMutate={triggerRefresh} />
          )}
          {activeTab === "tracker" && <TrackerTab refreshKey={refreshKey} />}
          {activeTab === "settings" && (
            <AdminSettingsTab currentUser={user} refreshKey={refreshKey} />
          )}
        </main>
      </div>
    </div>
  );
}
