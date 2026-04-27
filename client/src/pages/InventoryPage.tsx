import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Package, Search, Plus, AlertTriangle, CheckCircle, ClipboardList,
  ArrowDown, ArrowUp, Pencil, Trash2, History, Save
} from "lucide-react";

type InventoryItem = {
  id: number;
  restaurantSlug: string;
  name: string;
  category: string;
  currentStock: string;
  parLevel: string;
  reorderPoint: string;
  unitOfMeasure: string;
  preferredVendor: string | null;
  vendorItemCode: string | null;
  lastCountDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function getStockStatus(item: InventoryItem) {
  const stock = Number(item.currentStock);
  const reorder = Number(item.reorderPoint);
  const par = Number(item.parLevel);
  if (stock <= reorder) return "critical";
  if (stock < par) return "warning";
  return "good";
}

export default function InventoryPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "";
  const [tab, setTab] = useState("inventory");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showBelowPar, setShowBelowPar] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [countMode, setCountMode] = useState(false);
  const [countValues, setCountValues] = useState<Record<number, string>>({});
  const [countNotes, setCountNotes] = useState<Record<number, string>>({});

  // Form state for add/edit
  const [form, setForm] = useState({
    name: "", category: "", currentStock: "0", parLevel: "0", reorderPoint: "0",
    unitOfMeasure: "each", preferredVendor: "", vendorItemCode: "",
  });

  const utils = trpc.useUtils();
  const { data: items = [], isLoading } = trpc.inventory.list.useQuery({
    restaurantSlug: slug, category: categoryFilter === "all" ? undefined : categoryFilter,
    search: search || undefined, belowPar: showBelowPar || undefined,
  });
  const { data: categories = [] } = trpc.inventory.getCategories.useQuery({ restaurantSlug: slug });
  const { data: summary } = trpc.inventory.getSummary.useQuery({ restaurantSlug: slug });
  const { data: countHistory = [] } = trpc.inventory.getCountHistory.useQuery({ restaurantSlug: slug, limit: 50 });

  const createMut = trpc.inventory.create.useMutation({
    onSuccess: () => { utils.inventory.list.invalidate(); utils.inventory.getSummary.invalidate(); utils.inventory.getCategories.invalidate(); setAddOpen(false); toast.success("Item added"); },
  });
  const updateMut = trpc.inventory.update.useMutation({
    onSuccess: () => { utils.inventory.list.invalidate(); utils.inventory.getSummary.invalidate(); setEditItem(null); toast.success("Item updated"); },
  });
  const deleteMut = trpc.inventory.delete.useMutation({
    onSuccess: () => { utils.inventory.list.invalidate(); utils.inventory.getSummary.invalidate(); utils.inventory.getCategories.invalidate(); toast.success("Item deleted"); },
  });
  const bulkCountMut = trpc.inventory.recordBulkCount.useMutation({
    onSuccess: (data) => {
      utils.inventory.list.invalidate(); utils.inventory.getSummary.invalidate(); utils.inventory.getCountHistory.invalidate();
      setCountMode(false); setCountValues({}); setCountNotes({});
      toast.success(`${data.count} items counted`);
    },
  });

  const groupedItems = useMemo(() => {
    const groups: Record<string, InventoryItem[]> = {};
    for (const item of items) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [items]);

  function openAdd() {
    setForm({ name: "", category: "", currentStock: "0", parLevel: "0", reorderPoint: "0", unitOfMeasure: "each", preferredVendor: "", vendorItemCode: "" });
    setAddOpen(true);
  }
  function openEdit(item: InventoryItem) {
    setForm({
      name: item.name, category: item.category, currentStock: String(item.currentStock),
      parLevel: String(item.parLevel), reorderPoint: String(item.reorderPoint),
      unitOfMeasure: item.unitOfMeasure, preferredVendor: item.preferredVendor || "",
      vendorItemCode: item.vendorItemCode || "",
    });
    setEditItem(item);
  }
  function handleSave() {
    if (editItem) {
      updateMut.mutate({ id: editItem.id, name: form.name, category: form.category, currentStock: Number(form.currentStock), parLevel: Number(form.parLevel), reorderPoint: Number(form.reorderPoint), unitOfMeasure: form.unitOfMeasure, preferredVendor: form.preferredVendor || undefined, vendorItemCode: form.vendorItemCode || undefined });
    } else {
      createMut.mutate({ restaurantSlug: slug, name: form.name, category: form.category, currentStock: Number(form.currentStock), parLevel: Number(form.parLevel), reorderPoint: Number(form.reorderPoint), unitOfMeasure: form.unitOfMeasure, preferredVendor: form.preferredVendor || undefined, vendorItemCode: form.vendorItemCode || undefined });
    }
  }
  function handleBulkCount() {
    const counts = Object.entries(countValues)
      .filter(([, v]) => v !== "" && v !== undefined)
      .map(([id, qty]) => ({
        inventoryItemId: Number(id),
        countedQuantity: Number(qty),
        notes: countNotes[Number(id)] || undefined,
      }));
    if (counts.length === 0) { toast.error("No counts entered"); return; }
    bulkCountMut.mutate({ counts });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Total Items</span>
            </div>
            <p className="text-xl sm:text-2xl font-bold mt-1">{summary?.totalItems ?? 0}</p>
          </CardContent>
        </Card>
        <Card className={summary?.belowReorder ? "border-red-500/50" : ""}>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500" />
              <span className="text-xs text-muted-foreground">Need Reorder</span>
            </div>
            <p className="text-xl sm:text-2xl font-bold mt-1 text-red-500">{summary?.belowReorder ?? 0}</p>
          </CardContent>
        </Card>
        <Card className={summary?.belowPar ? "border-yellow-500/50" : ""}>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2">
              <ArrowDown className="h-4 w-4 text-yellow-500" />
              <span className="text-xs text-muted-foreground">Below Par</span>
            </div>
            <p className="text-xl sm:text-2xl font-bold mt-1 text-yellow-500">{summary?.belowPar ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span className="text-xs text-muted-foreground">Categories</span>
            </div>
            <p className="text-xl sm:text-2xl font-bold mt-1">{summary?.categories ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full grid grid-cols-3">
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="count">Count</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        {/* ─── Inventory Tab ─── */}
        <TabsContent value="inventory" className="space-y-4 mt-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search items..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <div className="flex gap-2">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-[140px]"><SelectValue placeholder="Category" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button variant={showBelowPar ? "destructive" : "outline"} size="sm" onClick={() => setShowBelowPar(!showBelowPar)}>
                <AlertTriangle className="h-4 w-4 mr-1" /> Low
              </Button>
              <Button onClick={openAdd} size="sm"><Plus className="h-4 w-4 mr-1" /> Add</Button>
            </div>
          </div>

          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">Loading inventory...</div>
          ) : items.length === 0 ? (
            <Card><CardContent className="py-12 text-center text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="font-medium">No inventory items yet</p>
              <p className="text-sm mt-1">Add items to start tracking inventory</p>
              <Button onClick={openAdd} className="mt-4"><Plus className="h-4 w-4 mr-1" /> Add First Item</Button>
            </CardContent></Card>
          ) : (
            groupedItems.map(([category, catItems]) => (
              <div key={category}>
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">{category}</h3>
                <div className="space-y-1">
                  {catItems.map(item => {
                    const status = getStockStatus(item);
                    return (
                      <div key={item.id} className={`flex items-center justify-between p-3 rounded-lg border ${
                        status === "critical" ? "border-red-500/50 bg-red-500/5" :
                        status === "warning" ? "border-yellow-500/50 bg-yellow-500/5" :
                        "border-border"
                      }`}>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium truncate">{item.name}</span>
                            {status === "critical" && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">REORDER</Badge>}
                            {status === "warning" && <Badge className="text-[10px] px-1.5 py-0 bg-yellow-500">LOW</Badge>}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                            <span>Stock: <strong className={status === "critical" ? "text-red-500" : status === "warning" ? "text-yellow-500" : "text-foreground"}>{item.currentStock}</strong> {item.unitOfMeasure}</span>
                            <span>Par: {item.parLevel}</span>
                            <span>Reorder: {item.reorderPoint}</span>
                            {item.preferredVendor && <span className="hidden sm:inline">Vendor: {item.preferredVendor}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 ml-2">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(item)}><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => { if (confirm("Delete this item?")) deleteMut.mutate({ id: item.id }); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </TabsContent>

        {/* ─── Count Tab (Mobile-Friendly) ─── */}
        <TabsContent value="count" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <ClipboardList className="h-5 w-5" /> Inventory Count
                  </CardTitle>
                  <CardDescription>Tap each item to enter the current count</CardDescription>
                </div>
                {!countMode ? (
                  <Button onClick={() => { setCountMode(true); setCountValues({}); setCountNotes({}); }}>
                    Start Count
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => { setCountMode(false); setCountValues({}); setCountNotes({}); }}>Cancel</Button>
                    <Button size="sm" onClick={handleBulkCount} disabled={bulkCountMut.isPending}>
                      <Save className="h-4 w-4 mr-1" /> Save ({Object.values(countValues).filter(v => v !== "").length})
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {!countMode ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ClipboardList className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Tap "Start Count" to begin an inventory count session</p>
                  <p className="text-sm mt-1">Scroll through items and enter current quantities</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedItems.map(([category, catItems]) => (
                    <div key={category}>
                      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 sticky top-0 bg-card py-1">{category}</h4>
                      <div className="space-y-2">
                        {catItems.map(item => {
                          const status = getStockStatus(item);
                          const counted = countValues[item.id] !== undefined && countValues[item.id] !== "";
                          return (
                            <div key={item.id} className={`p-3 rounded-lg border ${counted ? "border-green-500/50 bg-green-500/5" : status === "critical" ? "border-red-500/30" : "border-border"}`}>
                              <div className="flex items-center justify-between mb-2">
                                <div>
                                  <span className="font-medium text-sm">{item.name}</span>
                                  <div className="text-xs text-muted-foreground">
                                    Par: {item.parLevel} | Last: {item.currentStock} {item.unitOfMeasure}
                                  </div>
                                </div>
                                {counted && <CheckCircle className="h-5 w-5 text-green-500 shrink-0" />}
                              </div>
                              <div className="flex gap-2">
                                <Input
                                  type="number"
                                  inputMode="decimal"
                                  placeholder="Count..."
                                  className="h-10 text-lg font-mono"
                                  value={countValues[item.id] ?? ""}
                                  onChange={e => setCountValues(prev => ({ ...prev, [item.id]: e.target.value }))}
                                />
                                <Input
                                  placeholder="Notes"
                                  className="h-10 text-sm flex-1"
                                  value={countNotes[item.id] ?? ""}
                                  onChange={e => setCountNotes(prev => ({ ...prev, [item.id]: e.target.value }))}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── History Tab ─── */}
        <TabsContent value="history" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2"><History className="h-5 w-5" /> Count History</CardTitle>
            </CardHeader>
            <CardContent>
              {countHistory.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">No count history yet</p>
              ) : (
                <div className="space-y-2">
                  {countHistory.map(entry => (
                    <div key={entry.id} className="flex items-center justify-between p-2 rounded border text-sm">
                      <div>
                        <span className="font-medium">{entry.itemName}</span>
                        <span className="text-muted-foreground ml-2">({entry.itemCategory})</span>
                        {entry.notes && <p className="text-xs text-muted-foreground mt-0.5">{entry.notes}</p>}
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <span className="font-mono font-bold">{entry.countedQuantity}</span>
                        <div className="text-xs text-muted-foreground">
                          {entry.countedByName || "Unknown"} · {entry.countDate ? new Date(entry.countDate).toLocaleDateString() : ""}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ─── Add/Edit Dialog ─── */}
      <Dialog open={addOpen || !!editItem} onOpenChange={open => { if (!open) { setAddOpen(false); setEditItem(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit Item" : "Add Inventory Item"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Name *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <Label>Category *</Label>
              <Input value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} placeholder="e.g. Produce, Liquor, Dry Goods" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label>Current Stock</Label>
                <Input type="number" value={form.currentStock} onChange={e => setForm(f => ({ ...f, currentStock: e.target.value }))} />
              </div>
              <div>
                <Label>Par Level</Label>
                <Input type="number" value={form.parLevel} onChange={e => setForm(f => ({ ...f, parLevel: e.target.value }))} />
              </div>
              <div>
                <Label>Reorder Point</Label>
                <Input type="number" value={form.reorderPoint} onChange={e => setForm(f => ({ ...f, reorderPoint: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Unit of Measure</Label>
                <Select value={form.unitOfMeasure} onValueChange={v => setForm(f => ({ ...f, unitOfMeasure: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["each", "case", "bottle", "lb", "oz", "gallon", "bag", "box", "can", "jar", "pack", "roll", "sheet"].map(u =>
                      <SelectItem key={u} value={u}>{u}</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Preferred Vendor</Label>
                <Input value={form.preferredVendor} onChange={e => setForm(f => ({ ...f, preferredVendor: e.target.value }))} placeholder="e.g. Sysco" />
              </div>
            </div>
            <div>
              <Label>Vendor Item Code</Label>
              <Input value={form.vendorItemCode} onChange={e => setForm(f => ({ ...f, vendorItemCode: e.target.value }))} placeholder="Optional" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAddOpen(false); setEditItem(null); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={!form.name || !form.category || createMut.isPending || updateMut.isPending}>
              {editItem ? "Update" : "Add Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
