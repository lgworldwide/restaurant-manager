import { useState, useMemo } from "react";
import { useParams, Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  GraduationCap,
  BarChart3,
  ArrowUpDown,
  X as XIcon,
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

type SortField = "brand" | "price-asc" | "price-desc" | "status";

// ─── Category config ──────────────────────────────────────────────────────────
const CATEGORY_ORDER: Record<string, number> = {
  Blanco: 1, Reposado: 2, Añejo: 3, "Extra Añejo": 4,
  Cristalino: 5, Mezcal: 6, Liqueur: 7, Blend: 8, Other: 9,
};

const CATEGORY_COLORS: Record<string, string> = {
  Blanco:        "bg-sky-100 text-sky-800 border-sky-200",
  Reposado:      "bg-amber-100 text-amber-800 border-amber-200",
  Añejo:         "bg-orange-100 text-orange-800 border-orange-200",
  "Extra Añejo": "bg-red-100 text-red-800 border-red-200",
  Cristalino:    "bg-purple-100 text-purple-800 border-purple-200",
  Mezcal:        "bg-emerald-100 text-emerald-800 border-emerald-200",
  Liqueur:       "bg-pink-100 text-pink-800 border-pink-200",
  Blend:         "bg-indigo-100 text-indigo-800 border-indigo-200",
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
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5 whitespace-nowrap">
        <XCircle className="w-3 h-3 shrink-0" /> Out
      </span>
    );
  if (status === "low")
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 whitespace-nowrap">
        <AlertTriangle className="w-3 h-3 shrink-0" /> Low
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 border border-green-200 rounded-full px-2 py-0.5 whitespace-nowrap">
      <CheckCircle2 className="w-3 h-3 shrink-0" /> In Stock
    </span>
  );
}

