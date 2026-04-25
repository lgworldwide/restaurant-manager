import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Package, Search, AlertTriangle, CheckCircle2, XCircle,
  ChevronDown, ChevronRight, Edit2, RefreshCw,
} from "lucide-react";

interface CateringItem {
  id: number;
  category: string;
  name: string;
  unit: string;
  currentQty: string;
  parLevel: string | null;
  reorderPoint: string | null;
  notes: string | null;
  isActive: boolean;
  sortOrder: number;
}

const CATEGORY_COLORS: Record<string, string> = {
  "Taco Bar":      "bg-orange-100 text-orange-800 border-orange-200",
  "Fajita Bar":    "bg-amber-100 text-amber-800 border-amber-200",
  "Box Lunch":     "bg-yellow-100 text-yellow-800 border-yellow-200",
  "Sides":         "bg-green-100 text-green-800 border-green-200",
  "Dips":          "bg-teal-100 text-teal-800 border-teal-200",
  "Supplies":      "bg-slate-100 text-slate-700 border-slate-200",
  "Proteins":      "bg-red-100 text-red-800 border-red-200",
  "Condiments":    "bg-lime-100 text-lime-800 border-lime-200",
  "Tortillas & Shells": "bg-sky-100 text-sky-800 border-sky-200",
};

const CATEGORY_ORDER: Record<string, number> = {
  "Proteins": 1, "Tortillas & Shells": 2, "Taco Bar": 3, "Fajita Bar": 4,
  "Box Lunch": 5, "Sides": 6, "Dips": 7, "Condiments": 8, "Supplies": 9,
};

function getStatus(item: CateringItem): "out" | "low" | "ok" {
  const qty = parseFloat(item.currentQty ?? "0");
  const reorder = parseFloat(item.reorderPoint ?? "0");
  if (qty === 0) return "out";
  if (reorder > 0 && qty <= reorder) return "low";
  return "ok";
}

function StatusBadge({ status }: { status: "out" | "low" | "ok" }) {
  if (status === "out") return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
      <XCircle className="w-3 h-3" /> Out
    </span>
  );
  if (status === "low") return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
      <AlertTriangle className="w-3 h-3" /> Low
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 border border-green-200 rounded-full px-2 py-0.5">
      <CheckCircle2 className="w-3 h-3" /> OK
    </span>
  );
}

