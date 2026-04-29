import { useParams } from "wouter";
import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { RESTAURANTS, getWeekStart } from "@/lib/constants";
import { ArrowRight, CheckCircle2, Clock, Package, CalendarDays } from "lucide-react";

const DAYS = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"] as const;
type Day = typeof DAYS[number];

const DAY_LABELS: Record<Day, string> = {
  sunday: "Sunday", monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday",
  thursday: "Thursday", friday: "Friday", saturday: "Saturday",
};
const DAY_SHORT: Record<Day, string> = {
  sunday: "Sun", monday: "Mon", tuesday: "Tue", wednesday: "Wed",
  thursday: "Thu", friday: "Fri", saturday: "Sat",
};

// Vendor badge colors
const VENDOR_COLORS: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  S: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", dot: "bg-blue-500" },
  R: { bg: "bg-green-50", text: "text-green-700", border: "border-green-200", dot: "bg-green-500" },
  G: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", dot: "bg-amber-500" },
  M: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", dot: "bg-purple-500" },
};

const STATUS_CONFIG = {
  draft: { label: "Draft", icon: Clock, color: "text-muted-foreground", bg: "bg-muted/50" },
  quantities_entered: { label: "Quantities Set", icon: Package, color: "text-blue-600", bg: "bg-blue-50" },
  optimized: { label: "Optimized", icon: CheckCircle2, color: "text-amber-600", bg: "bg-amber-50" },
  approved: { label: "Approved", icon: CheckCircle2, color: "text-green-600", bg: "bg-green-50" },
  finalized: { label: "Finalized", icon: CheckCircle2, color: "text-green-700", bg: "bg-green-100" },
};

