import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { RESTAURANTS } from "@/lib/constants";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Search,
  Wine,
  Package,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronRight,
  Edit2,
  BarChart3,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface BarItem {
  id: number;
  brand: string;
  name: string;
  spiritType: string;
  category: string | null;
  salePrice: string | null;
  notes: string | null;
  isActive: boolean;
  sortOrder: number;
  bottleCount: string | null;
  parLevel: string | null;
  reorderPoint: string | null;
  lastCountedAt: Date | null;
  inventoryNotes: string | null;
  inventoryId: number | null;
}

// ─── Category order for display ───────────────────────────────────────────────
const CATEGORY_ORDER: Record<string, number> = {
  Blanco: 1, Reposado: 2, Añejo: 3, "Extra Añejo": 4,
  Cristalino: 5, Mezcal: 6, Liqueur: 7, Blend: 8, Other: 9,
};

const CATEGORY_COLORS: Record<string, string> = {
  Blanco: "bg-sky-100 text-sky-800 border-sky-200",
  Reposado: "bg-amber-100 text-amber-800 border-amber-200",
  Añejo: "bg-orange-100 text-orange-800 border-orange-200",
  "Extra Añejo": "bg-red-100 text-red-800 border-red-200",
  Cristalino: "bg-purple-100 text-purple-800 border-purple-200",
  Mezcal: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Liqueur: "bg-pink-100 text-pink-800 border-pink-200",
  Blend: "bg-indigo-100 text-indigo-800 border-indigo-200",
};

// ─── Inventory status helpers ─────────────────────────────────────────────────
function getInventoryStatus(item: BarItem): "out" | "low" | "ok" {
  const count = parseFloat(item.bottleCount ?? "0");
  const reorder = parseFloat(item.reorderPoint ?? "1");
  if (count === 0) return "out";
  if (count <= reorder) return "low";
  return "ok";
}

function StatusBadge({ status }: { status: "out" | "low" | "ok" }) {
  if (status === "out")
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
        <XCircle className="w-3 h-3" /> Out
      </span>
    );
  if (status === "low")
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
        <AlertTriangle className="w-3 h-3" /> Low
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 border border-green-200 rounded-full px-2 py-0.5">
      <CheckCircle2 className="w-3 h-3" /> In Stock
    </span>
  );
}

