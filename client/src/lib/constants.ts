export const RESTAURANTS = [
  { slug: "sangrias", name: "Sangrias", color: "oklch(0.52 0.18 25)" },
  { slug: "tipsy-taco", name: "Tipsy Taco", color: "oklch(0.52 0.18 160)" },
] as const;

export type RestaurantSlug = "sangrias" | "tipsy-taco";

export const VENDOR_CODES = ["S", "R", "G", "M", "X"] as const;
export type VendorCode = typeof VENDOR_CODES[number];

export const VENDOR_LABELS: Record<string, string> = {
  S: "Sysco",
  R: "PFG/Reinhart",
  G: "Greco",
  M: "Martin Bros",
  X: "Misc Vendor",
};

export const VENDOR_COLORS: Record<string, string> = {
  S: "vendor-badge-S",
  R: "vendor-badge-R",
  G: "vendor-badge-G",
  M: "vendor-badge-M",
  X: "vendor-badge-X",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  quantities_entered: "Quantities Entered",
  optimized: "Optimized",
  approved: "Approved",
  finalized: "Finalized",
};

export const ORDER_STATUS_STEPS = [
  "draft",
  "quantities_entered",
  "optimized",
  "approved",
  "finalized",
] as const;

export const DAYS_OF_WEEK = [
  "sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"
] as const;

export function getWeekStart(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getUTCDay();
  const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
  d.setUTCDate(diff);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export function formatCurrency(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(num);
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function getWeekLabel(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const start = getWeekStart(d);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return `Week of ${start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
}