function EditDialog({ item, open, onClose, onSaved }: {
  item: CateringItem; open: boolean; onClose: () => void; onSaved: () => void;
}) {
  const [qty, setQty] = useState(item.currentQty ?? "0");
  const [par, setPar] = useState(item.parLevel ?? "0");
  const [reorder, setReorder] = useState(item.reorderPoint ?? "0");
  const [notes, setNotes] = useState(item.notes ?? "");

  const updateMutation = trpc.catering.updateInventoryQty.useMutation({
    onSuccess: () => { toast.success(`Updated ${item.name}`); onSaved(); onClose(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate">{item.name}</span>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div>
            <label className="text-sm font-medium">Current Quantity ({item.unit})</label>
            <Input type="number" min="0" step="0.5" value={qty} onChange={e => setQty(e.target.value)} className="mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">Par Level</label>
              <Input type="number" min="0" step="0.5" value={par} onChange={e => setPar(e.target.value)} className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Reorder At</label>
              <Input type="number" min="0" step="0.5" value={reorder} onChange={e => setReorder(e.target.value)} className="mt-1" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">Notes</label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes..." className="mt-1" />
          </div>
          <div className="flex gap-2 pt-1">
            <Button
              onClick={() => updateMutation.mutate({ id: item.id, currentQty: qty, parLevel: par, reorderPoint: reorder, notes })}
              disabled={updateMutation.isPending}
              className="flex-1"
            >
              {updateMutation.isPending ? "Saving..." : "Save"}
            </Button>
            <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CategoryGroup({ category, items, onEdit }: {
  category: string; items: CateringItem[]; onEdit: (i: CateringItem) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const outCount = items.filter(i => getStatus(i) === "out").length;
  const lowCount = items.filter(i => getStatus(i) === "low").length;

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-card">
      <button
        className="w-full flex items-center justify-between px-4 py-3 bg-muted/40 hover:bg-muted/60 transition-colors text-left"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2.5">
          {expanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
          <span className={`inline-block text-xs font-semibold border rounded-full px-2.5 py-0.5 ${CATEGORY_COLORS[category] ?? "bg-gray-100 text-gray-700 border-gray-200"}`}>
            {category}
          </span>
          <span className="text-xs text-muted-foreground">{items.length} item{items.length !== 1 ? "s" : ""}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {outCount > 0 && <span className="text-xs text-red-600 font-medium">{outCount} out</span>}
          {lowCount > 0 && <span className="text-xs text-amber-600 font-medium">{lowCount} low</span>}
        </div>
      </button>
      {expanded && (
        <>
          {/* Desktop header */}
          <div className="hidden md:grid md:grid-cols-[1fr_100px_120px_80px_36px] gap-3 px-4 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wide border-b border-border bg-muted/10">
            <div>Item</div>
            <div className="text-center">Qty / Par</div>
            <div className="text-center">Unit</div>
            <div>Status</div>
            <div></div>
          </div>
          <div className="divide-y divide-border">
            {items.map(item => {
              const status = getStatus(item);
              const qty = parseFloat(item.currentQty ?? "0");
              const par = parseFloat(item.parLevel ?? "0");
              const fmtNum = (n: number) => n % 1 === 0 ? n.toFixed(0) : n.toFixed(1);
              return (
                <div key={item.id}>
                  {/* Mobile card */}
                  <div className="md:hidden flex items-start gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{item.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {fmtNum(qty)} / par {fmtNum(par)} {item.unit}
                      </p>
                      {item.notes && <p className="text-xs text-muted-foreground italic mt-0.5">{item.notes}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <StatusBadge status={status} />
                      <button onClick={() => onEdit(item)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {/* Desktop row */}
                  <div className="hidden md:grid md:grid-cols-[1fr_100px_120px_80px_36px] items-center gap-3 px-4 py-2.5 hover:bg-muted/20 transition-colors">
                    <div>
                      <span className="text-sm text-foreground">{item.name}</span>
                      {item.notes && <span className="text-xs text-muted-foreground ml-2 italic">{item.notes}</span>}
                    </div>
                    <div className="text-center text-sm">
                      <span className="font-medium text-foreground">{fmtNum(qty)}</span>
                      {par > 0 && <span className="text-muted-foreground text-xs"> / {fmtNum(par)}</span>}
                    </div>
                    <div className="text-center text-xs text-muted-foreground">{item.unit}</div>
                    <div><StatusBadge status={status} /></div>
                    <button onClick={() => onEdit(item)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default function CateringInventoryPage() {
  const [search, setSearch] = useState("");
  const [editItem, setEditItem] = useState<CateringItem | null>(null);

  const { data: items = [], refetch, isLoading } = trpc.catering.listInventory.useQuery({ restaurantSlug: "sangrias" });

  const filtered = useMemo(() => {
    const s = search.toLowerCase().trim();
    if (!s) return items as CateringItem[];
    return (items as CateringItem[]).filter(i =>
      i.name.toLowerCase().includes(s) || i.category.toLowerCase().includes(s)
    );
  }, [items, search]);

  const grouped = useMemo(() => {
    const groups: Record<string, CateringItem[]> = {};
    for (const item of filtered) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    }
    return Object.entries(groups).sort(([a], [b]) =>
      (CATEGORY_ORDER[a] ?? 99) - (CATEGORY_ORDER[b] ?? 99)
    );
  }, [filtered]);

  const totalItems = (items as CateringItem[]).length;
  const outCount = (items as CateringItem[]).filter(i => getStatus(i) === "out").length;
  const lowCount = (items as CateringItem[]).filter(i => getStatus(i) === "low").length;
  const okCount = totalItems - outCount - lowCount;

  return (
    <div className="p-4 md:p-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <Package className="w-7 h-7 text-amber-600 shrink-0" />
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-foreground">Catering Inventory</h1>
            <p className="text-muted-foreground text-sm">Sangrias — 2026 Catering Menu Ingredients</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="shrink-0">
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <Card className="border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <span className="text-xs text-muted-foreground">Stocked</span>
            </div>
            <div className="text-2xl font-bold text-green-700">{okCount}</div>
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span className="text-xs text-muted-foreground">Low Stock</span>
            </div>
            <div className="text-2xl font-bold text-amber-700">{lowCount}</div>
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <XCircle className="w-4 h-4 text-red-600" />
              <span className="text-xs text-muted-foreground">Out of Stock</span>
            </div>
            <div className="text-2xl font-bold text-red-700">{outCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search ingredients or category…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">
          <Package className="w-10 h-10 mx-auto mb-3 opacity-30 animate-pulse" />
          <p>Loading inventory…</p>
        </div>
      ) : grouped.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No items found{search ? ` for "${search}"` : ""}.</p>
          {!search && totalItems === 0 && (
            <p className="text-xs mt-1">Run the seed script to populate catering inventory.</p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {grouped.map(([category, catItems]) => (
            <CategoryGroup key={category} category={category} items={catItems} onEdit={setEditItem} />
          ))}
        </div>
      )}

      {editItem && (
        <EditDialog
          item={editItem}
          open={!!editItem}
          onClose={() => setEditItem(null)}
          onSaved={() => refetch()}
        />
      )}
    </div>
  );
}