export default function DeliverySchedulePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const { data: schedules } = trpc.deliverySchedules.byRestaurant.useQuery({ restaurantSlug: slug });
  const { data: vendors } = trpc.vendors.list.useQuery();
  const { data: orders } = trpc.orders.list.useQuery({ restaurantSlug: slug });

  const todayIdx = new Date().getDay(); // 0=Sun
  const today = DAYS[todayIdx] as Day;
  const currentWeekOf = getWeekStart().toISOString();

  // Build order day → entries map
  const orderDayMap = useMemo(() => {
    const map: Record<Day, Array<{ vendor: { id: number; code: string; name: string } | undefined; deliveryDay: Day }>> = {} as any;
    for (const d of DAYS) map[d] = [];
    for (const s of (schedules ?? [])) {
      map[s.orderDay as Day]?.push({ vendor: s.vendor as any, deliveryDay: s.deliveryDay as Day });
    }
    return map;
  }, [schedules]);

  // Build delivery day → entries map
  const deliveryDayMap = useMemo(() => {
    const map: Record<Day, Array<{ vendor: { id: number; code: string; name: string } | undefined; orderDay: Day }>> = {} as any;
    for (const d of DAYS) map[d] = [];
    for (const s of (schedules ?? [])) {
      map[s.deliveryDay as Day]?.push({ vendor: s.vendor as any, orderDay: s.orderDay as Day });
    }
    return map;
  }, [schedules]);

  // Current week order status
  const currentWeekOrder = useMemo(() => {
    if (!orders) return null;
    const ws = getWeekStart();
    return orders.find((o) => {
      const oDate = new Date(o.weekOf);
      return Math.abs(oDate.getTime() - ws.getTime()) < 7 * 24 * 60 * 60 * 1000;
    }) ?? null;
  }, [orders, currentWeekOf]);

  // Recent orders for the past 4 weeks
  const recentOrders = useMemo(() => {
    if (!orders) return [];
    return orders.slice(0, 4);
  }, [orders]);

  return (
    <div className="p-3 md:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold">{restaurant.name} — Delivery Schedule</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Weekly order windows and delivery days for all vendors</p>
        </div>
        {currentWeekOrder && (() => {
          const cfg = STATUS_CONFIG[currentWeekOrder.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.draft;
          const Icon = cfg.icon;
          return (
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${cfg.bg}`}>
              <Icon className={`w-4 h-4 ${cfg.color}`} />
              <div>
                <p className="text-xs text-muted-foreground">This week's order</p>
                <p className={`text-sm font-semibold ${cfg.color}`}>{cfg.label}</p>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Weekly Calendar Grid */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
          <CalendarDays className="w-4 h-4" />
          This Week's Schedule
        </h2>
        <div className="overflow-x-auto -mx-3 px-3 md:mx-0 md:px-0">
        <div className="grid grid-cols-7 gap-1 sm:gap-2 min-w-[420px]">
          {DAYS.map((day) => {
            const isToday = day === today;
            const orderEntries = orderDayMap[day] ?? [];
            const deliveryEntries = deliveryDayMap[day] ?? [];
            const hasActivity = orderEntries.length > 0 || deliveryEntries.length > 0;

            return (
              <div
                key={day}
                className={`rounded-xl border transition-all ${
                  isToday
                    ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm"
                    : hasActivity
                    ? "border-border bg-card shadow-sm"
                    : "border-border/40 bg-muted/20"
                }`}
              >
                {/* Day header */}
                <div className={`px-2.5 py-2 border-b ${isToday ? "border-primary/20" : "border-border/50"}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold uppercase tracking-wider ${isToday ? "text-primary" : hasActivity ? "text-foreground" : "text-muted-foreground/50"}`}>
                      {DAY_SHORT[day]}
                    </span>
                    {isToday && (
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    )}
                  </div>
                </div>

                {/* Content */}
                <div className="p-2 space-y-2 min-h-[80px]">
                  {/* Order day entries */}
                  {orderEntries.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground/70">Order</p>
                      {orderEntries.map((entry, i) => {
                        const colors = VENDOR_COLORS[entry.vendor?.code ?? ""] ?? VENDOR_COLORS.S;
                        return (
                          <div key={i} className={`rounded-md px-1.5 py-1 border ${colors.bg} ${colors.border}`}>
                            <div className="flex items-center gap-1">
                              <span className={`text-[10px] font-bold ${colors.text}`}>{entry.vendor?.code}</span>
                              <ArrowRight className={`w-2.5 h-2.5 ${colors.text} opacity-60`} />
                              <span className={`text-[9px] font-medium ${colors.text} opacity-80`}>{DAY_SHORT[entry.deliveryDay]}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Delivery day entries */}
                  {deliveryEntries.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground/70">Delivery</p>
                      {deliveryEntries.map((entry, i) => {
                        const colors = VENDOR_COLORS[entry.vendor?.code ?? ""] ?? VENDOR_COLORS.S;
                        return (
                          <div key={i} className="flex items-center gap-1">
                            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${colors.dot}`} />
                            <span className="text-[9px] text-muted-foreground">{entry.vendor?.code} from {DAY_SHORT[entry.orderDay]}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!hasActivity && (
                    <p className="text-[9px] text-muted-foreground/30 text-center pt-3">—</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        </div>
      </div>

      {/* Vendor Schedule Summary */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Vendor Windows</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(vendors ?? []).map((vendor) => {
            const vs = (schedules ?? []).filter((s) => (s.vendor as any)?.id === vendor.id);
            if (!vs.length) return null;
            const colors = VENDOR_COLORS[vendor.code] ?? VENDOR_COLORS.S;
            return (
              <div key={vendor.id} className={`rounded-xl border p-4 ${colors.bg} ${colors.border}`}>
                <div className="flex items-center gap-2.5 mb-3">
                  <span className={`inline-flex items-center justify-center w-8 h-8 rounded-lg text-xs font-bold border ${colors.bg} ${colors.text} ${colors.border}`}>
                    {vendor.code}
                  </span>
                  <div>
                    <p className={`text-sm font-semibold ${colors.text}`}>{vendor.name}</p>
                    <p className="text-xs text-muted-foreground">{vs.length} delivery window{vs.length > 1 ? "s" : ""} per week</p>
                  </div>
                </div>
                <div className="space-y-2">
                  {vs.map((s, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/60 border ${colors.border} flex-1`}>
                        <div className="text-center">
                          <p className="text-[9px] text-muted-foreground uppercase font-medium">Order by</p>
                          <p className={`text-xs font-bold ${colors.text}`}>{DAY_LABELS[s.orderDay as Day]}</p>
                        </div>
                        <ArrowRight className={`w-3 h-3 ${colors.text} opacity-50 mx-1`} />
                        <div className="text-center">
                          <p className="text-[9px] text-muted-foreground uppercase font-medium">Delivery</p>
                          <p className={`text-xs font-bold ${colors.text}`}>{DAY_LABELS[s.deliveryDay as Day]}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Orders Status */}
      {recentOrders.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Recent Orders</h2>
          <div className="space-y-2">
            {recentOrders.map((order) => {
              const cfg = STATUS_CONFIG[order.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.draft;
              const Icon = cfg.icon;
              const weekDate = new Date(order.weekOf);
              const weekEnd = new Date(weekDate);
              weekEnd.setDate(weekEnd.getDate() + 6);
              const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
              return (
                <div key={order.id} className={`flex items-center justify-between px-4 py-3 rounded-lg border ${cfg.bg}`}>
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${cfg.color}`} />
                    <div>
                      <p className="text-sm font-medium">Week of {fmt(weekDate)} – {fmt(weekEnd)}</p>
                      {order.totalEstimatedCost && (
                        <p className="text-xs text-muted-foreground">
                          Est. cost: ${parseFloat(String(order.totalEstimatedCost)).toFixed(2)}
                          {order.totalSavings && parseFloat(String(order.totalSavings)) > 0 && (
                            <span className="text-green-600 ml-2">· saved ${parseFloat(String(order.totalSavings)).toFixed(2)}</span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge variant="outline" className={`text-xs ${cfg.color}`}>{cfg.label}</Badge>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center gap-6 text-xs text-muted-foreground border-t pt-4">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded border border-primary bg-primary/10" />
          <span>Today</span>
        </div>
        <div className="flex items-center gap-1.5">
          <ArrowRight className="w-3 h-3" />
          <span>Order day → Delivery day</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-blue-500" />
          <span>Delivery arrives</span>
        </div>
      </div>
    </div>
  );
}
