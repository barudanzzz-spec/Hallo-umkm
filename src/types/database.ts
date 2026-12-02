export type BusinessRole = "owner" | "admin" | "manager" | "cashier";
export type SyncStatus = "pending" | "syncing" | "synced" | "failed";

export type Product = {
  id: string;
  business_id: string;
  name: string;
  sku: string | null;
  cost_price: number;
  selling_price: number;
  stock_quantity: number;
  min_stock: number;
  unit: string;
  is_active: boolean;
};