// ─── Inventory Edit Dialog ────────────────────────────────────────────────────
function InventoryEditDialog({
  item, open, onClose, onSaved,
}: {
  item: BarItem; open: boolean; onClose: () => void; onSaved: () => void;
}) {
  const [count, setCount] = useState(item.bottleCount ?? "0");
  const [par, setPar] = useState(item.parLevel ?? "2");
  const [reorder, setReorder] = useState(item.reorderPoint ?? "1");
  const [notes, setNotes] = useState(item.inventoryNotes ?? "");

  const updateMutation = trpc.bar.updateInventory.useMutation({
    onSuccess: () => { toast.success(`Updated ${item.brand} ${item.name}`); onSaved(); onClose(); },
    onError: (err: { message: string }) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate">{item.brand} — {item.name}</span>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div>
            <label className="text-sm font-medium text-foreground">Bottle Count</label>
            <p className="text-xs text-muted-foreground mb-1">Current bottles in stock (0.5 = half bottle)</p>
            <Input type="number" min="0" step="0.5" value={count} onChange={(e) => setCount(e.target.value)} className="mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-foreground">Par Level</label>
              <p className="text-xs text-muted-foreground mb-1">Target stock</p>
              <Input type="number" min="0" step="0.5" value={par} onChange={(e) => setPar(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Reorder At</label>
              <p className="text-xs text-muted-foreground mb-1">Trigger reorder</p>
              <Input type="number" min="0" step="0.5" value={reorder} onChange={(e) => setReorder(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Notes</label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes..." className="mt-1" />
          </div>
          <div className="flex gap-2 pt-1">
            <Button onClick={() => {
              if (!item.inventoryId) return;
              updateMutation.mutate({ inventoryId: item.inventoryId, bottleCount: count, parLevel: par, reorderPoint: reorder, notes });
            }} disabled={updateMutation.isPending} className="flex-1">
              {updateMutation.isPending ? "Saving..." : "Save"}
            </Button>
            <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Search Result Item (Mobile Card) ────────────────────────────────────────
// Used in search results on mobile. Brand name is the headline.
function SearchResultCard({ item, onEdit, restaurantSlug }: { item: BarItem; onEdit: (i: BarItem) => void; restaurantSlug: string }) {
  const status = getInventoryStatus(item);
  const count = parseFloat(item.bottleCount ?? "0");
  const par = parseFloat(item.parLevel ?? "2");
  const fmtNum = (n: number) => n % 1 === 0 ? n.toFixed(0) : n.toFixed(1);

  return (
    <div className="flex items-start gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
      {/* Left: type badge + status badge */}
      <div className="flex flex-col items-start gap-1.5 pt-0.5 shrink-0 w-24">
        <span className={`inline-block text-xs font-medium border rounded-full px-2 py-0.5 leading-tight ${
          CATEGORY_COLORS[item.category ?? "Other"] ?? "bg-gray-100 text-gray-700 border-gray-200"
        }`}>
          {item.category ?? "Other"}
        </span>
        <StatusBadge status={status} />
      </div>

      {/* Center: brand (headline) + variant name + notes + stock */}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide leading-tight">{item.brand}</p>
        <p className="text-sm font-medium text-foreground leading-snug mt-0.5">{item.name}</p>
        {item.notes && (
          <p className="text-xs text-muted-foreground italic mt-0.5">{item.notes}</p>
        )}
        <p className="text-xs text-muted-foreground mt-1">
          Stock: <span className="font-medium text-foreground">{fmtNum(count)}</span>
          <span className="text-muted-foreground"> / par {fmtNum(par)}</span>
        </p>
      </div>

      {/* Right: price + edit */}
      <div className="flex flex-col items-end gap-2 shrink-0">
        {item.salePrice ? (
          <span className="text-sm font-bold text-foreground">${parseFloat(item.salePrice).toFixed(2)}</span>
        ) : (
          <span className="text-xs text-muted-foreground italic">TBD</span>
        )}
        <div className="flex items-center gap-0.5">
          <Link href={`/restaurant/${restaurantSlug}/bar/tequila-profiles?search=${encodeURIComponent(item.brand)}`}>
            <button className="p-1.5 rounded hover:bg-amber-50 text-amber-400 hover:text-amber-700 transition-colors" title="View tequila profile">
              <GraduationCap className="w-3.5 h-3.5" />
            </button>
          </Link>
          <button onClick={() => onEdit(item)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Update inventory">
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Search Result Item (Desktop Row) ────────────────────────────────────────
// Used in search results on desktop. Brand + variant in same cell.
function SearchResultRow({ item, onEdit, restaurantSlug }: { item: BarItem; onEdit: (i: BarItem) => void; restaurantSlug: string }) {
  const status = getInventoryStatus(item);
  const count = parseFloat(item.bottleCount ?? "0");
  const par = parseFloat(item.parLevel ?? "2");
  const fmtNum = (n: number) => n % 1 === 0 ? n.toFixed(0) : n.toFixed(1);

  return (
    <div className="hidden md:grid md:grid-cols-[130px_1fr_100px_100px_90px_36px] items-center gap-3 px-4 py-2.5 hover:bg-muted/20 transition-colors">
      {/* Type badge */}
      <div>
        <span className={`inline-block text-xs font-medium border rounded-full px-2 py-0.5 ${
          CATEGORY_COLORS[item.category ?? "Other"] ?? "bg-gray-100 text-gray-700 border-gray-200"
        }`}>
          {item.category ?? "Other"}
        </span>
      </div>

      {/* Brand — Variant (brand is the key differentiator in search results) */}
      <div className="min-w-0">
        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-amber-700 uppercase tracking-wide shrink-0">{item.brand}</span>
          <span className="text-muted-foreground text-xs shrink-0">—</span>
          <span className="text-sm text-foreground">{item.name}</span>
        </div>
        {item.notes && (
          <span className="text-xs text-muted-foreground italic">{item.notes}</span>
        )}
      </div>

      {/* Pour price */}
      <div className="text-right">
        {item.salePrice ? (
          <span className="text-sm font-semibold text-foreground">${parseFloat(item.salePrice).toFixed(2)}</span>
        ) : (
          <span className="text-xs text-muted-foreground italic">TBD</span>
        )}
      </div>

      {/* Count / Par */}
      <div className="text-center">
        <span className="text-sm font-medium text-foreground">{fmtNum(count)}</span>
        <span className="text-xs text-muted-foreground"> / {fmtNum(par)}</span>
      </div>

      {/* Status */}
      <div><StatusBadge status={status} /></div>

      {/* Profile + Edit */}
      <div className="flex items-center gap-0.5">
        <Link href={`/restaurant/${restaurantSlug}/bar/tequila-profiles?search=${encodeURIComponent(item.brand)}`}>
          <button className="p-1.5 rounded hover:bg-amber-50 text-amber-400 hover:text-amber-700 transition-colors" title="View tequila profile">
            <GraduationCap className="w-3.5 h-3.5" />
          </button>
        </Link>
        <button onClick={() => onEdit(item)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Update inventory">
          <Edit2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ─── Combined Search Result (renders both mobile card and desktop row) ────────
function SearchResultItem({ item, onEdit, restaurantSlug }: { item: BarItem; onEdit: (i: BarItem) => void; restaurantSlug: string }) {
  return (
    <>
      <div className="md:hidden"><SearchResultCard item={item} onEdit={onEdit} restaurantSlug={restaurantSlug} /></div>
      <SearchResultRow item={item} onEdit={onEdit} restaurantSlug={restaurantSlug} />
    </>
  );
}

// ─── Grouped Browse Item (Mobile Card) ───────────────────────────────────────
// Used in grouped browse mode (no search active). Brand is implied by the group header.
function BrowseItemCard({ item, onEdit, restaurantSlug }: { item: BarItem; onEdit: (i: BarItem) => void; restaurantSlug: string }) {
  const status = getInventoryStatus(item);
  const count = parseFloat(item.bottleCount ?? "0");
  const par = parseFloat(item.parLevel ?? "2");
  const fmtNum = (n: number) => n % 1 === 0 ? n.toFixed(0) : n.toFixed(1);

  return (
    <div className="flex items-start gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
      <div className="flex flex-col items-start gap-1.5 pt-0.5 shrink-0 w-24">
        <span className={`inline-block text-xs font-medium border rounded-full px-2 py-0.5 leading-tight ${
          CATEGORY_COLORS[item.category ?? "Other"] ?? "bg-gray-100 text-gray-700 border-gray-200"
        }`}>
          {item.category ?? "Other"}
        </span>
        <StatusBadge status={status} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground leading-snug">{item.name}</p>
        {item.notes && <p className="text-xs text-muted-foreground italic mt-0.5">{item.notes}</p>}
        <p className="text-xs text-muted-foreground mt-1">
          Stock: <span className="font-medium text-foreground">{fmtNum(count)}</span>
          <span className="text-muted-foreground"> / par {fmtNum(par)}</span>
        </p>
      </div>
      <div className="flex flex-col items-end gap-2 shrink-0">
        {item.salePrice ? (
          <span className="text-sm font-bold text-foreground">${parseFloat(item.salePrice).toFixed(2)}</span>
        ) : (
          <span className="text-xs text-muted-foreground italic">TBD</span>
        )}
        <div className="flex items-center gap-0.5">
          <Link href={`/restaurant/${restaurantSlug}/bar/tequila-profiles?search=${encodeURIComponent(item.brand)}`}>
            <button className="p-1.5 rounded hover:bg-amber-50 text-amber-400 hover:text-amber-700 transition-colors" title="View tequila profile">
              <GraduationCap className="w-3.5 h-3.5" />
            </button>
          </Link>
          <button onClick={() => onEdit(item)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Update inventory">
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Grouped Browse Item (Desktop Row) ───────────────────────────────────────
function BrowseItemRow({ item, onEdit, restaurantSlug }: { item: BarItem; onEdit: (i: BarItem) => void; restaurantSlug: string }) {
  const status = getInventoryStatus(item);
  const count = parseFloat(item.bottleCount ?? "0");
  const par = parseFloat(item.parLevel ?? "2");
  const fmtNum = (n: number) => n % 1 === 0 ? n.toFixed(0) : n.toFixed(1);

  return (
    <div className="hidden md:grid md:grid-cols-[130px_1fr_100px_100px_90px_36px] items-center gap-3 px-4 py-2.5 hover:bg-muted/20 transition-colors">
      <div>
        <span className={`inline-block text-xs font-medium border rounded-full px-2 py-0.5 ${
          CATEGORY_COLORS[item.category ?? "Other"] ?? "bg-gray-100 text-gray-700 border-gray-200"
        }`}>
          {item.category ?? "Other"}
        </span>
      </div>
      <div className="min-w-0">
        <span className="text-sm text-foreground">{item.name}</span>
        {item.notes && <span className="text-xs text-muted-foreground ml-2 italic">{item.notes}</span>}
      </div>
      <div className="text-right">
        {item.salePrice ? (
          <span className="text-sm font-semibold text-foreground">${parseFloat(item.salePrice).toFixed(2)}</span>
        ) : (
          <span className="text-xs text-muted-foreground italic">TBD</span>
        )}
      </div>
      <div className="text-center">
        <span className="text-sm font-medium text-foreground">{fmtNum(count)}</span>
        <span className="text-xs text-muted-foreground"> / {fmtNum(par)}</span>
      </div>
      <div><StatusBadge status={status} /></div>
      <div className="flex items-center gap-0.5">
        <Link href={`/restaurant/${restaurantSlug}/bar/tequila-profiles?search=${encodeURIComponent(item.brand)}`}>
          <button className="p-1.5 rounded hover:bg-amber-50 text-amber-400 hover:text-amber-700 transition-colors" title="View tequila profile">
            <GraduationCap className="w-3.5 h-3.5" />
          </button>
        </Link>
        <button onClick={() => onEdit(item)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Update inventory">
          <Edit2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function BrowseItem({ item, onEdit, restaurantSlug }: { item: BarItem; onEdit: (i: BarItem) => void; restaurantSlug: string }) {
  return (
    <>
      <div className="md:hidden"><BrowseItemCard item={item} onEdit={onEdit} restaurantSlug={restaurantSlug} /></div>
      <BrowseItemRow item={item} onEdit={onEdit} restaurantSlug={restaurantSlug} />
    </>
  );
}

// ─── Brand Group (browse mode only) ──────────────────────────────────────────
function BrandGroup({ brand, items, onEdit, sortField, restaurantSlug }: {
  brand: string; items: BarItem[]; onEdit: (i: BarItem) => void; sortField: SortField; restaurantSlug: string;
}) {
  const [expanded, setExpanded] = useState(true);

  const sortedItems = useMemo(() => {
    const arr = [...items];
    if (sortField === "price-asc") arr.sort((a, b) => (a.salePrice ? parseFloat(a.salePrice) : Infinity) - (b.salePrice ? parseFloat(b.salePrice) : Infinity));
    else if (sortField === "price-desc") arr.sort((a, b) => (b.salePrice ? parseFloat(b.salePrice) : -Infinity) - (a.salePrice ? parseFloat(a.salePrice) : -Infinity));
    else if (sortField === "status") { const rank = { out: 0, low: 1, ok: 2 }; arr.sort((a, b) => rank[getInventoryStatus(a)] - rank[getInventoryStatus(b)]); }
    else arr.sort((a, b) => (CATEGORY_ORDER[a.category ?? "Other"] ?? 9) - (CATEGORY_ORDER[b.category ?? "Other"] ?? 9));
    return arr;
  }, [items, sortField]);

  const outCount = items.filter((i) => getInventoryStatus(i) === "out").length;
  const lowCount = items.filter((i) => getInventoryStatus(i) === "low").length;

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-card">
      <button
        className="w-full flex items-center justify-between px-4 py-3 bg-muted/40 hover:bg-muted/60 transition-colors text-left"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {expanded ? <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />}
          <span className="font-semibold text-foreground truncate">{brand}</span>
          <span className="text-xs text-muted-foreground shrink-0">{items.length}v</span>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-2">
          {outCount > 0 && <span className="text-xs text-red-600 font-medium">{outCount} out</span>}
          {lowCount > 0 && <span className="text-xs text-amber-600 font-medium">{lowCount} low</span>}
        </div>
      </button>
      {expanded && (
        <>
          <div className="hidden md:grid md:grid-cols-[130px_1fr_100px_100px_90px_36px] gap-3 px-4 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wide border-b border-border bg-muted/10">
            <div>Type</div><div>Variant</div><div className="text-right">Pour Price</div><div className="text-center">Count / Par</div><div>Status</div><div></div>
          </div>
          <div className="divide-y divide-border">
            {sortedItems.map((item) => <BrowseItem key={item.id} item={item} onEdit={onEdit} restaurantSlug={restaurantSlug} />)}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function BarCatalogPage() {
  const params = useParams<{ restaurant: string }>();
  const restaurantSlug = params.restaurant ?? "tipsy-taco";

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("brand");
  const [editItem, setEditItem] = useState<BarItem | null>(null);
  const [viewMode, setViewMode] = useState<"brand" | "category">("brand");

  const isSearching = search.trim().length > 0;
  // When sorting by price or status, a flat list makes more sense than brand groups
  // (brand groups would override the sort order, showing items alphabetically by brand)
  const isFlatMode = isSearching || sortField === "price-asc" || sortField === "price-desc" || sortField === "status";

  const { data: items = [], refetch } = trpc.bar.list.useQuery(
    { restaurantSlug },
    { enabled: !!restaurantSlug }
  );

  const { data: stats } = trpc.bar.getStats.useQuery(
    { restaurantSlug },
    { enabled: !!restaurantSlug }
  );

  // Filtered + sorted items (used for search results and category view)
  const filtered = useMemo(() => {
    let result = items as BarItem[];
    if (filterCategory !== "all") result = result.filter((i) => i.category === filterCategory);
    if (search.trim()) {
      const s = search.toLowerCase();
      result = result.filter((i) =>
        i.brand.toLowerCase().includes(s) ||
        i.name.toLowerCase().includes(s) ||
        (i.category ?? "").toLowerCase().includes(s) ||
        (i.notes ?? "").toLowerCase().includes(s)
      );
    }
    if (sortField === "price-asc") result = [...result].sort((a, b) => (a.salePrice ? parseFloat(a.salePrice) : Infinity) - (b.salePrice ? parseFloat(b.salePrice) : Infinity));
    else if (sortField === "price-desc") result = [...result].sort((a, b) => (b.salePrice ? parseFloat(b.salePrice) : -Infinity) - (a.salePrice ? parseFloat(a.salePrice) : -Infinity));
    else if (sortField === "status") { const rank = { out: 0, low: 1, ok: 2 }; result = [...result].sort((a, b) => rank[getInventoryStatus(a)] - rank[getInventoryStatus(b)]); }
    else result = [...result].sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name));
    return result;
  }, [items, filterCategory, search, sortField]);

  // Brand groups (used in browse mode when not searching)
  const brandGroups = useMemo(() => {
    const groups: Record<string, BarItem[]> = {};
    for (const item of filtered) {
      if (!groups[item.brand]) groups[item.brand] = [];
      groups[item.brand].push(item);
    }
    const entries = Object.entries(groups);
    if (sortField === "brand") entries.sort(([a], [b]) => a.localeCompare(b));
    return entries;
  }, [filtered, sortField]);

  const categoryGroups = useMemo(() => {
    const groups: Record<string, BarItem[]> = {};
    for (const item of filtered) {
      const cat = item.category ?? "Other";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(item);
    }
    return Object.entries(groups).sort(([a], [b]) => (CATEGORY_ORDER[a] ?? 9) - (CATEGORY_ORDER[b] ?? 9));
  }, [filtered]);

  const categories = useMemo(
    () => Array.from(new Set((items as BarItem[]).map((i) => i.category ?? "Other")))
      .sort((a, b) => (CATEGORY_ORDER[a] ?? 9) - (CATEGORY_ORDER[b] ?? 9)),
    [items]
  );

  const needsReorderItems = useMemo(
    () => (items as BarItem[]).filter((i) => getInventoryStatus(i) !== "ok"),
    [items]
  );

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
        <p className="text-sm text-muted-foreground">The bar/alcohol section is currently set up for Tipsy Taco only.</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <Wine className="w-7 h-7 text-amber-600 shrink-0" />
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-foreground">Bar Catalog</h1>
            <p className="text-muted-foreground text-sm">Tipsy Taco — Tequila &amp; Spirits</p>
          </div>
        </div>
        {/* View mode toggle — only shown in brand-grouped mode */}
        {!isFlatMode && (
          <div className="flex items-center gap-2 shrink-0">
            <Button variant={viewMode === "brand" ? "default" : "outline"} size="sm" onClick={() => setViewMode("brand")}>By Brand</Button>
            <Button variant={viewMode === "category" ? "default" : "outline"} size="sm" onClick={() => setViewMode("category")}>By Type</Button>
          </div>
        )}
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {[
            { icon: <BarChart3 className="w-4 h-4 text-muted-foreground" />, label: "Total SKUs", value: stats.total, cls: "" },
            { icon: <CheckCircle2 className="w-4 h-4 text-green-600" />, label: "In Stock", value: stats.inStock, cls: "text-green-700" },
            { icon: <AlertTriangle className="w-4 h-4 text-amber-600" />, label: "Low Stock", value: stats.lowStock, cls: "text-amber-700" },
            { icon: <XCircle className="w-4 h-4 text-red-600" />, label: "Out of Stock", value: stats.outOfStock, cls: "text-red-700" },
          ].map((s) => (
            <Card key={s.label} className="border-border">
              <CardContent className="p-3 md:p-4">
                <div className="flex items-center gap-1.5 mb-1">{s.icon}<span className="text-xs text-muted-foreground">{s.label}</span></div>
                <div className={`text-2xl font-bold ${s.cls}`}>{s.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Reorder alert */}
      {needsReorderItems.length > 0 && (
        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
          <div className="text-sm text-amber-800">
            <span className="font-medium">{needsReorderItems.length} item{needsReorderItems.length !== 1 ? "s" : ""} need attention: </span>
            {needsReorderItems.slice(0, 4).map((i) => `${i.brand} ${i.name}`).join(", ")}
            {needsReorderItems.length > 4 && ` and ${needsReorderItems.length - 4} more`}
          </div>
        </div>
      )}

      {/* Filters + Sort */}
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search brand, variant, or type…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-9"
          />
          {isSearching && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              title="Clear search"
            >
              <XIcon className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="flex-1 sm:w-40">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sortField} onValueChange={(v) => setSortField(v as SortField)}>
            <SelectTrigger className="flex-1 sm:w-44">
              <ArrowUpDown className="w-3.5 h-3.5 mr-1.5 text-muted-foreground shrink-0" />
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="brand">Brand A–Z</SelectItem>
              <SelectItem value="price-asc">Price: Low → High</SelectItem>
              <SelectItem value="price-desc">Price: High → Low</SelectItem>
              <SelectItem value="status">Needs Attention First</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ── FLAT MODE: active when searching OR when a non-brand sort is selected ── */}
      {isFlatMode && (
        <div className="border border-border rounded-lg overflow-hidden bg-card">
          {/* Flat mode header */}
          <div className="flex items-center justify-between px-4 py-2.5 bg-muted/40 border-b border-border">
            <div className="flex items-center gap-2">
              {isSearching
                ? <Search className="w-3.5 h-3.5 text-muted-foreground" />
                : <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground" />}
              <span className="text-sm font-medium text-foreground">
                {filtered.length === 0
                  ? "No results"
                  : isSearching
                    ? `${filtered.length} result${filtered.length !== 1 ? "s" : ""} for "${search}"`
                    : `${filtered.length} item${filtered.length !== 1 ? "s" : ""}`}
              </span>
            </div>
            {isSearching && (
              <button
                onClick={() => setSearch("")}
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
              >
                <XIcon className="w-3 h-3" /> Clear
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Wine className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No spirits match "<strong>{search}</strong>".</p>
              <p className="text-xs mt-1">Try searching by brand (e.g., "Patrón"), type (e.g., "Blanco"), or variant name.</p>
            </div>
          ) : (
            <>
              {/* Desktop column headers for flat list */}
              <div className="hidden md:grid md:grid-cols-[130px_1fr_100px_100px_90px_36px] gap-3 px-4 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wide border-b border-border bg-muted/10">
                <div>Type</div>
                <div>Brand — Variant</div>
                <div className="text-right">Pour Price</div>
                <div className="text-center">Count / Par</div>
                <div>Status</div>
                <div></div>
              </div>
              <div className="divide-y divide-border">
                {filtered.map((item) => (
                  <SearchResultItem key={item.id} item={item} onEdit={setEditItem} restaurantSlug={restaurantSlug} />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── BROWSE MODE (brand A-Z only, no search, no price sort) ── */}
      {!isFlatMode && viewMode === "brand" && (
        <div className="space-y-2">
          {brandGroups.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Wine className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No items match your filters.</p>
            </div>
          ) : (
            brandGroups.map(([brand, brandItems]) => (
              <BrandGroup key={brand} brand={brand} items={brandItems} onEdit={setEditItem} sortField={sortField} restaurantSlug={restaurantSlug} />
            ))
          )}
        </div>
      )}

      {!isFlatMode && viewMode === "category" && (
        <div className="space-y-5">
          {categoryGroups.map(([category, catItems]) => (
            <div key={category}>
              <div className="flex items-center gap-2 mb-2">
                <span className={`inline-block text-sm font-semibold border rounded-full px-3 py-0.5 ${
                  CATEGORY_COLORS[category] ?? "bg-gray-100 text-gray-700 border-gray-200"
                }`}>{category}</span>
                <span className="text-xs text-muted-foreground">{catItems.length} item{catItems.length !== 1 ? "s" : ""}</span>
              </div>
              <div className="border border-border rounded-lg overflow-hidden bg-card">
                <div className="hidden md:grid md:grid-cols-[130px_1fr_100px_100px_90px_36px] gap-3 px-4 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wide border-b border-border bg-muted/10">
                  <div>Type</div><div>Brand — Variant</div><div className="text-right">Pour Price</div><div className="text-center">Count / Par</div><div>Status</div><div></div>
                </div>
                <div className="divide-y divide-border">
                  {[...catItems].sort((a, b) => a.brand.localeCompare(b.brand)).map((item) => (
                    // In category view, brand is not obvious from the group header, so use SearchResultItem which shows brand
                    <SearchResultItem key={item.id} item={item} onEdit={setEditItem} restaurantSlug={restaurantSlug} />
                  ))}
                </div>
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
