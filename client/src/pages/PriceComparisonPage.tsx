import { useParams } from "wouter";
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, TrendingDown } from "lucide-react";
import { RESTAURANTS, formatCurrency, getWeekStart, getWeekLabel } from "@/lib/constants";

export default function PriceComparisonPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [search, setSearch] = useState("");
  const [weekOf] = useState(() => getWeekStart().toISOString());
  const { data, isLoading } = trpc.prices.comparison.useQuery({ restaurantSlug: slug, weekOf });

  const filtered = useMemo(() => {
    if (!data?.items) return [];
    const q = search.toLowerCase();
    const m = data.matrix as Record<string, Record<string, { price: number }>>;
    const itemsWithPrices = data.items.filter((item) => m[String(item.id)] && Object.keys(m[String(item.id)]).length > 0);
    return itemsWithPrices.filter((i) => i.name.toLowerCase().includes(q));
  }, [data, search]);

  const totalSavings = useMemo(() => {
    if (!data) return 0;
    let savings = 0;
    const m2 = data.matrix as Record<number, Record<number, { price: number }>>;
    for (const [, vendorPrices] of Object.entries(m2)) {
      const prices = Object.values(vendorPrices).map((v) => v.price);
      if (prices.length < 2) continue;
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      savings += max - min;
    }
    return savings;
  }, [data]);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{restaurant.name} — Price Comparison</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{getWeekLabel(weekOf)}</p>
        </div>
        {totalSavings > 0 && (
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <TrendingDown className="w-4 h-4 text-green-700" />
            <div>
              <p className="text-xs text-green-700 font-medium">Max potential savings</p>
              <p className="text-sm font-bold text-green-800">{formatCurrency(totalSavings)}</p>
            </div>
          </div>
        )}
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search items..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">{Array.from({length:10}).map((_,i)=><Skeleton key={i} className="h-10 w-full"/>)}</div>
          ) : !filtered.length ? (
            <div className="text-center py-12 text-muted-foreground">
              <TrendingDown className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">{search ? "No items match" : "No price data for this week. Enter prices first."}</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground w-8">#</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Item</th>
                  {(data?.vendors ?? []).map((v) => (
                    <th key={v.id} className="text-right px-3 py-2.5 text-xs font-semibold">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded vendor-badge-${v.code}`}>{v.code}</span>
                    </th>
                  ))}
                  <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">Savings</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, idx) => {
                  const matrix = data?.matrix as Record<string, Record<string, { price: number; unit?: string | null; entryId: number }>> | undefined;
                  const vendorPrices = matrix?.[String(item.id)] ?? {};
                  const bestPrices = data?.bestPrices as Record<string, { vendorId: number; price: number }> | undefined;
                  const best = bestPrices?.[String(item.id)];
                  const prices = Object.values(vendorPrices).map((v) => (v as { price: number }).price);
                  const maxPrice = prices.length > 1 ? Math.max(...prices) : null;
                  const savings = best && maxPrice ? maxPrice - best.price : 0;
                  return (
                    <tr key={item.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-2 text-xs text-muted-foreground">{item.sortOrder < 999 ? item.sortOrder + 1 : idx + 1}</td>
                      <td className="px-4 py-2 font-medium">{item.name}</td>
                      {(data?.vendors ?? []).map((v) => {
                        const priceData = vendorPrices[String(v.id)];
                        const isBest = best?.vendorId === v.id && !!priceData;
                        return (
                          <td key={v.id} className={`px-3 py-2 text-right ${isBest ? "best-price-cell" : ""}`}>
                            {priceData ? formatCurrency(priceData.price) : <span className="text-muted-foreground/30">—</span>}
                          </td>
                        );
                      })}
                      <td className="px-4 py-2 text-right">
                        {savings > 0.01 ? (
                          <span className="text-green-700 font-medium text-xs">{formatCurrency(savings)}</span>
                        ) : <span className="text-muted-foreground/30">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      {filtered.length > 0 && (
        <p className="text-xs text-muted-foreground text-center">
          <span className="inline-block w-3 h-3 rounded bg-green-100 border border-green-300 mr-1 align-middle" />
          Green = best price for that item
        </p>
      )}
    </div>
  );
}
