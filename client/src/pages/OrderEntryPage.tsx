import { useParams, useLocation } from "wouter";
import { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Save, ArrowRight } from "lucide-react";
import { RESTAURANTS, getWeekStart, getWeekLabel } from "@/lib/constants";
import { toast } from "sonner";

interface QuantityMap { [itemId: number]: string }

export default function OrderEntryPage() {
  const params = useParams<{ slug: string; sessionId?: string }>();
  const [, navigate] = useLocation();
  const slug = params.slug ?? "sangrias";
  const sessionId = params.sessionId ? parseInt(params.sessionId) : null;
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [search, setSearch] = useState("");
  const [quantities, setQuantities] = useState<QuantityMap>({});
  const [saving, setSaving] = useState(false);
  const { data: items, isLoading } = trpc.items.listByRestaurant.useQuery({ restaurantSlug: slug });
  const { data: session } = trpc.orders.get.useQuery({ sessionId: sessionId! }, { enabled: !!sessionId });
  const { data: existingItems } = trpc.orders.getItems.useQuery({ sessionId: sessionId! }, { enabled: !!sessionId });
  const createOrder = trpc.orders.create.useMutation();
  const setQtyMutation = trpc.orders.setQuantities.useMutation();
  const utils = trpc.useUtils();

  useEffect(() => {
    if (existingItems?.length) {
      const map: QuantityMap = {};
      for (const oi of existingItems) map[oi.itemId] = String(oi.quantityNeeded);
      setQuantities(map);
    }
  }, [existingItems]);

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = search.toLowerCase();
    return items.filter((i) => i.name.toLowerCase().includes(q));
  }, [items, search]);

  const itemsWithQty = useMemo(() => Object.values(quantities).filter((q) => parseFloat(q) > 0).length, [quantities]);

  const handleSave = async () => {
    if (!items) return;
    setSaving(true);
    try {
      let sid = sessionId;
      if (!sid) {
        const result = await createOrder.mutateAsync({ restaurantSlug: slug, weekOf: getWeekStart().toISOString() });
        sid = result.id ?? null;
        if (!sid) throw new Error("Failed to create order");
      }
      const itemsToSave = Object.entries(quantities)
        .map(([itemId, quantity]) => ({ itemId: parseInt(itemId), quantity, unit: undefined as string | undefined, notes: undefined as string | undefined }))
        .filter((i) => parseFloat(i.quantity) > 0);
      if (existingItems?.length) {
        const existingIds = new Set(itemsToSave.map((i) => i.itemId));
        for (const ei of existingItems) {
          if (!existingIds.has(ei.itemId)) itemsToSave.push({ itemId: ei.itemId, quantity: "0", unit: undefined, notes: undefined });
        }
      }
      await setQtyMutation.mutateAsync({ sessionId: sid, items: itemsToSave });
      await utils.orders.list.invalidate();
      toast.success(`Saved ${itemsWithQty} items`);
      navigate(`/restaurant/${slug}/orders/${sid}/optimize`);
    } catch (e: any) {
      toast.error(e.message ?? "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const weekOf = session?.weekOf ?? getWeekStart();

  return (
    <div className="p-3 md:p-6 max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{restaurant.name} — Enter Quantities</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{getWeekLabel(weekOf)}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{itemsWithQty} items</span>
          <Button size="sm" onClick={handleSave} disabled={saving || itemsWithQty === 0}>
            {saving ? "Saving..." : <><Save className="w-4 h-4 mr-1.5" />Save & Optimize<ArrowRight className="w-4 h-4 ml-1.5" /></>}
          </Button>
        </div>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search items..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Enter quantity needed (leave blank or 0 to skip)</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">{Array.from({length:15}).map((_,i)=><Skeleton key={i} className="h-10 w-full"/>)}</div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((item) => {
                const qty = quantities[item.id] ?? "";
                const hasQty = qty && parseFloat(qty) > 0;
                return (
                  <div key={item.id} className={`flex items-center gap-3 px-4 py-2 ${hasQty ? "bg-primary/5" : "hover:bg-muted/20"}`}>
                    <span className="text-xs text-muted-foreground w-8 text-right flex-shrink-0">{item.sortOrder + 1}</span>
                    <span className={`text-sm flex-1 ${hasQty ? "font-semibold" : ""}`}>{item.name}</span>
                    <Input type="number" min="0" step="0.5" placeholder="0" value={qty}
                      onChange={(e) => setQuantities((prev) => ({...prev, [item.id]: e.target.value}))}
                      className={`w-24 text-right h-8 text-sm ${hasQty ? "border-primary/50" : ""}`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      {itemsWithQty > 0 && (
        <div className="sticky bottom-4 flex justify-end">
          <Button size="lg" onClick={handleSave} disabled={saving} className="shadow-lg">
            {saving ? "Saving..." : <><Save className="w-4 h-4 mr-2" />Save {itemsWithQty} Items & Optimize<ArrowRight className="w-4 h-4 ml-2" /></>}
          </Button>
        </div>
      )}
    </div>
  );
}
