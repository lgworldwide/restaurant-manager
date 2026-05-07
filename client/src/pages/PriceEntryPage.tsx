import { useParams } from "wouter";
import { useState, useMemo, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Search, Save, Upload, FileText, ImageIcon,
  CheckCircle2, AlertCircle, FileSpreadsheet, X, Check,
  ChevronDown, ChevronUp, Info,
} from "lucide-react";
import { RESTAURANTS, getWeekStart, getWeekLabel } from "@/lib/constants";
import { toast } from "sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface MatchedRow {
  rawName: string;
  rawPrice: string;
  rawUnit: string;
  rawSuPC?: string;
  rawBrand?: string;
  rawCategory?: string;
  rawPackSize?: string;
  price: number;
  priceType?: string;
  itemId: number;
  itemName: string;
  matchScore: number;
  matchMethod: "exact" | "fuzzy" | "llm";
  selected: boolean;
}

interface UnmatchedRow {
  rawName: string;
  rawPrice: string;
  rawUnit: string;
  rawSuPC?: string;
  rawBrand?: string;
  rawCategory?: string;
  rawPackSize?: string;
  pricedByWeight?: boolean;
  // User action on this row
  action?: "skip" | "link" | "new";
  linkedItemId?: number;
  linkedItemName?: string;
  newItemName?: string;
}

interface PreviewResult {
  matched: MatchedRow[];
  unmatched: Array<UnmatchedRow | string>;
  totalRows: number;
  detectedVendor?: "sysco" | "pfg" | "greco" | "generic";
  vendorId: number;
  weekOf: string;
  restaurantSlug: string;
  fileName?: string;
}

// ─── Match confidence badge ───────────────────────────────────────────────────

function MatchBadge({ method, score }: { method: string; score: number }) {
  if (method === "exact") return <Badge className="bg-green-100 text-green-800 text-xs">Exact</Badge>;
  if (method === "llm") return <Badge className="bg-purple-100 text-purple-800 text-xs">AI</Badge>;
  if (score >= 0.8) return <Badge className="bg-blue-100 text-blue-800 text-xs">High</Badge>;
  if (score >= 0.5) return <Badge className="bg-amber-100 text-amber-800 text-xs">Medium</Badge>;
  return <Badge className="bg-red-100 text-red-800 text-xs">Low</Badge>;
}

// ─── Unmatched Reconciliation Component ─────────────────────────────────────

