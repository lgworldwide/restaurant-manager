import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ClipboardCheck, Search, Check, AlertTriangle, ArrowDown, ArrowUp, Minus } from "lucide-react";

export default function InventoryCountPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "";
  const [search, setSearch] = useState("");
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState<Set<number>>(new Set());

  const { data: items = [] } = trpc.inventory.list.useQuery({ restaurantSlug: slug });
  const utils = trpc.useUtils();
  const recordCount = trpc.inventory.recordCount.useMutation({
    onSuccess: (_, vars) => {
      setSubmitted(s => new Set(s).add(vars.inventoryItemId));
      utils.inventory.list.invalidate();
      toast.success("Count recorded");
    },
  });

  const filtered = useMemo(() => {
    if (!search) return items;
    const q = search.toLowerCase();
    return items.filter((i: any) => i.name.toLowerCase().includes(q) || i.category?.toLowerCase().includes(q));
  }, [items, search]);

  const getParStatus = (item: any) => {
    const stock = Number(item.currentStock);
    const par = Number(item.parLevel);
    const reorder = Number(item.reorderPoint);
    if (stock <= reorder) return "critical";
    if (stock <= par) return "low";
    return "good";
  };

  const handleSubmitCount = (itemId: number) => {
    const val = counts[itemId];
    if (!val || isNaN(Number(val))) {
      toast.error("Enter a valid count");
      return;
    }
    recordCount.mutate({
      inventoryItemId: itemId,
      countedQuantity: Number(val),
      notes: "",
    });
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ClipboardCheck className="w-6 h-6 text-primary" /> Inventory Count
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Count each item and submit. Color indicators show par level status.
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search items..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <div className="text-sm text-muted-foreground">
        {filtered.length} items &middot; {submitted.size} counted this session
      </div>

      <div className="space-y-2">
        {filtered.map((item: any) => {
          const status = getParStatus(item);
          const isSubmitted = submitted.has(item.id);
          return (
            <Card key={item.id} className={`${
              status === "critical" ? "border-red-500/50" :
              status === "low" ? "border-yellow-500/50" : ""
            } ${isSubmitted ? "opacity-60" : ""}`}>
              <CardContent className="p-3">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">{item.name}</span>
                      {status === "critical" && <Badge variant="destructive" className="text-[10px]">Below Reorder</Badge>}
                      {status === "low" && <Badge className="text-[10px] bg-yellow-500">Below Par</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5 flex gap-3">
                      <span>Current: {Number(item.currentStock)} {item.unitOfMeasure}</span>
                      <span>Par: {Number(item.parLevel)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      placeholder="Count"
                      value={counts[item.id] || ""}
                      onChange={e => setCounts(c => ({ ...c, [item.id]: e.target.value }))}
                      className="w-20 h-9 text-center"
                      disabled={isSubmitted}
                    />
                    <Button
                      size="sm"
                      variant={isSubmitted ? "secondary" : "default"}
                      onClick={() => handleSubmitCount(item.id)}
                      disabled={isSubmitted || recordCount.isPending}
                      className="h-9"
                    >
                      {isSubmitted ? <Check className="w-4 h-4" /> : "Save"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No items found{search ? " matching your search" : ""}.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