// ─── Inventory Edit Dialog ────────────────────────────────────────────────────
function InventoryEditDialog({
  item,
  open,
  onClose,
  onSaved,
}: {
  item: BarItem;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [count, setCount] = useState(item.bottleCount ?? "0");
  const [par, setPar] = useState(item.parLevel ?? "2");
  const [reorder, setReorder] = useState(item.reorderPoint ?? "1");
  const [notes, setNotes] = useState(item.inventoryNotes ?? "");

  const updateMutation = trpc.bar.updateInventory.useMutation({
    onSuccess: () => {
      toast.success(`Updated inventory for ${item.brand} ${item.name}`);
      onSaved();
      onClose();
    },
    onError: (err: { message: string }) => toast.error(err.message),
  });

  const handleSave = () => {
    if (!item.inventoryId) return;
    updateMutation.mutate({
      inventoryId: item.inventoryId,
      bottleCount: count,
      parLevel: par,
      reorderPoint: reorder,
      notes,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="w-4 h-4 text-amber-600" />
            {item.brand} — {item.name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div>
            <label className="text-sm font-medium text-foreground">Bottle Count</label>
            <p className="text-xs text-muted-foreground mb-1">Current bottles in stock (use 0.5 for half bottles)</p>
            <Input
              type="number"
              min="0"
              step="0.5"
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="mt-1"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-foreground">Par Level</label>
              <p className="text-xs text-muted-foreground mb-1">Target stock</p>
              <Input
                type="number"
                min="0"
                step="0.5"
                value={par}
                onChange={(e) => setPar(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Reorder At</label>
              <p className="text-xs text-muted-foreground mb-1">Trigger reorder</p>
              <Input
                type="number"
                min="0"
                step="0.5"
                value={reorder}
                onChange={(e) => setReorder(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Notes</label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes..."
              className="mt-1"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <Button
              onClick={handleSave}
              disabled={updateMutation.isPending}
              className="flex-1"
            >
              {updateMutation.isPending ? "Saving..." : "Save"}
            </Button>
            <Button variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Brand Group Card ─────────────────────────────────────────────────────────
function BrandGroup({
  brand,
  items,
  onEditInventory,
}: {
  brand: string;
  items: BarItem[];
  onEditInventory: (item: BarItem) => void;
}) {
  const [expanded, setExpanded] = useState(true);

  const sortedItems = [...items].sort((a, b) => {
    const aOrd = CATEGORY_ORDER[a.category ?? "Other"] ?? 9;
    const bOrd = CATEGORY_ORDER[b.category ?? "Other"] ?? 9;
    return aOrd - bOrd;
  });

  const outCount = items.filter((i) => getInventoryStatus(i) === "out").length;
  const lowCount = items.filter((i) => getInventoryStatus(i) === "low").length;

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-card">
      {/* Brand header */}
      <button
        className="w-full flex items-center justify-between px-4 py-3 bg-muted/40 hover:bg-muted/60 transition-colors text-left"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          )}
          <span className="font-semibold text-foreground">{brand}</span>
          <span className="text-xs text-muted-foreground">
            {items.length} variant{items.length !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {outCount > 0 && (
            <span className="text-xs text-red-600 font-medium">{outCount} out</span>
          )}
          {lowCount > 0 && (
            <span className="text-xs text-amber-600 font-medium">{lowCount} low</span>
          )}
        </div>
      </button>

      {/* Variants */}
      {expanded && (
        <div className="divide-y divide-border">
          {sortedItems.map((item) => {
            const status = getInventoryStatus(item);
            const count = parseFloat(item.bottleCount ?? "0");
            const par = parseFloat(item.parLevel ?? "2");

            return (
              <div
                key={item.id}
                className="flex items-center gap-3 px-4 py-3 hover:bg-muted/20 transition-colors"
              >
                {/* Category badge */}
                <div className="w-28 shrink-0">
                  <span
                    className={`inline-block text-xs font-medium border rounded-full px-2 py-0.5 ${
                      CATEGORY_COLORS[item.category ?? "Other"] ??
                      "bg-gray-100 text-gray-700 border-gray-200"
                    }`}
                  >
                    {item.category ?? "Other"}
                  </span>
                </div>

                {/* Variant name */}
                <div className="flex-1 min-w-0">
                  <span className="text-sm text-foreground">{item.name}</span>
                  {item.notes && (
                    <span className="text-xs text-muted-foreground ml-2">
                      {item.notes}
                    </span>
                  )}
                </div>

                {/* Sale price */}
                <div className="w-20 text-right shrink-0">
                  {item.salePrice ? (
                    <span className="text-sm font-semibold text-foreground">
                      ${parseFloat(item.salePrice).toFixed(2)}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground italic">
                      Price TBD
                    </span>
                  )}
                </div>

                {/* Inventory count */}
                <div className="w-24 text-center shrink-0">
                  <div className="text-sm font-medium text-foreground">
                    {count % 1 === 0 ? count.toFixed(0) : count.toFixed(1)}
                    <span className="text-xs text-muted-foreground"> / {par % 1 === 0 ? par.toFixed(0) : par.toFixed(1)}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">bottles</div>
                </div>

                {/* Status */}
                <div className="w-20 shrink-0">
                  <StatusBadge status={status} />
                </div>

                {/* Edit button */}
                <button
                  onClick={() => onEditInventory(item)}
                  className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
                  title="Update inventory"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function BarCatalogPage() {
  const params = useParams<{ restaurant: string }>();
  const restaurantSlug = params.restaurant ?? "tipsy-taco";
  const restaurant = RESTAURANTS.find((r) => r.slug === restaurantSlug) ?? RESTAURANTS[0]!;

  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [editItem, setEditItem] = useState<BarItem | null>(null);
  const [viewMode, setViewMode] = useState<"brand" | "category">("brand");

  const { data: items = [], refetch } = trpc.bar.list.useQuery(
    { restaurantSlug },
    { enabled: !!restaurantSlug }
  );

  const { data: stats } = trpc.bar.getStats.useQuery(
    { restaurantSlug },
    { enabled: !!restaurantSlug }
  );

  // Filtered items
  const filtered = useMemo(() => {
    let result = items as BarItem[];
    if (filterType !== "all") result = result.filter((i) => i.spiritType === filterType);
    if (filterCategory !== "all") result = result.filter((i) => i.category === filterCategory);
    if (search.trim()) {
      const s = search.toLowerCase();
      result = result.filter(
        (i) => i.brand.toLowerCase().includes(s) || i.name.toLowerCase().includes(s)
      );
    }
    return result;
  }, [items, filterType, filterCategory, search]);

  // Group by brand
  const brandGroups = useMemo(() => {
    const groups: Record<string, BarItem[]> = {};
    for (const item of filtered) {
      if (!groups[item.brand]) groups[item.brand] = [];
      groups[item.brand].push(item);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  // Group by category
  const categoryGroups = useMemo(() => {
    const groups: Record<string, BarItem[]> = {};
    for (const item of filtered) {
      const cat = item.category ?? "Other";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(item);
    }
    return Object.entries(groups).sort(([a], [b]) => {
      return (CATEGORY_ORDER[a] ?? 9) - (CATEGORY_ORDER[b] ?? 9);
    });
  }, [filtered]);

  // Unique spirit types and categories from data
  const spiritTypes = useMemo(
    () => Array.from(new Set((items as BarItem[]).map((i) => i.spiritType))).sort(),
    [items]
  );
  const categories = useMemo(
    () =>
      Array.from(new Set((items as BarItem[]).map((i) => i.category ?? "Other"))).sort(
        (a, b) => (CATEGORY_ORDER[a] ?? 9) - (CATEGORY_ORDER[b] ?? 9)
      ),
    [items]
  );

  const needsReorderItems = useMemo(
    () => (items as BarItem[]).filter((i) => getInventoryStatus(i) !== "ok"),
    [items]
  );

  // Only Tipsy Taco has bar section for now
  if (restaurantSlug !== "tipsy-taco") {
    return (
      <div className="p-8 max-w-lg">
        <div className="flex items-center gap-3 mb-4">
          <Wine className="w-8 h-8 text-muted-foreground" />
          <div>
            <h1 className="text-xl font-bold text-foreground">Bar Catalog</h1>
            <p className="text-muted-foreground text-sm">Not available for this restaurant yet.</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          The bar/alcohol section is currently set up for Tipsy Taco only. Switch to Tipsy Taco to access it.
        </p>
      </div>
    );
  }


  return (
    <div className="p-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Wine className="w-7 h-7 text-amber-600" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">Bar Catalog</h1>
            <p className="text-muted-foreground text-sm">
              Tipsy Taco — Tequila &amp; Spirits Inventory
            </p>
          </div>
        </div>
        {/* View toggle */}
        <div className="flex items-center gap-2">
          <Button
            variant={viewMode === "brand" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("brand")}
          >
            By Brand
          </Button>
          <Button
            variant={viewMode === "category" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("category")}
          >
            By Type
          </Button>
        </div>
      </div>

      {/* Stats row */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <Card className="border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Total SKUs</span>
              </div>
              <div className="text-2xl font-bold mt-1">{stats.total}</div>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                <span className="text-xs text-muted-foreground">In Stock</span>
              </div>
              <div className="text-2xl font-bold mt-1 text-green-700">{stats.inStock}</div>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span className="text-xs text-muted-foreground">Low Stock</span>
              </div>
              <div className="text-2xl font-bold mt-1 text-amber-700">{stats.lowStock}</div>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-red-600" />
                <span className="text-xs text-muted-foreground">Out of Stock</span>
              </div>
              <div className="text-2xl font-bold mt-1 text-red-700">{stats.outOfStock}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Reorder alert */}
      {needsReorderItems.length > 0 && (
        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
          <div className="text-sm text-amber-800">
            <span className="font-medium">{needsReorderItems.length} item{needsReorderItems.length !== 1 ? "s" : ""} need attention</span>
            {" — "}
            {needsReorderItems.slice(0, 4).map((i) => `${i.brand} ${i.name}`).join(", ")}
            {needsReorderItems.length > 4 && ` and ${needsReorderItems.length - 4} more`}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search brand or variant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Spirit type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {spiritTypes.map((t) => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Column headers */}
      <div className="flex items-center gap-3 px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
        <div className="w-28 shrink-0">Type</div>
        <div className="flex-1">Variant</div>
        <div className="w-20 text-right shrink-0">Pour Price</div>
        <div className="w-24 text-center shrink-0">Count / Par</div>
        <div className="w-20 shrink-0">Status</div>
        <div className="w-8 shrink-0"></div>
      </div>

      {/* Brand view */}
      {viewMode === "brand" && (
        <div className="space-y-3">
          {brandGroups.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Wine className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No items match your filters.</p>
            </div>
          ) : (
            brandGroups.map(([brand, brandItems]) => (
              <BrandGroup
                key={brand}
                brand={brand}
                items={brandItems}
                onEditInventory={setEditItem}
              />
            ))
          )}
        </div>
      )}

      {/* Category view */}
      {viewMode === "category" && (
        <div className="space-y-6">
          {categoryGroups.map(([category, catItems]) => (
            <div key={category}>
              <div className="flex items-center gap-2 mb-2">
                <span
                  className={`inline-block text-sm font-semibold border rounded-full px-3 py-1 ${
                    CATEGORY_COLORS[category] ?? "bg-gray-100 text-gray-700 border-gray-200"
                  }`}
                >
                  {category}
                </span>
                <span className="text-xs text-muted-foreground">
                  {catItems.length} item{catItems.length !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="border border-border rounded-lg overflow-hidden bg-card divide-y divide-border">
                {[...catItems]
                  .sort((a, b) => a.brand.localeCompare(b.brand))
                  .map((item) => {
                    const status = getInventoryStatus(item);
                    const count = parseFloat(item.bottleCount ?? "0");
                    const par = parseFloat(item.parLevel ?? "2");
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-muted/20 transition-colors"
                      >
                        <div className="w-28 shrink-0 font-medium text-sm text-foreground">
                          {item.brand}
                        </div>
                        <div className="flex-1 min-w-0 text-sm text-muted-foreground">
                          {item.name}
                        </div>
                        <div className="w-20 text-right shrink-0">
                          {item.salePrice ? (
                            <span className="text-sm font-semibold">
                              ${parseFloat(item.salePrice).toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground italic">Price TBD</span>
                          )}
                        </div>
                        <div className="w-24 text-center shrink-0">
                          <div className="text-sm font-medium">
                            {count % 1 === 0 ? count.toFixed(0) : count.toFixed(1)}
                            <span className="text-xs text-muted-foreground"> / {par % 1 === 0 ? par.toFixed(0) : par.toFixed(1)}</span>
                          </div>
                        </div>
                        <div className="w-20 shrink-0">
                          <StatusBadge status={status} />
                        </div>
                        <button
                          onClick={() => setEditItem(item)}
                          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Inventory edit dialog */}
      {editItem && (
        <InventoryEditDialog
          item={editItem}
          open={!!editItem}
          onClose={() => setEditItem(null)}
          onSaved={() => refetch()}
        />
      )}
    </div>
  );
}
