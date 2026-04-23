import { useParams } from "wouter";
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Package } from "lucide-react";
import { RESTAURANTS } from "@/lib/constants";

export default function ItemsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [search, setSearch] = useState("");

  const { data: items, isLoading } = trpc.items.listByRestaurant.useQuery({ restaurantSlug: slug });
  const { data: vendors } = trpc.vendors.list.useQuery();
  const vendorMap = useMemo(() => new Map((vendors ?? []).map((v) => [v.id, v])), [vendors]);

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = search.toLowerCase();
    return items.filter((i) => i.name.toLowerCase().includes(q));
  }, [items, search]);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{restaurant.name} — Item List</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{items?.length ?? 0} items in master list</p>
        </div>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search items..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">{search ? `${filtered.length} results` : "All Items"}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">{search ? "No items match your search" : "No items found. Run seed first."}</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((item) => (
                <div key={item.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-muted/30">
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-8 text-right">{item.sortOrder + 1}</span>
                    <span className="text-sm font-medium text-foreground">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {item.vendorPreferences?.map((pref) => {
                      const vendor = vendorMap.get(pref.vendorId);
                      if (!vendor) return null;
                      return (
                        <span key={pref.id} className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold vendor-badge-${vendor.code} ${pref.isPrimary ? "ring-1 ring-current" : ""}`}>
                          {vendor.code}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
