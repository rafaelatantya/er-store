"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { notifyUnauthorized } from "@/lib/api-client";
import type {
  AccountMethod,
  AuditLogEntry,
  CashflowEntry,
  Expense,
  HostAccount,
  PriceListItem,
  Subscription,
} from "@/lib/types";

export interface BootstrapData {
  subscriptions: Subscription[];
  archiveSubscriptions: Subscription[];
  hostAccounts: HostAccount[];
  accountMethods: AccountMethod[];
  expenses: Expense[];
  cashflow: {
    entries: CashflowEntry[];
    totalInflow: number;
    totalOutflow: number;
    currentBalance: number;
  };
  priceList: PriceListItem[];
  recentLogs: AuditLogEntry[];
}

interface StoreContextValue {
  data: BootstrapData;
  loading: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
}

const EMPTY_DATA: BootstrapData = {
  subscriptions: [],
  archiveSubscriptions: [],
  hostAccounts: [],
  accountMethods: [],
  expenses: [],
  cashflow: {
    entries: [],
    totalInflow: 0,
    totalOutflow: 0,
    currentBalance: 0,
  },
  priceList: [],
  recentLogs: [],
};

const StoreContext = createContext<StoreContextValue>({
  data: EMPTY_DATA,
  loading: true,
  refreshing: false,
  refresh: async () => {},
});

/**
 * Single source of truth for all ER Store data.
 * Fetches `/api/bootstrap` once on mount (1 HTTP request = 1 D1 batch),
 * and immediately triggers global logout if the session expires (401).
 */
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<BootstrapData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchBootstrap = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);

    try {
      const res = await fetch("/api/bootstrap", { cache: "no-store" });
      if (res.status === 401) {
        notifyUnauthorized();
        return;
      }
      if (res.ok) {
        const payload = (await res.json()) as BootstrapData;
        setData(payload);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap(true);
  }, [fetchBootstrap]);

  const refresh = useCallback(() => fetchBootstrap(false), [fetchBootstrap]);

  return (
    <StoreContext.Provider value={{ data, loading, refreshing, refresh }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  return useContext(StoreContext);
}
