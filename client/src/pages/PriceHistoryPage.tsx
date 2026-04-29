import { useParams } from "wouter";
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, TrendingUp } from "lucide-react";
import { RESTAURANTS, formatCurrency, formatDate } from "@/lib/constants";

export default function PriceHistoryPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [search, setSearch] = useState("");
  const { data: latestPrices, isLoading } = trpc.prices.latestAll.useQuery({ restaurantSlug: slug });
  const { data: vendors } = trpc.vendors.list.useQuery();
  const itemGroups = useMemo(() => {
    if (!latestPrices) return [];
    const groups: Record<number, { itemId: number; itemName: string; prices: typeof latestPrices }> = {};
    for (const p of latestPrices) {
      if (!groups[p.itemId]) groups[p.itemId] = { itemId: p.itemId, itemName: p.item?.name ?? `Item ${p.itemId}`, prices: [] };
      groups[p.itemId]!.prices.push(p);
    }
    return Object.values(groups).filter((g) => !search || g.itemName.toLowerCase().includes(search.toLowerCase()));
  }, [latestPrices, search]);
  return (
    <div className="p-3 md:p-6 max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold">{restaurant.name} — Price History</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Latest prices per item across all vendors</p>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search items..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">{Array.from({length:10}).map((_,i)=><Skeleton key={i} className="h-10 w-full"/>)}</div>
          ) : !itemGroups.length ? (
            <div className="text-center py-12 text-muted-foreground">
              <TrendingUp className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">{search ? "No items match" : "No price history yet. Enter prices to start tracking."}</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Item</th>
                  {(vendors ?? []).map((v) => (
                    <th key={v.id} className="text-right px-3 py-2.5 text-xs font-semibold">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded vendor-badge-${v.code}`}>{v.code}</span>
                    </th>
                  ))}
                  <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">Best</th>
                </tr>
              </thead>
              <tbody>
                {itemGroups.map((group) => {
                  const priceByVendor: Record<number, { price: number; weekOf: Date | string }> = {};
                  for (const p of group.prices) priceByVendor[p.vendorId] = { price: parseFloat(String(p.price)), weekOf: p.weekOf };
                  const allPrices = Object.values(priceByVendor).map((p) => p.price);
                  const bestPrice = allPrices.length ? Math.min(...allPrices) : null;
                  const bestVendorId = bestPrice !== null ? Object.entries(priceByVendor).find(([, p]) => p.price === bestPrice)?.[0] : null;
                  return (
                    <tr key={group.itemId} className="border-b border-border last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-2 font-medium">{group.itemName}</td>
                      {(vendors ?? []).map((v) => {
                        const pd = priceByVendor[v.id];
                        const isBest = bestVendorId === String(v.id) && pd;
                        return (
                          <td key={v.id} className={`px-3 py-2 text-right ${isBest ? "best-price-cell" : ""}`}>
                            {pd ? (
                              <div><div>{formatCurrency(pd.price)}</div><div className="text-xs text-muted-foreground">{formatDate(pd.weekOf)}</div></div>
                            ) : <span className="text-muted-foreground/30">—</span>}
                          </td>
                        );
                      })}
                      <td className="px-4 py-2 text-right">
                        {bestPrice !== null ? <span className="text-green-700 font-semibold">{formatCurrency(bestPrice)}</span> : <span className="text-muted-foreground/30">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