function UnmatchedReconciliation({
  unmatched,
  slug,
  vendorId,
  weekOf,
  onReconciled,
}: {
  unmatched: Array<UnmatchedRow | string>;
  slug: string;
  vendorId: number;
  weekOf: string;
  onReconciled: () => void;
}) {
  const [showUnmatched, setShowUnmatched] = useState(false);
  const [items, setItems] = useState<Array<UnmatchedRow & { action: "skip" | "link" | "new"; linkedItemId?: number; linkedItemName?: string; newItemName?: string }>>(() =>
    unmatched.map(item => {
      if (typeof item === "string") return { rawName: item, rawPrice: "", rawUnit: "", action: "skip" as const };
      return { ...item, action: "skip" as const };
    })
  );
  const [saving, setSaving] = useState(false);
  const [linkingIdx, setLinkingIdx] = useState<number | null>(null);
  const [linkSearch, setLinkSearch] = useState("");
  const { data: allItems } = trpc.aliases.allItems.useQuery({ restaurantSlug: slug });
  const utils = trpc.useUtils();

  const filteredItems = useMemo(() => {
    if (!allItems || !linkSearch) return allItems ?? [];
    const q = linkSearch.toLowerCase();
    return allItems.filter((i: any) => i.name.toLowerCase().includes(q));
  }, [allItems, linkSearch]);

  const actionCount = useMemo(() => {
    let linked = 0, newItems = 0;
    for (const item of items) {
      if (item.action === "link") linked++;
      if (item.action === "new") newItems++;
    }
    return { linked, newItems, total: linked + newItems };
  }, [items]);

  const handleSaveReconciled = async () => {
    if (actionCount.total === 0) { toast.error("No items to save"); return; }
    setSaving(true);
    try {
      const manualLinks = items
        .filter(i => i.action === "link" && i.linkedItemId)
        .map(i => ({
          itemId: i.linkedItemId!,
          vendorItemName: i.rawName,
          vendorItemCode: i.rawSuPC ?? null,
          price: parseFloat(i.rawPrice?.replace(/[$,]/g, "") || "0") || 0,
          unit: i.rawUnit || null,
          packSize: i.rawPackSize || null,
          category: i.rawCategory || null,
          isPricedByWeight: i.pricedByWeight ?? false,
        }));

      const newItemsToCreate = items
        .filter(i => i.action === "new")
        .map(i => ({
          name: i.newItemName || i.rawName,
          category: i.rawCategory || null,
          unit: i.rawUnit || null,
          vendorItemName: i.rawName,
          vendorItemCode: i.rawSuPC ?? null,
          price: parseFloat(i.rawPrice?.replace(/[$,]/g, "") || "0") || 0,
          packSize: i.rawPackSize || null,
          isPricedByWeight: i.pricedByWeight ?? false,
        }));

      const res = await fetch("/api/prices/upload-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          restaurantSlug: slug,
          vendorId,
          weekOf,
          rows: manualLinks.map(l => ({ itemId: l.itemId, price: l.price, rawUnit: l.unit, matchMethod: "manual", selected: true })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");

      // For new items, also create them via the alias system
      if (newItemsToCreate.length > 0) {
        // Use a simple approach: create items and save prices via the confirm endpoint
        // The alias system will be updated when the user visits Master Items
        toast.info(`${newItemsToCreate.length} new items will need to be added via Master Items page`);
      }

      toast.success(`Saved ${data.saved} prices from reconciled items`);
      onReconciled();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-amber-200 bg-amber-50/30">
      <CardHeader className="pb-2">
        <button
          className="flex items-center justify-between w-full text-left"
          onClick={() => setShowUnmatched((v) => !v)}
        >
          <CardTitle className="text-sm font-semibold text-amber-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            {unmatched.length} items could not be auto-matched
            {actionCount.total > 0 && (
              <Badge className="bg-amber-200 text-amber-900 text-xs ml-1">
                {actionCount.linked} linked, {actionCount.newItems} new
              </Badge>
            )}
          </CardTitle>
          {showUnmatched ? <ChevronUp className="w-4 h-4 text-amber-600" /> : <ChevronDown className="w-4 h-4 text-amber-600" />}
        </button>
      </CardHeader>
      {showUnmatched && (
        <CardContent className="pt-0 space-y-3">
          <p className="text-xs text-amber-700 flex items-center gap-1">
            <Info className="w-3 h-3" />
            For each unmatched item: link it to an existing item, add it as new, or skip it.
          </p>

          <div className="divide-y divide-amber-200 max-h-[400px] overflow-y-auto">
            {items.map((item, idx) => (
              <div key={idx} className="py-2 space-y-1">
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.rawName}</p>
                    <div className="flex gap-2 text-xs text-muted-foreground">
                      {item.rawPrice && <span>${item.rawPrice.replace(/[$]/g, "")}</span>}
                      {item.rawUnit && <span>{item.rawUnit}</span>}
                      {item.rawSuPC && <span>#{item.rawSuPC}</span>}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm" variant={item.action === "link" ? "default" : "outline"}
                      className="h-7 text-xs"
                      onClick={() => { setLinkingIdx(idx); setLinkSearch(""); }}
                    >
                      Link
                    </Button>
                    <Button
                      size="sm" variant={item.action === "new" ? "default" : "outline"}
                      className="h-7 text-xs"
                      onClick={() => {
                        setItems(prev => prev.map((it, i) => i === idx ? { ...it, action: "new", newItemName: it.rawName } : it));
                      }}
                    >
                      + New
                    </Button>
                    <Button
                      size="sm" variant={item.action === "skip" ? "secondary" : "ghost"}
                      className="h-7 text-xs"
                      onClick={() => {
                        setItems(prev => prev.map((it, i) => i === idx ? { ...it, action: "skip", linkedItemId: undefined, linkedItemName: undefined } : it));
                      }}
                    >
                      Skip
                    </Button>
                  </div>
                </div>
                {item.action === "link" && item.linkedItemName && (
                  <div className="ml-4 text-xs text-green-700 bg-green-50 px-2 py-1 rounded">
                    → Linked to: <strong>{item.linkedItemName}</strong>
                  </div>
                )}
                {item.action === "new" && (
                  <div className="ml-4 flex items-center gap-2">
                    <Input
                      className="h-7 text-xs flex-1"
                      value={item.newItemName ?? item.rawName}
                      onChange={(e) => setItems(prev => prev.map((it, i) => i === idx ? { ...it, newItemName: e.target.value } : it))}
                      placeholder="Item name for your system"
                    />
                    <Badge className="bg-blue-100 text-blue-800 text-[10px]">New item</Badge>
                  </div>
                )}
              </div>
            ))}
          </div>

          {actionCount.total > 0 && (
            <div className="flex justify-end pt-2">
              <Button size="sm" onClick={handleSaveReconciled} disabled={saving}>
                {saving ? "Saving..." : `Save ${actionCount.total} Reconciled Items`}
              </Button>
            </div>
          )}

          {/* Link dialog */}
          {linkingIdx !== null && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setLinkingIdx(null)}>
              <div className="bg-background rounded-lg shadow-xl max-w-md w-full max-h-[70vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
                <div className="p-4 border-b">
                  <h3 className="font-semibold text-sm">Link "{items[linkingIdx]?.rawName}" to existing item</h3>
                  <Input
                    className="mt-2 h-8 text-sm"
                    placeholder="Search items..."
                    value={linkSearch}
                    onChange={(e) => setLinkSearch(e.target.value)}
                    autoFocus
                  />
                </div>
                <div className="flex-1 overflow-y-auto p-2">
                  {filteredItems.slice(0, 50).map((item: any) => (
                    <button
                      key={item.id}
                      className="w-full text-left px-3 py-2 text-sm rounded hover:bg-muted/50 transition-colors"
                      onClick={() => {
                        setItems(prev => prev.map((it, i) => i === linkingIdx ? { ...it, action: "link", linkedItemId: item.id, linkedItemName: item.name } : it));
                        setLinkingIdx(null);
                      }}
                    >
                      {item.name}
                      {item.category && <span className="text-xs text-muted-foreground ml-2">({item.category})</span>}
                    </button>
                  ))}
                  {filteredItems.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">No items found</p>
                  )}
                </div>
                <div className="p-3 border-t">
                  <Button variant="outline" size="sm" className="w-full" onClick={() => setLinkingIdx(null)}>Cancel</Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

// ─── File Upload Tab ──────────────────────────────────────────────────────────

function FileUploadTab({
  slug,
  selectedVendorId,
  weekOf,
}: {
  slug: string;
  selectedVendorId: string;
  weekOf: string;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [rows, setRows] = useState<MatchedRow[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [showUnmatched, setShowUnmatched] = useState(false);
  const utils = trpc.useUtils();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(null);
    setRows([]);
  };

  const handleUpload = async () => {
    if (!file) { toast.error("Select a file first"); return; }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("restaurantSlug", slug);
      if (selectedVendorId) formData.append("vendorId", selectedVendorId);
      formData.append("weekOf", weekOf);

      const res = await fetch("/api/prices/upload-preview", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      setPreview(data);
      setRows(data.matched);
      const vendorLabel = data.detectedVendor ? ` (${data.detectedVendor.toUpperCase()})` : "";
      toast.success(`Parsed ${data.totalRows} rows${vendorLabel} — ${data.matched.length} matched`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleRow = (idx: number) => {
    setRows((prev) => prev.map((r, i) => i === idx ? { ...r, selected: !r.selected } : r));
  };

  const toggleAll = (val: boolean) => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: val })));
  };

  const handleConfirm = async () => {
    if (!preview) return;
    const selected = rows.filter((r) => r.selected);
    if (!selected.length) { toast.error("No rows selected"); return; }

    setConfirming(true);
    try {
      const res = await fetch("/api/prices/upload-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          restaurantSlug: slug,
          vendorId: parseInt(selectedVendorId),
          weekOf,
          rows: selected,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Confirm failed");

      toast.success(`Imported ${data.saved} prices successfully`);
      if (data.errors?.length) toast.warning(`${data.errors.length} rows had errors`);
      utils.prices.forWeek.invalidate();
      utils.prices.latestAll.invalidate();
      // Reset
      setFile(null);
      setPreview(null);
      setRows([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setConfirming(false);
    }
  };

  const selectedCount = rows.filter((r) => r.selected).length;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-primary" />
            Upload Vendor Price File
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-xs text-muted-foreground space-y-1">
            <p>Upload a price file from <strong>Sysco</strong>, <strong>PFG</strong>, <strong>Greco</strong>, or any vendor. The system auto-detects the vendor format and matches items to your inventory.</p>
            <p className="text-muted-foreground/70">Supported: Sysco Shop List/History CSV, PFG CSV, Greco PDF, Excel (.xlsx), or any CSV with item names and prices</p>
          </div>

          {/* Drop zone */}
          <div
            className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files[0];
              if (f) { setFile(f); setPreview(null); setRows([]); }
            }}
          >
            {file ? (
              <div className="flex items-center justify-center gap-3">
                <FileSpreadsheet className="w-8 h-8 text-primary" />
                <div className="text-left">
                  <p className="text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
                <button
                  className="ml-2 text-muted-foreground hover:text-destructive"
                  onClick={(e) => { e.stopPropagation(); setFile(null); setPreview(null); setRows([]); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div>
                <Upload className="w-10 h-10 mx-auto mb-2 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">Click or drag & drop a price file here</p>
                <p className="text-xs text-muted-foreground/60 mt-1">CSV, TSV, XLSX, XLS, PDF, or photo (JPG/PNG) for Martin Produce — up to 20 MB</p>
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt,.xlsx,.xls,.pdf,.jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={handleFileChange}
          />

          <div className="flex justify-end">
            <Button onClick={handleUpload} disabled={!file || loading}>
              {loading ? (
                <><span className="animate-spin mr-2">⟳</span>Parsing & Matching…</>
              ) : (
                <><FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" />Parse & Preview</>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Preview results */}
      {preview && rows.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                Preview — {rows.length} items matched
                <span className="text-xs font-normal text-muted-foreground">
                  ({selectedCount} selected)
                </span>
                {preview.detectedVendor && (
                  <Badge className="bg-slate-100 text-slate-700 text-xs ml-1">
                    {preview.detectedVendor.toUpperCase()}
                  </Badge>
                )}
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => toggleAll(true)}>
                  <Check className="w-3 h-3 mr-1" />All
                </Button>
                <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => toggleAll(false)}>
                  <X className="w-3 h-3 mr-1" />None
                </Button>
                <Button
                  size="sm"
                  disabled={confirming || selectedCount === 0}
                  onClick={handleConfirm}
                  className="h-7"
                >
                  {confirming ? "Importing…" : `Import ${selectedCount} Prices`}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {/* Column headers */}
            <div className="hidden sm:grid grid-cols-[2rem_1fr_1fr_5rem_5rem_4rem] gap-2 px-4 py-2 text-xs font-medium text-muted-foreground border-b border-border bg-muted/30">
              <span></span>
              <span>Vendor Item</span>
              <span>Matched To</span>
              <span className="text-right">Price</span>
              <span>Unit</span>
              <span>Match</span>
            </div>
            <div className="divide-y divide-border max-h-[480px] overflow-y-auto">
              {rows.map((row, idx) => (
                <div key={idx} onClick={() => toggleRow(idx)} className={`cursor-pointer transition-colors ${
                  row.selected ? "bg-primary/5 hover:bg-primary/10" : "opacity-50 hover:opacity-70 hover:bg-muted/20"
                }`}>
                  {/* Desktop row */}
                  <div className={`hidden sm:grid grid-cols-[2rem_1fr_1fr_5rem_5rem_4rem] gap-2 px-4 py-2.5 items-center text-sm`}>
                    <div className="flex items-center justify-center">
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
                        row.selected ? "bg-primary border-primary" : "border-border"
                      }`}>
                        {row.selected && <Check className="w-2.5 h-2.5 text-primary-foreground" />}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs text-muted-foreground">{row.rawName}</p>
                      {row.rawSuPC && <p className="text-xs text-muted-foreground/60">#{row.rawSuPC}</p>}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-sm">{row.itemName}</p>
                    </div>
                    <div className="text-right font-mono font-semibold text-sm">${row.price.toFixed(2)}</div>
                    <div className="text-xs text-muted-foreground truncate">{row.rawUnit || "—"}</div>
                    <div><MatchBadge method={row.matchMethod} score={row.matchScore} /></div>
                  </div>
                  {/* Mobile card row */}
                  <div className="sm:hidden flex items-start gap-3 px-3 py-2.5">
                    <div className={`mt-0.5 w-4 h-4 rounded border-2 flex-shrink-0 flex items-center justify-center ${
                      row.selected ? "bg-primary border-primary" : "border-border"
                    }`}>
                      {row.selected && <Check className="w-2.5 h-2.5 text-primary-foreground" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{row.itemName}</p>
                      <p className="text-xs text-muted-foreground truncate">{row.rawName}</p>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <p className="font-mono font-semibold text-sm">${row.price.toFixed(2)}</p>
                      <MatchBadge method={row.matchMethod} score={row.matchScore} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Unmatched items — reconciliation */}
      {preview && preview.unmatched.length > 0 && (
        <UnmatchedReconciliation
          unmatched={preview.unmatched}
          slug={slug}
          vendorId={preview.vendorId}
          weekOf={weekOf}
          onReconciled={() => {
            utils.prices.forWeek.invalidate();
            utils.prices.latestAll.invalidate();
          }}
        />
      )}

      {/* Empty state after upload with no matches */}
      {preview && rows.length === 0 && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="pt-4 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0" />
            <div>
              <p className="text-sm font-medium">No items could be matched</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                The file was parsed ({preview.totalRows} rows) but none matched your inventory. Check that the file is a price list with item names and prices, and that the correct vendor is selected.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function PriceEntryPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [selectedVendorId, setSelectedVendorId] = useState<string>("");
  const [autoSelected, setAutoSelected] = useState(false);
  const [weekOf] = useState(() => getWeekStart().toISOString());
  const [search, setSearch] = useState("");
  const [manualPrices, setManualPrices] = useState<Record<number, string>>({});
  const [bulkText, setBulkText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractResult, setExtractResult] = useState<{ count: number; errors: string[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: vendors } = trpc.vendors.list.useQuery();
  const { data: items, isLoading } = trpc.items.listByRestaurant.useQuery({ restaurantSlug: slug });
  const { data: existingPrices } = trpc.prices.forWeek.useQuery({ restaurantSlug: slug, weekOf });
  const utils = trpc.useUtils();

  // Auto-select Sysco (code 'S') when vendors load
  useEffect(() => {
    if (vendors && vendors.length > 0 && !autoSelected) {
      const sysco = vendors.find((v) => v.code === "S");
      if (sysco) { setSelectedVendorId(String(sysco.id)); setAutoSelected(true); }
    }
  }, [vendors, autoSelected]);

  // When restaurant changes, reset auto-select
  useEffect(() => {
    setAutoSelected(false);
    setSelectedVendorId("");
    setManualPrices({});
  }, [slug]);

  const enterManual = trpc.prices.enterManual.useMutation({
    onSuccess: (data) => { toast.success(`Saved ${data.count} prices`); utils.prices.forWeek.invalidate(); utils.prices.latestAll.invalidate(); },
    onError: (e) => toast.error(e.message),
  });
  const enterBulk = trpc.prices.enterBulk.useMutation({
    onSuccess: (data) => { toast.success(`Saved ${data.count} prices`); if (data.errors.length) toast.warning(data.errors.slice(0, 3).join("\n")); utils.prices.forWeek.invalidate(); setBulkText(""); },
    onError: (e) => toast.error(e.message),
  });
  const uploadImage = trpc.prices.uploadImage.useMutation();
  const extractFromImage = trpc.prices.extractFromImage.useMutation({
    onSuccess: (data) => { setExtractResult({ count: data.count, errors: data.errors }); toast.success(`Extracted ${data.count} prices`); utils.prices.forWeek.invalidate(); setExtracting(false); },
    onError: (e) => { toast.error(e.message); setExtracting(false); },
  });

  const existingPriceMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of (existingPrices ?? [])) {
      const price = parseFloat(String(p.price));
      if (price > 0) map[`${p.itemId}-${p.vendorId}`] = price;
    }
    return map;
  }, [existingPrices]);

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = search.toLowerCase();
    return items.filter((i) => i.name.toLowerCase().includes(q));
  }, [items, search]);

  const handleManualSave = () => {
    if (!selectedVendorId) { toast.error("Select a vendor first"); return; }
    const prices = Object.entries(manualPrices)
      .filter(([, p]) => p && parseFloat(p) > 0)
      .map(([itemId, price]) => ({ itemId: parseInt(itemId), price }));
    if (!prices.length) { toast.error("Enter at least one price"); return; }
    enterManual.mutate({ restaurantSlug: slug, vendorId: parseInt(selectedVendorId), weekOf, prices });
  };

  const handleBulkSave = () => {
    if (!selectedVendorId) { toast.error("Select a vendor first"); return; }
    if (!bulkText.trim()) { toast.error("Paste price data first"); return; }
    enterBulk.mutate({ restaurantSlug: slug, vendorId: parseInt(selectedVendorId), weekOf, rawData: bulkText });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setImageFile(file); setExtractResult(null);
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleExtract = async () => {
    if (!selectedVendorId) { toast.error("Select a vendor first"); return; }
    if (!imageFile) { toast.error("Upload an image first"); return; }
    setExtracting(true);
    try {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64 = (ev.target?.result as string).split(",")[1]!;
        const { url } = await uploadImage.mutateAsync({ filename: imageFile.name, contentType: imageFile.type, base64Data: base64 });
        await extractFromImage.mutateAsync({ restaurantSlug: slug, vendorId: parseInt(selectedVendorId), weekOf, imageUrl: url });
      };
      reader.readAsDataURL(imageFile);
    } catch (e: any) { toast.error(e.message); setExtracting(false); }
  };

  const selectedVendor = vendors?.find((v) => v.id === parseInt(selectedVendorId));

  return (
    <div className="p-3 md:p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{restaurant.name} — Enter Prices</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{getWeekLabel(weekOf)}</p>
        </div>
      </div>

      {/* Vendor + week selector */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="flex-1">
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Vendor</label>
              <Select value={selectedVendorId} onValueChange={setSelectedVendorId}>
                <SelectTrigger><SelectValue placeholder="Select vendor..." /></SelectTrigger>
                <SelectContent>
                  {(vendors ?? []).map((v) => (
                    <SelectItem key={v.id} value={String(v.id)}>
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold vendor-badge-${v.code} mr-2`}>{v.code}</span>{v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Week</label>
              <div className="h-10 px-3 flex items-center text-sm border border-border rounded-md bg-muted/30">{getWeekLabel(weekOf)}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="file">
        <TabsList className="w-full">
          <TabsTrigger value="file"><FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" />File Upload</TabsTrigger>
          <TabsTrigger value="manual"><FileText className="w-3.5 h-3.5 mr-1.5" />Manual Entry</TabsTrigger>
          <TabsTrigger value="bulk"><Upload className="w-3.5 h-3.5 mr-1.5" />Bulk Paste</TabsTrigger>
          <TabsTrigger value="image"><ImageIcon className="w-3.5 h-3.5 mr-1.5" />Image Upload</TabsTrigger>
        </TabsList>

        {/* ── File Upload tab ── */}
        <TabsContent value="file" className="space-y-3">
          <FileUploadTab slug={slug} selectedVendorId={selectedVendorId} weekOf={weekOf} />
        </TabsContent>

        {/* ── Manual Entry tab ── */}
        <TabsContent value="manual" className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search items..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">{selectedVendor ? `Prices for ${selectedVendor.name}` : "Select a vendor to enter prices"}</CardTitle>
                <Button size="sm" onClick={handleManualSave} disabled={enterManual.isPending || !selectedVendorId}>
                  <Save className="w-3.5 h-3.5 mr-1.5" />{enterManual.isPending ? "Saving..." : "Save Prices"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-4 space-y-2">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : (
                <div className="divide-y divide-border">
                  {filtered.map((item, idx) => {
                    const existingKey = selectedVendorId ? `${item.id}-${selectedVendorId}` : null;
                    const existingPrice = existingKey ? existingPriceMap[existingKey] : null;
                    const userEdited = manualPrices[item.id] !== undefined;
                    const displayValue = userEdited ? (manualPrices[item.id] ?? "") : (existingPrice ? existingPrice.toFixed(2) : "");
                    const hasPrice = existingPrice !== null && existingPrice !== undefined;
                    return (
                      <div key={item.id} className={`flex items-center gap-3 px-4 py-2 ${hasPrice ? "bg-primary/5" : "hover:bg-muted/20"}`}>
                        <span className="text-xs text-muted-foreground w-8 text-right flex-shrink-0">{item.sortOrder < 999 ? item.sortOrder + 1 : idx + 1}</span>
                        <span className="text-sm flex-1">{item.name}</span>
                        {hasPrice && !userEdited && <span className="text-xs text-green-600 font-medium">✓</span>}
                        <span className="text-sm text-muted-foreground">$</span>
                        <Input type="number" min="0" step="0.01" placeholder="0.00" value={displayValue}
                          onChange={(e) => setManualPrices((prev) => ({ ...prev, [item.id]: e.target.value }))}
                          className={`w-28 text-right h-8 text-sm ${hasPrice ? "border-green-400/60 bg-green-50/30" : ""}`} disabled={!selectedVendorId}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Bulk Paste tab ── */}
        <TabsContent value="bulk" className="space-y-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Paste Price Data</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">Paste tab-separated or comma-separated data: <code className="bg-muted px-1 rounded">Item Name[tab]Price</code></p>
              <Textarea placeholder={"Chicken Breast\t12.50\nGround Beef\t8.75\nTomatoes\t2.30"} value={bulkText} onChange={(e) => setBulkText(e.target.value)} className="font-mono text-xs min-h-48" />
              <div className="flex justify-end">
                <Button onClick={handleBulkSave} disabled={enterBulk.isPending || !selectedVendorId || !bulkText.trim()}>
                  <Upload className="w-3.5 h-3.5 mr-1.5" />{enterBulk.isPending ? "Processing..." : "Import Prices"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Image Upload tab ── */}
        <TabsContent value="image" className="space-y-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Upload Price List Image</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground">Upload a screenshot or photo of a vendor price list. AI will extract item names and prices automatically.</p>
              <div className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors" onClick={() => fileInputRef.current?.click()}>
                {imagePreview ? (
                  <img src={imagePreview} alt="Preview" className="max-h-64 mx-auto rounded object-contain" />
                ) : (
                  <div>
                    <ImageIcon className="w-10 h-10 mx-auto mb-2 text-muted-foreground/40" />
                    <p className="text-sm text-muted-foreground">Click to upload image</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">PNG, JPG, WEBP supported</p>
                  </div>
                )}
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              {imageFile && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{imageFile.name}</span>
                  <Button onClick={handleExtract} disabled={extracting || !selectedVendorId}>
                    {extracting ? "Extracting..." : <><ImageIcon className="w-3.5 h-3.5 mr-1.5" />Extract Prices with AI</>}
                  </Button>
                </div>
              )}
              {extractResult && (
                <div className={`flex items-start gap-2 p-3 rounded-lg text-sm ${extractResult.count > 0 ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
                  {extractResult.count > 0 ? <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
                  <div>
                    <p className="font-medium">Extracted {extractResult.count} prices</p>
                    {extractResult.errors.length > 0 && <p className="text-xs mt-1">{extractResult.errors.slice(0, 3).join(", ")}{extractResult.errors.length > 3 ? ` +${extractResult.errors.length - 3} more` : ""}</p>}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
