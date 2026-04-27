import { useState } from "react";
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
  Percent, Gift, Layers, Tag, DollarSign, Plus, Pencil, Trash2, Calendar, TrendingUp
} from "lucide-react";

export default function VendorProgramsPage() {
  const [tab, setTab] = useState("rebates");
  const utils = trpc.useUtils();

  // Vendor list for dropdowns
  const { data: vendorList = [] } = trpc.vendors.list.useQuery();

  function vendorName(id: number) {
    return vendorList.find(v => v.id === id)?.name ?? `Vendor #${id}`;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold">Vendor Programs</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage rebates, volume incentives, tiered pricing, and promotional deals</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full grid grid-cols-5 text-xs">
          <TabsTrigger value="rebates" className="text-xs"><Percent className="h-3 w-3 mr-1 hidden sm:inline" />Rebates</TabsTrigger>
          <TabsTrigger value="volume" className="text-xs"><Gift className="h-3 w-3 mr-1 hidden sm:inline" />Volume</TabsTrigger>
          <TabsTrigger value="tiered" className="text-xs"><Layers className="h-3 w-3 mr-1 hidden sm:inline" />Tiered</TabsTrigger>
          <TabsTrigger value="promos" className="text-xs"><Tag className="h-3 w-3 mr-1 hidden sm:inline" />Promos</TabsTrigger>
          <TabsTrigger value="minimums" className="text-xs"><DollarSign className="h-3 w-3 mr-1 hidden sm:inline" />Minimums</TabsTrigger>
        </TabsList>

        <TabsContent value="rebates" className="mt-4"><RebatesTab vendorList={vendorList} vendorName={vendorName} /></TabsContent>
        <TabsContent value="volume" className="mt-4"><VolumeTab vendorList={vendorList} vendorName={vendorName} /></TabsContent>
        <TabsContent value="tiered" className="mt-4"><TieredTab vendorList={vendorList} vendorName={vendorName} /></TabsContent>
        <TabsContent value="promos" className="mt-4"><PromosTab vendorList={vendorList} vendorName={vendorName} /></TabsContent>
        <TabsContent value="minimums" className="mt-4"><MinimumsTab vendorList={vendorList} vendorName={vendorName} /></TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Rebates Tab ─────────────────────────────────────────────────────────────
function RebatesTab({ vendorList, vendorName }: { vendorList: any[]; vendorName: (id: number) => string }) {
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ vendorId: "", rebatePercentage: "", qualifyingMinimumSpend: "", qualifyingCategories: "", trackingPeriod: "month" as "week" | "month" | "quarter", startDate: "", endDate: "" });
  const utils = trpc.useUtils();
  const { data: rebates = [] } = trpc.inventory.listRebatePrograms.useQuery({});
  const createMut = trpc.inventory.createRebateProgram.useMutation({
    onSuccess: () => { utils.inventory.listRebatePrograms.invalidate(); setAddOpen(false); toast.success("Rebate program added"); },
  });
  const deleteMut = trpc.inventory.deleteRebateProgram.useMutation({
    onSuccess: () => { utils.inventory.listRebatePrograms.invalidate(); toast.success("Rebate program deleted"); },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Percent className="h-5 w-5" /> Rebate Programs</h2>
        <Button size="sm" onClick={() => { setForm({ vendorId: "", rebatePercentage: "", qualifyingMinimumSpend: "", qualifyingCategories: "", trackingPeriod: "month", startDate: "", endDate: "" }); setAddOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Add Rebate
        </Button>
      </div>
      {rebates.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground">No rebate programs configured. Add one to start tracking vendor rebates.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {rebates.map(r => (
            <Card key={r.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{vendorName(r.vendorId)}</span>
                      <Badge variant={r.isActive ? "default" : "secondary"}>{r.isActive ? "Active" : "Inactive"}</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground mt-1 space-y-0.5">
                      <p><strong>{r.rebatePercentage}%</strong> rebate on min spend of <strong>${r.qualifyingMinimumSpend}</strong></p>
                      <p>Tracking: {r.trackingPeriod} | {r.startDate} → {r.endDate || "Ongoing"}</p>
                      {r.qualifyingCategories && <p>Categories: {r.qualifyingCategories}</p>}
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="text-destructive h-8 w-8" onClick={() => { if (confirm("Delete?")) deleteMut.mutate({ id: r.id }); }}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Rebate Program</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Vendor *</Label>
              <Select value={form.vendorId} onValueChange={v => setForm(f => ({ ...f, vendorId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                <SelectContent>{vendorList.map(v => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Rebate % *</Label><Input type="number" value={form.rebatePercentage} onChange={e => setForm(f => ({ ...f, rebatePercentage: e.target.value }))} /></div>
              <div><Label>Min Spend ($) *</Label><Input type="number" value={form.qualifyingMinimumSpend} onChange={e => setForm(f => ({ ...f, qualifyingMinimumSpend: e.target.value }))} /></div>
            </div>
            <div><Label>Tracking Period</Label>
              <Select value={form.trackingPeriod} onValueChange={(v: any) => setForm(f => ({ ...f, trackingPeriod: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="week">Weekly</SelectItem><SelectItem value="month">Monthly</SelectItem><SelectItem value="quarter">Quarterly</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Start Date *</Label><Input type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} /></div>
              <div><Label>End Date</Label><Input type="date" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} /></div>
            </div>
            <div><Label>Qualifying Categories</Label><Input value={form.qualifyingCategories} onChange={e => setForm(f => ({ ...f, qualifyingCategories: e.target.value }))} placeholder="e.g. Produce, Dairy (comma-separated)" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => createMut.mutate({ vendorId: Number(form.vendorId), rebatePercentage: Number(form.rebatePercentage), qualifyingMinimumSpend: Number(form.qualifyingMinimumSpend), qualifyingCategories: form.qualifyingCategories || undefined, trackingPeriod: form.trackingPeriod, startDate: form.startDate, endDate: form.endDate || undefined })} disabled={!form.vendorId || !form.rebatePercentage || !form.qualifyingMinimumSpend || !form.startDate || createMut.isPending}>
              Add Program
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Volume Incentives Tab ───────────────────────────────────────────────────
function VolumeTab({ vendorList, vendorName }: { vendorList: any[]; vendorName: (id: number) => string }) {
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ vendorId: "", productName: "", requiredQuantity: "", requiredUnit: "cases", freeProductReceived: "", dealExpirationDate: "" });
  const utils = trpc.useUtils();
  const { data: incentives = [] } = trpc.inventory.listVolumeIncentives.useQuery({});
  const createMut = trpc.inventory.createVolumeIncentive.useMutation({
    onSuccess: () => { utils.inventory.listVolumeIncentives.invalidate(); setAddOpen(false); toast.success("Volume incentive added"); },
  });
  const deleteMut = trpc.inventory.deleteVolumeIncentive.useMutation({
    onSuccess: () => { utils.inventory.listVolumeIncentives.invalidate(); toast.success("Deleted"); },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Gift className="h-5 w-5" /> Volume Incentives</h2>
        <Button size="sm" onClick={() => { setForm({ vendorId: "", productName: "", requiredQuantity: "", requiredUnit: "cases", freeProductReceived: "", dealExpirationDate: "" }); setAddOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Add Incentive
        </Button>
      </div>
      {incentives.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground">No volume incentives configured.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {incentives.map(vi => (
            <Card key={vi.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{vendorName(vi.vendorId)}</span>
                      <Badge variant={vi.isActive ? "default" : "secondary"}>{vi.isActive ? "Active" : "Inactive"}</Badge>
                    </div>
                    <p className="text-sm mt-1">Buy <strong>{vi.requiredQuantity} {vi.requiredUnit}</strong> of <strong>{vi.productName}</strong></p>
                    <p className="text-sm text-green-600">Get: <strong>{vi.freeProductReceived}</strong> FREE</p>
                    {vi.dealExpirationDate && <p className="text-xs text-muted-foreground">Expires: {vi.dealExpirationDate}</p>}
                  </div>
                  <Button variant="ghost" size="icon" className="text-destructive h-8 w-8" onClick={() => { if (confirm("Delete?")) deleteMut.mutate({ id: vi.id }); }}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Volume Incentive</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Vendor *</Label>
              <Select value={form.vendorId} onValueChange={v => setForm(f => ({ ...f, vendorId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                <SelectContent>{vendorList.map(v => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Product Name *</Label><Input value={form.productName} onChange={e => setForm(f => ({ ...f, productName: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Required Qty *</Label><Input type="number" value={form.requiredQuantity} onChange={e => setForm(f => ({ ...f, requiredQuantity: e.target.value }))} /></div>
              <div><Label>Unit</Label><Input value={form.requiredUnit} onChange={e => setForm(f => ({ ...f, requiredUnit: e.target.value }))} /></div>
            </div>
            <div><Label>Free Product Received *</Label><Input value={form.freeProductReceived} onChange={e => setForm(f => ({ ...f, freeProductReceived: e.target.value }))} placeholder="e.g. 1 case Modelo" /></div>
            <div><Label>Expiration Date</Label><Input type="date" value={form.dealExpirationDate} onChange={e => setForm(f => ({ ...f, dealExpirationDate: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => createMut.mutate({ vendorId: Number(form.vendorId), productName: form.productName, requiredQuantity: Number(form.requiredQuantity), requiredUnit: form.requiredUnit, freeProductReceived: form.freeProductReceived, dealExpirationDate: form.dealExpirationDate || undefined })} disabled={!form.vendorId || !form.productName || !form.requiredQuantity || !form.freeProductReceived || createMut.isPending}>
              Add Incentive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Tiered Pricing Tab ──────────────────────────────────────────────────────
function TieredTab({ vendorList, vendorName }: { vendorList: any[]; vendorName: (id: number) => string }) {
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ vendorId: "", productName: "", tiers: [{ minQty: "", maxQty: "", pricePerUnit: "" }] });
  const utils = trpc.useUtils();
  const { data: pricing = [] } = trpc.inventory.listTieredPricing.useQuery({});
  const createMut = trpc.inventory.createTieredPricing.useMutation({
    onSuccess: () => { utils.inventory.listTieredPricing.invalidate(); setAddOpen(false); toast.success("Tiered pricing added"); },
  });
  const deleteMut = trpc.inventory.deleteTieredPricing.useMutation({
    onSuccess: () => { utils.inventory.listTieredPricing.invalidate(); toast.success("Deleted"); },
  });

  function addTier() {
    setForm(f => ({ ...f, tiers: [...f.tiers, { minQty: "", maxQty: "", pricePerUnit: "" }] }));
  }
  function updateTier(idx: number, field: string, value: string) {
    setForm(f => ({ ...f, tiers: f.tiers.map((t, i) => i === idx ? { ...t, [field]: value } : t) }));
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Layers className="h-5 w-5" /> Tiered Pricing</h2>
        <Button size="sm" onClick={() => { setForm({ vendorId: "", productName: "", tiers: [{ minQty: "", maxQty: "", pricePerUnit: "" }] }); setAddOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Add Tiered
        </Button>
      </div>
      {pricing.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground">No tiered pricing configured.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {pricing.map(tp => {
            let tiers: any[] = [];
            try { tiers = JSON.parse(tp.tierThresholds); } catch {}
            return (
              <Card key={tp.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{vendorName(tp.vendorId)}</span>
                        <span className="text-sm">— {tp.productName}</span>
                      </div>
                      <div className="mt-2 space-y-1">
                        {tiers.map((t: any, i: number) => (
                          <div key={i} className="text-sm flex gap-4">
                            <span className="text-muted-foreground">{t.minQty}–{t.maxQty || "∞"} units:</span>
                            <span className="font-medium">${t.pricePerUnit}/unit</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="text-destructive h-8 w-8" onClick={() => { if (confirm("Delete?")) deleteMut.mutate({ id: tp.id }); }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Tiered Pricing</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Vendor *</Label>
              <Select value={form.vendorId} onValueChange={v => setForm(f => ({ ...f, vendorId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                <SelectContent>{vendorList.map(v => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Product Name *</Label><Input value={form.productName} onChange={e => setForm(f => ({ ...f, productName: e.target.value }))} /></div>
            <div>
              <Label>Price Tiers</Label>
              {form.tiers.map((t, i) => (
                <div key={i} className="grid grid-cols-3 gap-2 mt-1">
                  <Input type="number" placeholder="Min Qty" value={t.minQty} onChange={e => updateTier(i, "minQty", e.target.value)} />
                  <Input type="number" placeholder="Max Qty" value={t.maxQty} onChange={e => updateTier(i, "maxQty", e.target.value)} />
                  <Input type="number" placeholder="$/unit" value={t.pricePerUnit} onChange={e => updateTier(i, "pricePerUnit", e.target.value)} />
                </div>
              ))}
              <Button variant="outline" size="sm" className="mt-2" onClick={addTier}><Plus className="h-3 w-3 mr-1" /> Add Tier</Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => createMut.mutate({ vendorId: Number(form.vendorId), productName: form.productName, tierThresholds: JSON.stringify(form.tiers) })} disabled={!form.vendorId || !form.productName || createMut.isPending}>
              Add Pricing
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Promotional Deals Tab ───────────────────────────────────────────────────
function PromosTab({ vendorList, vendorName }: { vendorList: any[]; vendorName: (id: number) => string }) {
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ vendorId: "", productNames: "", dealDescription: "", discountAmount: "", discountPercentage: "", startDate: "", endDate: "" });
  const utils = trpc.useUtils();
  const { data: deals = [] } = trpc.inventory.listPromotionalDeals.useQuery({});
  const createMut = trpc.inventory.createPromotionalDeal.useMutation({
    onSuccess: () => { utils.inventory.listPromotionalDeals.invalidate(); setAddOpen(false); toast.success("Promotional deal added"); },
  });
  const deleteMut = trpc.inventory.deletePromotionalDeal.useMutation({
    onSuccess: () => { utils.inventory.listPromotionalDeals.invalidate(); toast.success("Deleted"); },
  });

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Tag className="h-5 w-5" /> Promotional Deals</h2>
        <Button size="sm" onClick={() => { setForm({ vendorId: "", productNames: "", dealDescription: "", discountAmount: "", discountPercentage: "", startDate: "", endDate: "" }); setAddOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Add Deal
        </Button>
      </div>
      {deals.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground">No promotional deals configured.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {deals.map(d => {
            let products: string[] = [];
            try { products = JSON.parse(d.productNames || "[]"); } catch {}
            const isActive = d.isActive && d.startDate <= today && d.endDate >= today;
            return (
              <Card key={d.id} className={isActive ? "border-green-500/50" : ""}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{vendorName(d.vendorId)}</span>
                        <Badge variant={isActive ? "default" : "secondary"}>{isActive ? "Active" : "Expired"}</Badge>
                      </div>
                      <p className="text-sm font-medium mt-1">{d.dealDescription}</p>
                      <div className="text-sm text-muted-foreground mt-0.5">
                        {d.discountAmount && <span>${d.discountAmount} off</span>}
                        {d.discountPercentage && <span>{d.discountPercentage}% off</span>}
                        <span className="ml-2">{d.startDate} → {d.endDate}</span>
                      </div>
                      {products.length > 0 && <p className="text-xs text-muted-foreground mt-1">Products: {products.join(", ")}</p>}
                    </div>
                    <Button variant="ghost" size="icon" className="text-destructive h-8 w-8" onClick={() => { if (confirm("Delete?")) deleteMut.mutate({ id: d.id }); }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Promotional Deal</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Vendor *</Label>
              <Select value={form.vendorId} onValueChange={v => setForm(f => ({ ...f, vendorId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                <SelectContent>{vendorList.map(v => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Deal Description *</Label><Textarea value={form.dealDescription} onChange={e => setForm(f => ({ ...f, dealDescription: e.target.value }))} placeholder="e.g. Buy 5 cases get 1 free" /></div>
            <div><Label>Products (comma-separated)</Label><Input value={form.productNames} onChange={e => setForm(f => ({ ...f, productNames: e.target.value }))} placeholder="e.g. Modelo, Corona" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Discount ($)</Label><Input type="number" value={form.discountAmount} onChange={e => setForm(f => ({ ...f, discountAmount: e.target.value }))} /></div>
              <div><Label>Discount (%)</Label><Input type="number" value={form.discountPercentage} onChange={e => setForm(f => ({ ...f, discountPercentage: e.target.value }))} /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Start Date *</Label><Input type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} /></div>
              <div><Label>End Date *</Label><Input type="date" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => createMut.mutate({ vendorId: Number(form.vendorId), productNames: JSON.stringify(form.productNames.split(",").map(s => s.trim()).filter(Boolean)), dealDescription: form.dealDescription, discountAmount: form.discountAmount ? Number(form.discountAmount) : undefined, discountPercentage: form.discountPercentage ? Number(form.discountPercentage) : undefined, startDate: form.startDate, endDate: form.endDate })} disabled={!form.vendorId || !form.dealDescription || !form.startDate || !form.endDate || createMut.isPending}>
              Add Deal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Minimums Tab ────────────────────────────────────────────────────────────
function MinimumsTab({ vendorList, vendorName }: { vendorList: any[]; vendorName: (id: number) => string }) {
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ vendorId: "", minimumType: "dollar" as "dollar" | "cases" | "both", minimumValue: "", appliesToDeliveryDays: "", appliesToCategories: "" });
  const utils = trpc.useUtils();
  const { data: minimums = [] } = trpc.inventory.listMinimumRequirements.useQuery({});
  const upsertMut = trpc.inventory.upsertMinimumRequirement.useMutation({
    onSuccess: () => { utils.inventory.listMinimumRequirements.invalidate(); setAddOpen(false); toast.success("Minimum requirement saved"); },
  });
  const deleteMut = trpc.inventory.deleteMinimumRequirement.useMutation({
    onSuccess: () => { utils.inventory.listMinimumRequirements.invalidate(); toast.success("Deleted"); },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold flex items-center gap-2"><DollarSign className="h-5 w-5" /> Order Minimums</h2>
        <Button size="sm" onClick={() => { setForm({ vendorId: "", minimumType: "dollar", minimumValue: "", appliesToDeliveryDays: "", appliesToCategories: "" }); setAddOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Add Minimum
        </Button>
      </div>
      {minimums.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground">No order minimums configured.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {minimums.map(m => (
            <Card key={m.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-semibold">{vendorName(m.vendorId)}</span>
                    <p className="text-sm mt-1">
                      Minimum: <strong>{m.minimumType === "dollar" ? `$${m.minimumValue}` : `${m.minimumValue} cases`}</strong>
                      {m.minimumType === "both" && " (dollar + cases)"}
                    </p>
                    {m.appliesToDeliveryDays && <p className="text-xs text-muted-foreground">Delivery days: {m.appliesToDeliveryDays}</p>}
                    {m.appliesToCategories && <p className="text-xs text-muted-foreground">Categories: {m.appliesToCategories}</p>}
                  </div>
                  <Button variant="ghost" size="icon" className="text-destructive h-8 w-8" onClick={() => { if (confirm("Delete?")) deleteMut.mutate({ id: m.id }); }}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Order Minimum</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Vendor *</Label>
              <Select value={form.vendorId} onValueChange={v => setForm(f => ({ ...f, vendorId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                <SelectContent>{vendorList.map(v => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Minimum Type</Label>
              <Select value={form.minimumType} onValueChange={(v: any) => setForm(f => ({ ...f, minimumType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="dollar">Dollar Amount</SelectItem><SelectItem value="cases">Case Count</SelectItem><SelectItem value="both">Both</SelectItem></SelectContent>
              </Select>
            </div>
            <div><Label>Minimum Value *</Label><Input type="number" value={form.minimumValue} onChange={e => setForm(f => ({ ...f, minimumValue: e.target.value }))} /></div>
            <div><Label>Delivery Days</Label><Input value={form.appliesToDeliveryDays} onChange={e => setForm(f => ({ ...f, appliesToDeliveryDays: e.target.value }))} placeholder="e.g. Mon, Wed, Fri" /></div>
            <div><Label>Categories</Label><Input value={form.appliesToCategories} onChange={e => setForm(f => ({ ...f, appliesToCategories: e.target.value }))} placeholder="e.g. Produce, Dairy" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => upsertMut.mutate({ vendorId: Number(form.vendorId), minimumType: form.minimumType, minimumValue: Number(form.minimumValue), appliesToDeliveryDays: form.appliesToDeliveryDays || undefined, appliesToCategories: form.appliesToCategories || undefined })} disabled={!form.vendorId || !form.minimumValue || upsertMut.isPending}>
              Save Minimum
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
