import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "lucide-react";
import { RESTAURANTS } from "@/lib/constants";

const DAYS = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"] as const;
const DAY_LABELS: Record<string, string> = {
  sunday: "Sun", monday: "Mon", tuesday: "Tue", wednesday: "Wed",
  thursday: "Thu", friday: "Fri", saturday: "Sat",
};

export default function DeliverySchedulePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const { data: schedules } = trpc.deliverySchedules.byRestaurant.useQuery({ restaurantSlug: slug });
  const { data: vendors } = trpc.vendors.list.useQuery();
  const today = DAYS[new Date().getDay()];
  const grid: Record<string, Array<{vendor: any; deliveryDay: string}>> = {};
  for (const day of DAYS) grid[day] = [];
  for (const s of (schedules ?? [])) {
    grid[s.orderDay]?.push({ vendor: s.vendor, deliveryDay: s.deliveryDay });
  }
  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold">{restaurant.name} — Delivery Schedule</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Order days and delivery windows for all vendors</p>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {DAYS.map((day) => {
          const isToday = day === today;
          const hasOrders = (grid[day]?.length ?? 0) > 0;
          return (
            <Card key={day} className={`${isToday ? "border-primary ring-1 ring-primary/30" : ""} ${!hasOrders ? "opacity-40" : ""}`}>
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className={`text-xs font-bold uppercase tracking-wide ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                  {DAY_LABELS[day]}{isToday && <span className="ml-1">●</span>}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3">
                {!hasOrders ? (
                  <p className="text-xs text-muted-foreground/40">—</p>
                ) : (
                  <div className="space-y-1.5">
                    {grid[day]?.map((entry, i) => (
                      <div key={i} className="space-y-0.5">
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold vendor-badge-${entry.vendor?.code}`}>{entry.vendor?.code}</span>
                        <p className="text-xs text-muted-foreground">→ {DAY_LABELS[entry.deliveryDay]}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2"><Calendar className="w-4 h-4" />Schedule Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {(vendors ?? []).map((vendor) => {
              const vs = (schedules ?? []).filter((s) => s.vendor?.id === vendor.id);
              if (!vs.length) return null;
              return (
                <div key={vendor.id} className="flex items-start gap-3">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-bold vendor-badge-${vendor.code} flex-shrink-0`}>{vendor.code}</span>
                  <div>
                    <p className="text-sm font-medium">{vendor.name}</p>
                    <p className="text-xs text-muted-foreground">{vs.map((s) => `Order ${s.orderDay} → deliver ${s.deliveryDay}`).join(" · ")}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
