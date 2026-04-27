import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  PackageCheck, Plus, Trash2, AlertTriangle, CheckCircle2, Clock,
  Camera, MapPin, Eye, ChevronDown, ChevronUp,
} from "lucide-react";

const VENDOR_OPTIONS = [
  "Sysco", "PFG", "Greco & Sons", "Martin Brothers",
  "Amazon", "WebstaurantStore", "Beer Distributor", "Liquor Distributor", "Other",
];

const STORAGE_LOCATIONS = [
  "Walk-in Cooler", "Walk-in Freezer", "Dry Storage", "Bar", "Kitchen Line", "Prep Area", "Other",
];

const STATUS_CONFIG = {
  complete: { label: "Complete", color: "bg-green-100 text-green-800", icon: CheckCircle2 },
  partial: { label: "Partial", color: "bg-yellow-100 text-yellow-800", icon: Clock },
  issue: { label: "Issue", color: "bg-red-100 text-red-800", icon: AlertTriangle },
};

interface LineItem {
  itemName: string;
  orderedQuantity: string;
  receivedQuantity: string;
  isDamaged: boolean;
  storageLocation: string;
  notes: string;
}

export default function DeliveryReceivingPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "sangrias";
  const utils = trpc.useUtils();

  const { data: deliveries = [], isLoading } = trpc.deliveryReceiving.list.useQuery({ restaurantSlug: slug });
  const createMut = trpc.deliveryReceiving.create.useMutation({
    onSuccess: () => {
      utils.deliveryReceiving.list.invalidate();
      toast.success("Delivery recorded!");
      setDialogOpen(false);
      resetForm();
    },
    onError: (e) => toast.error(e.message),
  });
  const deleteMut = trpc.deliveryReceiving.delete.useMutation({
    onSuccess: () => { utils.deliveryReceiving.list.invalidate(); toast.success("Delivery record deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [form, setForm] = useState({
    vendorName: "",
    customVendor: "",
    deliveryDate: new Date().toISOString().slice(0, 16),
    status: "complete" as "complete" | "partial" | "issue",
    notes: "",
    items: [] as LineItem[],
  });

  const resetForm = () => {
    setForm({
      vendorName: "", customVendor: "",
      deliveryDate: new Date().toISOString().slice(0, 16),
      status: "complete", notes: "", items: [],
    });
  };

  const addItem = () => {
    setForm(f => ({
      ...f,
      items: [...f.items, { itemName: "", orderedQuantity: "", receivedQuantity: "", isDamaged: false, storageLocation: "", notes: "" }],
    }));
  };

  const updateItem = (idx: number, field: keyof LineItem, value: any) => {
    setForm(f => ({
      ...f,
      items: f.items.map((item, i) => i === idx ? { ...item, [field]: value } : item),
    }));
  };

  const removeItem = (idx: number) => {
    setForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));
  };

  const handleSave = () => {
    const vendor = form.vendorName === "Other" ? form.customVendor : form.vendorName;
    if (!vendor.trim()) { toast.error("Select a vendor"); return; }

    const items = form.items.filter(i => i.itemName.trim()).map(i => ({
      itemName: i.itemName,
      orderedQuantity: i.orderedQuantity ? parseFloat(i.orderedQuantity) : undefined,
      receivedQuantity: i.receivedQuantity ? parseFloat(i.receivedQuantity) : undefined,
      isDamaged: i.isDamaged,
      storageLocation: i.storageLocation || undefined,
      notes: i.notes || undefined,
    }));

    createMut.mutate({
      restaurantSlug: slug,
      vendorName: vendor,
      deliveryDate: new Date(form.deliveryDate).toISOString(),
      status: form.status,
      notes: form.notes || undefined,
      items: items.length > 0 ? items : undefined,
    });
  };

  // Load detail for expanded delivery
  const { data: expandedDetail } = trpc.deliveryReceiving.getById.useQuery(
    { id: expandedId! },
    { enabled: expandedId !== null }
  );

  const stats = useMemo(() => {
    const complete = deliveries.filter(d => d.status === "complete").length;
    const partial = deliveries.filter(d => d.status === "partial").length;
    const issues = deliveries.filter(d => d.status === "issue").length;
    return { total: deliveries.length, complete, partial, issues };
  }, [deliveries]);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <PackageCheck className="w-6 h-6 text-primary" /> Delivery Receiving
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Record incoming deliveries, flag issues, and track what arrived
          </p>
        </div>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-1" /> Record Delivery
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card><CardContent className="p-4 text-center">
          <div className="text-2xl font-bold">{stats.total}</div>
          <div className="text-xs text-muted-foreground">Total Deliveries</div>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <div className="text-2xl font-bold text-green-600">{stats.complete}</div>
          <div className="text-xs text-muted-foreground">Complete</div>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <div className="text-2xl font-bold text-yellow-600">{stats.partial}</div>
          <div className="text-xs text-muted-foreground">Partial</div>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <div className="text-2xl font-bold text-red-600">{stats.issues}</div>
          <div className="text-xs text-muted-foreground">Issues</div>
        </CardContent></Card>
      </div>

      {/* Delivery list */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading deliveries...</div>
      ) : deliveries.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <PackageCheck className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No deliveries recorded yet.</p>
            <p className="text-sm">Click "Record Delivery" when your next order arrives.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {deliveries.map(d => {
            const cfg = STATUS_CONFIG[d.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.complete;
            const Icon = cfg.icon;
            const isExpanded = expandedId === d.id;
            return (
              <Card key={d.id} className="overflow-hidden">
                <div
                  className="flex items-center gap-3 p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : d.id)}
                >
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">{d.vendorName}</div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(d.deliveryDate).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                      {d.receivedByName && ` — ${d.receivedByName}`}
                    </div>
                  </div>
                  <Badge className={cfg.color}>{cfg.label}</Badge>
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
                {isExpanded && expandedDetail && (
                  <div className="border-t px-4 pb-4 pt-3 space-y-3 bg-muted/10">
                    {expandedDetail.notes && (
                      <p className="text-sm text-muted-foreground italic">{expandedDetail.notes}</p>
                    )}
                    {expandedDetail.items && expandedDetail.items.length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2">Items ({expandedDetail.items.length})</h4>
                        <div className="space-y-2">
                          {expandedDetail.items.map((item: any) => (
                            <div key={item.id} className="flex items-center gap-3 text-sm bg-background rounded-md p-2">
                              <div className="flex-1 min-w-0">
                                <span className="font-medium">{item.itemName}</span>
                                {item.isDamaged && <Badge variant="destructive" className="ml-2 text-xs">Damaged</Badge>}
                                {item.storageLocation && (
                                  <span className="text-xs text-muted-foreground ml-2">
                                    <MapPin className="w-3 h-3 inline" /> {item.storageLocation}
                                  </span>
                                )}
                              </div>
                              <div className="text-right text-xs">
                                {item.orderedQuantity && item.receivedQuantity && (
                                  <span className={Number(item.receivedQuantity) < Number(item.orderedQuantity) ? "text-red-600 font-medium" : "text-green-600"}>
                                    {item.receivedQuantity}/{item.orderedQuantity}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {expandedDetail.photoUrls && (expandedDetail.photoUrls as string[]).length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-1">Photos</h4>
                        <div className="flex gap-2 flex-wrap">
                          {(expandedDetail.photoUrls as string[]).map((url, i) => (
                            <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                              className="w-16 h-16 rounded border bg-muted flex items-center justify-center text-xs text-muted-foreground hover:border-primary">
                              <Camera className="w-5 h-5" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="flex justify-end">
                      <Button variant="ghost" size="sm" className="text-destructive"
                        onClick={(e) => { e.stopPropagation(); if (confirm("Delete this delivery record?")) deleteMut.mutate({ id: d.id }); }}>
                        <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Create dialog */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Delivery</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Vendor *</Label>
                <Select value={form.vendorName} onValueChange={v => setForm(f => ({ ...f, vendorName: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                  <SelectContent>
                    {VENDOR_OPTIONS.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
                {form.vendorName === "Other" && (
                  <Input className="mt-2" placeholder="Enter vendor name" value={form.customVendor}
                    onChange={e => setForm(f => ({ ...f, customVendor: e.target.value }))} />
                )}
              </div>
              <div>
                <Label>Date & Time</Label>
                <Input type="datetime-local" value={form.deliveryDate}
                  onChange={e => setForm(f => ({ ...f, deliveryDate: e.target.value }))} />
              </div>
            </div>

            <div>
              <Label>Status</Label>
              <div className="flex gap-2 mt-1">
                {(["complete", "partial", "issue"] as const).map(s => {
                  const cfg = STATUS_CONFIG[s];
                  return (
                    <Badge key={s}
                      variant={form.status === s ? "default" : "outline"}
                      className={`cursor-pointer select-none ${form.status === s ? cfg.color : ""}`}
                      onClick={() => setForm(f => ({ ...f, status: s }))}
                    >
                      {cfg.label}
                    </Badge>
                  );
                })}
              </div>
            </div>

            <div>
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Any notes about this delivery..." rows={2} />
            </div>

            {/* Line items */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-base font-semibold">Items (Optional)</Label>
                <Button variant="outline" size="sm" onClick={addItem}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Item
                </Button>
              </div>
              {form.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Add items to track individual quantities, or leave empty for a quick confirmation.
                </p>
              ) : (
                <div className="space-y-3">
                  {form.items.map((item, idx) => (
                    <Card key={idx} className="p-3">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Input placeholder="Item name" value={item.itemName}
                            onChange={e => updateItem(idx, "itemName", e.target.value)} className="flex-1" />
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive flex-shrink-0"
                            onClick={() => removeItem(idx)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <Label className="text-xs">Ordered</Label>
                            <Input type="number" placeholder="Qty" value={item.orderedQuantity}
                              onChange={e => updateItem(idx, "orderedQuantity", e.target.value)} />
                          </div>
                          <div>
                            <Label className="text-xs">Received</Label>
                            <Input type="number" placeholder="Qty" value={item.receivedQuantity}
                              onChange={e => updateItem(idx, "receivedQuantity", e.target.value)} />
                          </div>
                          <div>
                            <Label className="text-xs">Storage</Label>
                            <Select value={item.storageLocation} onValueChange={v => updateItem(idx, "storageLocation", v)}>
                              <SelectTrigger className="h-9"><SelectValue placeholder="Location" /></SelectTrigger>
                              <SelectContent>
                                {STORAGE_LOCATIONS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex items-end pb-1">
                            <label className="flex items-center gap-2 cursor-pointer text-sm">
                              <Checkbox checked={item.isDamaged}
                                onCheckedChange={v => updateItem(idx, "isDamaged", v)} />
                              <AlertTriangle className="w-3.5 h-3.5 text-red-500" /> Damaged
                            </label>
                          </div>
                        </div>
                        <Input placeholder="Item notes (optional)" value={item.notes}
                          onChange={e => updateItem(idx, "notes", e.target.value)} className="text-sm" />
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDialogOpen(false); resetForm(); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={createMut.isPending}>
              {createMut.isPending ? "Saving..." : "Record Delivery"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
