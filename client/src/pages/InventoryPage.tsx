import { useState, useMemo, useRef } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  Package, Search, Plus, AlertTriangle, CheckCircle, ClipboardList,
  ArrowDown, Pencil, Trash2, History, Save, Upload, FileSpreadsheet,
  Calendar, User, CheckCircle2, XCircle, Loader2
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

type UploadPreviewItem = {
  rowIndex: number;
  spreadsheetName: string;
  matchedItemId: number | null;
  matchedItemName: string | null;
  currentStock: string;
  newQuantity: number;
  category: string | null;
  unit: string | null;
  isNew: boolean;
};

function getStockStatus(item: InventoryItem) {
  const stock = Number(item.currentStock);
  const reorder = Number(item.reorderPoint);
  const par = Number(item.parLevel);
  if (stock <= reorder) return "critical";
  if (stock < par) return "warning";
  return "good";
}

function timeAgo(date: Date | string | null) {
  if (!date) return "Never";
  const d = new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString();
}

export default function InventoryPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "";
  const { user } = useAuth();
  const [tab, setTab] = useState("inventory");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showBelowPar, setShowBelowPar] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [countMode, setCountMode] = useState(false);
  const [countValues, setCountValues] = useState<Record<number, string>>({});
  const [countNotes, setCountNotes] = useState<Record<number, string>>({});

  // Upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadPreview, setUploadPreview] = useState<{
    fileName: string;
    matched: UploadPreviewItem[];
    matchedCount: number;
    unmatchedCount: number;
    columns: { name: string; quantity: string; category?: string; unit?: string };
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [includeUnmatched, setIncludeUnmatched] = useState(false);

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
  const { data: uploadHistory = [] } = trpc.inventory.getUploadHistory.useQuery({ restaurantSlug: slug, limit: 20 });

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

  // ─── Spreadsheet Upload ─────────────────────────────────────────────────
  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("restaurantSlug", slug);
      const resp = await fetch("/api/inventory/upload-preview", { method: "POST", body: formData });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        toast.error(data.error || "Failed to parse file");
        return;
      }
      setUploadPreview({
        fileName: data.fileName,
        matched: data.matched,
        matchedCount: data.matchedCount,
        unmatchedCount: data.unmatchedCount,
        columns: data.columns,
      });
      setIncludeUnmatched(false);
      toast.success(`Parsed ${data.matched.length} rows from ${data.fileName}`);
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleConfirmUpload() {
    if (!uploadPreview) return;
    setConfirming(true);
    try {
      const matchedItems = uploadPreview.matched.filter(m => m.matchedItemId);
      const newItems = includeUnmatched
        ? uploadPreview.matched.filter(m => !m.matchedItemId).map(m => ({
            name: m.spreadsheetName,
            quantity: m.newQuantity,
            category: m.category || "Uncategorized",
            unit: m.unit || "each",
          }))
        : [];

      const resp = await fetch("/api/inventory/upload-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantSlug: slug,
          fileName: uploadPreview.fileName,
          uploadedByName: user?.name || "Unknown",
          items: matchedItems,
          createNew: newItems,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        toast.error(data.error || "Failed to apply updates");
        return;
      }
      toast.success(`Updated ${data.updatedCount} items${data.createdCount ? `, created ${data.createdCount} new` : ""}`);
      setUploadPreview(null);
      utils.inventory.list.invalidate();
      utils.inventory.getSummary.invalidate();
      utils.inventory.getCountHistory.invalidate();
      utils.inventory.getUploadHistory.invalidate();
    } catch (err: any) {
      toast.error(err.message || "Confirm failed");
    } finally {
      setConfirming(false);
    }
  }

  // Most recent upload date
  const lastUploadDate = uploadHistory.length > 0 ? uploadHistory[0].createdAt : null;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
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
        <Card className="border-blue-500/30 bg-blue-500/5">
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue-500" />
              <span className="text-xs text-muted-foreground">Last Updated</span>
            </div>
            <p className="text-sm font-semibold mt-1 text-blue-600">{timeAgo(lastUploadDate || summary?.lastCountDate || null)}</p>
            {lastUploadDate && (
              <p className="text-[10px] text-muted-foreground">{new Date(lastUploadDate).toLocaleDateString()}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full grid grid-cols-4">
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="upload">
            <Upload className="h-3.5 w-3.5 mr-1" /> Upload
          </TabsTrigger>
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
              <p className="text-sm mt-1">Add items or upload a spreadsheet to start tracking</p>
              <div className="flex gap-2 justify-center mt-4">
                <Button onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add Item</Button>
                <Button variant="outline" onClick={() => setTab("upload")}><Upload className="h-4 w-4 mr-1" /> Upload Spreadsheet</Button>
              </div>
            </CardContent></Card>
          ) : (
            groupedItems.map(([category, catItems]) => (
              <div key={category}>
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">{category} <span className="text-xs font-normal">({catItems.length})</span></h3>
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
                            {status === "critical" && <Badge className="text-[10px] px-1.5 py-0 bg-red-600">REORDER</Badge>}
                            {status === "warning" && <Badge className="text-[10px] px-1.5 py-0 bg-yellow-500">LOW</Badge>}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                            <span>Stock: <strong className={status === "critical" ? "text-red-500" : status === "warning" ? "text-yellow-500" : "text-foreground"}>{item.currentStock}</strong> {item.unitOfMeasure}</span>
                            <span>Par: {item.parLevel}</span>
                            <span>Reorder: {item.reorderPoint}</span>
                            {item.preferredVendor && <span className="hidden sm:inline">Vendor: {item.preferredVendor}</span>}
                            {item.lastCountDate && <span className="hidden sm:inline text-blue-500">Updated: {timeAgo(item.lastCountDate)}</span>}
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

        {/* ─── Upload Tab ─── */}
        <TabsContent value="upload" className="space-y-4 mt-4">
          {!uploadPreview ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileSpreadsheet className="h-5 w-5" /> Upload Inventory Spreadsheet
                </CardTitle>
                <CardDescription>
                  Upload an Excel (.xlsx, .xls) or CSV file to update inventory quantities in bulk.
                  The system will match items by name and show a preview before applying changes.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  className="border-2 border-dashed rounded-lg p-8 sm:p-12 text-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploading ? (
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="h-12 w-12 animate-spin text-primary" />
                      <p className="font-medium">Parsing spreadsheet...</p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <Upload className="h-12 w-12 text-muted-foreground" />
                      <div>
                        <p className="font-medium">Click to upload or drag and drop</p>
                        <p className="text-sm text-muted-foreground mt-1">Excel (.xlsx, .xls) or CSV files</p>
                      </div>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv,.txt"
                    className="hidden"
                    onChange={handleFileUpload}
                    disabled={uploading}
                  />
                </div>

                <div className="mt-6 space-y-3">
                  <h4 className="font-medium text-sm">Expected spreadsheet format:</h4>
                  <div className="bg-muted/50 rounded-lg p-4 text-sm">
                    <p className="text-muted-foreground mb-2">Your spreadsheet should have columns for:</p>
                    <ul className="space-y-1 text-muted-foreground">
                      <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" /> <strong>Item Name</strong> — matches to existing inventory items</li>
                      <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" /> <strong>Quantity / Count</strong> — the new stock quantity</li>
                      <li className="flex items-center gap-2"><span className="h-3.5 w-3.5 shrink-0 text-center text-muted-foreground text-xs">opt</span> <strong>Category</strong> — for new items (optional)</li>
                      <li className="flex items-center gap-2"><span className="h-3.5 w-3.5 shrink-0 text-center text-muted-foreground text-xs">opt</span> <strong>Unit</strong> — unit of measure (optional)</li>
                    </ul>
                  </div>
                </div>

                {/* Recent Uploads */}
                {uploadHistory.length > 0 && (
                  <div className="mt-6">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2"><History className="h-4 w-4" /> Recent Uploads</h4>
                    <div className="space-y-2">
                      {uploadHistory.slice(0, 5).map(upload => (
                        <div key={upload.id} className="flex items-center justify-between p-3 rounded-lg border text-sm">
                          <div className="flex items-center gap-3">
                            <FileSpreadsheet className="h-4 w-4 text-blue-500 shrink-0" />
                            <div>
                              <span className="font-medium">{upload.fileName}</span>
                              <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                                <User className="h-3 w-3" /> {upload.uploadedByName}
                                <span>·</span>
                                <span>{upload.itemsUpdated} updated{upload.itemsCreated > 0 ? `, ${upload.itemsCreated} created` : ""}</span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0 ml-2">
                            <div className="text-xs text-muted-foreground">
                              {new Date(upload.createdAt).toLocaleDateString()}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              {new Date(upload.createdAt).toLocaleTimeString()}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            /* ─── Upload Preview ─── */
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <FileSpreadsheet className="h-5 w-5" /> Upload Preview: {uploadPreview.fileName}
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Review the matched items below. Confirm to update inventory quantities.
                    </CardDescription>
                  </div>
                  <Button variant="outline" onClick={() => setUploadPreview(null)}>Cancel</Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Summary */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 text-center">
                    <p className="text-2xl font-bold text-green-600">{uploadPreview.matchedCount}</p>
                    <p className="text-xs text-muted-foreground">Matched Items</p>
                  </div>
                  <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 text-center">
                    <p className="text-2xl font-bold text-yellow-600">{uploadPreview.unmatchedCount}</p>
                    <p className="text-xs text-muted-foreground">Unmatched</p>
                  </div>
                  <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3 text-center">
                    <p className="text-2xl font-bold text-blue-600">{uploadPreview.matched.length}</p>
                    <p className="text-xs text-muted-foreground">Total Rows</p>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground">
                  Detected columns: Name=<strong>{uploadPreview.columns.name}</strong>, Quantity=<strong>{uploadPreview.columns.quantity}</strong>
                  {uploadPreview.columns.category && <>, Category=<strong>{uploadPreview.columns.category}</strong></>}
                  {uploadPreview.columns.unit && <>, Unit=<strong>{uploadPreview.columns.unit}</strong></>}
                </div>

                {/* Matched Items */}
                <div>
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500" /> Matched Items ({uploadPreview.matchedCount})
                  </h4>
                  <div className="max-h-[300px] overflow-y-auto space-y-1">
                    {uploadPreview.matched.filter(m => m.matchedItemId).map((m, i) => (
                      <div key={i} className="flex items-center justify-between p-2 rounded border text-sm">
                        <div className="flex-1 min-w-0">
                          <span className="font-medium truncate">{m.matchedItemName}</span>
                          {m.spreadsheetName !== m.matchedItemName && (
                            <span className="text-xs text-muted-foreground ml-1">(from: {m.spreadsheetName})</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 ml-2 shrink-0">
                          <span className="text-muted-foreground text-xs">{m.currentStock}</span>
                          <span className="text-muted-foreground">→</span>
                          <span className="font-mono font-bold text-green-600">{m.newQuantity}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Unmatched Items */}
                {uploadPreview.unmatchedCount > 0 && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-sm flex items-center gap-2">
                        <XCircle className="h-4 w-4 text-yellow-500" /> Unmatched Items ({uploadPreview.unmatchedCount})
                      </h4>
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <Checkbox checked={includeUnmatched} onCheckedChange={(v) => setIncludeUnmatched(!!v)} />
                        Create as new items
                      </label>
                    </div>
                    <div className="max-h-[200px] overflow-y-auto space-y-1">
                      {uploadPreview.matched.filter(m => !m.matchedItemId).map((m, i) => (
                        <div key={i} className="flex items-center justify-between p-2 rounded border border-yellow-500/30 bg-yellow-500/5 text-sm">
                          <div className="flex-1 min-w-0">
                            <span className="font-medium truncate">{m.spreadsheetName}</span>
                            {m.category && <span className="text-xs text-muted-foreground ml-1">({m.category})</span>}
                          </div>
                          <span className="font-mono font-bold ml-2 shrink-0">{m.newQuantity}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Confirm Button */}
                <div className="flex justify-end gap-2 pt-2 border-t">
                  <Button variant="outline" onClick={() => setUploadPreview(null)}>Cancel</Button>
                  <Button onClick={handleConfirmUpload} disabled={confirming || uploadPreview.matchedCount === 0}>
                    {confirming ? (
                      <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Applying...</>
                    ) : (
                      <><CheckCircle2 className="h-4 w-4 mr-1" /> Confirm Update ({uploadPreview.matchedCount} items)</>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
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
          {/* Upload History */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2"><FileSpreadsheet className="h-5 w-5" /> Upload History</CardTitle>
            </CardHeader>
            <CardContent>
              {uploadHistory.length === 0 ? (
                <p className="text-center py-6 text-muted-foreground">No spreadsheet uploads yet</p>
              ) : (
                <div className="space-y-2">
                  {uploadHistory.map(upload => (
                    <div key={upload.id} className="flex items-center justify-between p-3 rounded-lg border text-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
                          <FileSpreadsheet className="h-5 w-5 text-blue-500" />
                        </div>
                        <div>
                          <span className="font-medium">{upload.fileName}</span>
                          <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                            <User className="h-3 w-3" /> {upload.uploadedByName}
                            <span>·</span>
                            <span>{upload.itemsUpdated} updated{upload.itemsCreated > 0 ? `, ${upload.itemsCreated} new` : ""}</span>
                            <span>·</span>
                            <span>{upload.totalRows} rows</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <div className="text-xs font-medium">{new Date(upload.createdAt).toLocaleDateString()}</div>
                        <div className="text-[10px] text-muted-foreground">{new Date(upload.createdAt).toLocaleTimeString()}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Count History */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2"><History className="h-5 w-5" /> Count History</CardTitle>
            </CardHeader>
            <CardContent>
              {countHistory.length === 0 ? (
                <p className="text-center py-6 text-muted-foreground">No count history yet</p>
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
                    {["each", "case", "bottle", "lb", "oz", "gallon", "bag", "box", "can", "jar", "pack", "roll", "sheet", "quarts", "kegs"].map(u =>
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
