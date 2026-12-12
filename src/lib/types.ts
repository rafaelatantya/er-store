export interface AdminUser {
  id: number;
  username: string;
  display_name: string;
  role: string;
  created_at: string;
}

export interface AccountMethod {
  id: number;
  name: string;
  duration_months: number;
  ai_model_access: string;
  notes: string;
  badge_color: string;
  is_active: boolean;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface HostAccount {
  id: number;
  account_email: string;
  account_method: string;
  password_type: string;
  two_fa: string;
  authenticator_date: string;
  promo_claimed: string;
  promo_expired: string;
  start_date: string;
  tier_plan: string;
  duration_months: number;
  access_via: string;
  reimburse: string;
  claim_using: string;
  price: number;
  manual_slot_occupied: number | null;
  max_slot: number;
  notes: string;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
  // Computed fields returned by API
  live_slots_occupied?: number;
  remaining_slots?: number;
}

export interface Subscription {
  id: number;
  email_slot: string;
  still_in_family: boolean;
  account_type: "Sharing" | "Personal" | string;
  user_email: string;
  phone_no: string;
  duration_months: number;
  start_date: string;
  end_date: string;
  status: "ACTIVE" | "INACTIVE" | string;
  total_price_paid: number;
  comments: string;
  is_archive: boolean;
  valid_note: string;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
  // Computed fields
  days_left?: number;
  computed_status?: "ACTIVE" | "INACTIVE";
  slots_used?: number;
}

export interface Expense {
  id: number;
  date: string;
  cost_description: string;
  qty: number;
  unit: string;
  price_per_qty: number;
  total_price: number;
  paid_to: string;
  is_paid: boolean;
  comments: string;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface CashflowEntry {
  id: number;
  date: string;
  description: string;
  inflow: number;
  outflow: number;
  comments: string;
  is_auto: boolean;
  auto_type: string | null;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
  running_balance?: number;
}

export interface PriceListItem {
  id: number;
  account_type: string;
  duration_months: number;
  price: number;
  updated_by: string;
  updated_at: string;
}

export interface AuditLogEntry {
  id: number;
  username: string;
  display_name: string;
  action: string;
  entity: string;
  entity_id: string;
  summary: string;
  created_at: string;
}
