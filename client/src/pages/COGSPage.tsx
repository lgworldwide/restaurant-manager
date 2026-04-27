import { useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  TrendingUp, TrendingDown, AlertTriangle, DollarSign, Plus, BarChart3,
  FileSpreadsheet, ArrowUpRight, ArrowDownRight
} from "lucide-react";

export default function COGSPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "";
  const [tab, setTab] = useState("cogs");
  const [addCOGSOpen, setAddCOGSOpen] = useState(false);
  const [addSalesOpen, setAddSalesOpen] = useState(false);
  const [cogsForm, setCogsForm] = useState({ weekStart: "", totalCost: "", theoreticalUsage: "", actualUsage: "", notes: "" });
  const [salesForm, setSalesForm] = useState({ date: "", itemName: "", quantitySold: "", revenue: "", source: "manual" as "manual" | "toast" });

  const utils = trpc.useUtils();
  const { data: cogsEntries = [] } = trpc.inventory.listCOGSEntries.useQuery({ restaurantSlug: slug, limit: 20 });
  const { data: varianceReport } = trpc.inventory.getVarianceReport.useQuery({ restaurantSlug: slug });
  const { data: salesEntries = [] } = trpc.inventory.listSalesEntries.useQuery({ restaurantSlug: slug, limit: 50 });

  const recordCOGS = trpc.inventory.recordCOGSEntry.useMutation({
    onSuccess: () => { utils.inventory.listCOGSEntries.invalidate(); utils.inventory.getVarianceReport.invalidate(); setAddCOGSOpen(false); toast.success("COGS entry recorded"); },
  });
  const recordSales = trpc.inventory.recordSalesEntry.useMutation({
    onSuccess: () => { utils.inventory.listSalesEntries.invalidate(); setAddSalesOpen(false); toast.success("Sales entry recorded"); },
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <BarChart3 className="h-6 w-6" /> COGS & Variance Tracking
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Track cost of goods sold, compare theoretical vs actual usage, and flag anomalies</p>
      </div>

      {/* Variance Alerts */}
      {varianceReport && varianceReport.alerts && varianceReport.alerts.length > 0 && (
        <Card className="border-red-500/50 bg-red-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-red-500">
              <AlertTriangle className="h-5 w-5" /> Variance Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {varianceReport.alerts.map((alert: any, i: number) => (
              <div key={i} className="p-3 rounded-lg border border-red-500/30 text-sm">
                <p className="font-medium">{alert.itemName}</p>
                <p className="text-muted-foreground">{alert.message}</p>
                <div className="flex gap-4 mt-1 text-xs">
                  <span>Theoretical: {alert.theoretical}</span>
                  <span>Actual: {alert.actual}</span>
                  <Badge variant="destructive">{alert.variancePercent}% variance</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Summary Cards */}
      {varianceReport && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><DollarSign className="h-4 w-4" /> Latest COGS</div>
              <p className="text-xl font-bold mt-1">
                {varianceReport.entries.length > 0 ? `$${Number(varianceReport.entries[0].totalCost).toFixed(2)}` : "—"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><TrendingUp className="h-4 w-4" /> Avg Variance</div>
              <p className="text-xl font-bold mt-1">{varianceReport.averageVariance.toFixed(1)}%</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><BarChart3 className="h-4 w-4" /> Entries</div>
              <p className="text-xl font-bold mt-1">{varianceReport.entries.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><AlertTriangle className="h-4 w-4" /> Alerts</div>
              <p className="text-xl font-bold mt-1 text-red-500">{varianceReport.alerts?.length ?? 0}</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full grid grid-cols-3">
          <TabsTrigger value="cogs">COGS History</TabsTrigger>
          <TabsTrigger value="sales">Sales Data</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
        </TabsList>

        {/* COGS History */}
        <TabsContent value="cogs" className="space-y-4 mt-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Weekly COGS Entries</h2>
            <Button size="sm" onClick={() => { setCogsForm({ weekStart: "", totalCost: "", theoreticalUsage: "", actualUsage: "", notes: "" }); setAddCOGSOpen(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Record COGS
            </Button>
          </div>
          {cogsEntries.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">No COGS entries yet. Record weekly cost data to start tracking.</CardContent></Card>
          ) : (
            <div className="space-y-2">
              {cogsEntries.map((entry: any) => (
                <Card key={entry.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-semibold">Week of {entry.weekStart}</span>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Total Cost: <strong>${Number(entry.totalCost).toFixed(2)}</strong>
                          {entry.variancePercentage != null && (
                            <span className={`ml-3 ${Number(entry.variancePercentage) > 10 ? "text-red-500" : "text-green-500"}`}>
                              Variance: {Number(entry.variancePercentage).toFixed(1)}%
                            </span>
                          )}
                        </p>
                        {entry.notes && <p className="text-xs text-muted-foreground mt-1">{entry.notes}</p>}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Sales Data */}
        <TabsContent value="sales" className="space-y-4 mt-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Sales Data Entries</h2>
            <Button size="sm" onClick={() => { setSalesForm({ date: "", itemName: "", quantitySold: "", revenue: "", source: "manual" }); setAddSalesOpen(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Add Sales Data
            </Button>
          </div>
          {salesEntries.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">No sales data yet. Enter sales manually or upload Toast CSV data from the Sales Metrics page.</CardContent></Card>
          ) : (
            <div className="space-y-1">
              {salesEntries.map((entry: any) => (
                <div key={entry.id} className="flex items-center justify-between p-2 rounded border text-sm">
                  <div>
                    <span className="font-medium">{entry.itemName || `Item #${entry.inventoryItemId}`}</span>
                    <span className="text-muted-foreground ml-2">{entry.entryDate}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono">{entry.quantitySold} sold</span>
                    {entry.revenue && <span className="text-muted-foreground ml-2">${Number(entry.revenue).toFixed(2)}</span>}
                    <Badge variant="secondary" className="ml-2 text-[10px]">{entry.source}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Analysis */}
        <TabsContent value="analysis" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Variance Analysis</CardTitle>
              <CardDescription>Compare theoretical usage (based on sales) vs. actual usage (from inventory counts)</CardDescription>
            </CardHeader>
            <CardContent>
              {!varianceReport || !varianceReport.entries || varianceReport.entries.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">
                  Not enough data for variance analysis. Record COGS entries and sales data to see comparisons.
                </p>
              ) : (
                <div className="space-y-2">
                  {varianceReport.entries.filter((e: any) => e.theoreticalUsage && e.actualUsage).map((item: any, i: number) => (
                    <div key={i} className={`p-3 rounded-lg border ${
                      item.variancePercent > 15 ? "border-red-500/30 bg-red-500/5" :
                      item.variancePercent > 5 ? "border-yellow-500/30 bg-yellow-500/5" :
                      "border-border"
                    }`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-medium">{item.name}</span>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            Theoretical: {item.theoretical} | Actual: {item.actual}
                          </div>
                        </div>
                        <Badge variant={item.variancePercent > 15 ? "destructive" : item.variancePercent > 5 ? "default" : "secondary"}>
                          {item.variancePercent > 0 ? "+" : ""}{item.variancePercent.toFixed(1)}%
                        </Badge>
                      </div>
                      {item.variancePercent > 15 && (
                        <p className="text-xs text-red-500 mt-1">
                          ⚠ High variance — investigate potential waste, theft, or counting errors
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add COGS Dialog */}
      <Dialog open={addCOGSOpen} onOpenChange={setAddCOGSOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Record Weekly COGS</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Week Start Date *</Label><Input type="date" value={cogsForm.weekStart} onChange={e => setCogsForm(f => ({ ...f, weekStart: e.target.value }))} /></div>
            <div><Label>Total Cost ($) *</Label><Input type="number" value={cogsForm.totalCost} onChange={e => setCogsForm(f => ({ ...f, totalCost: e.target.value }))} /></div>
            <div><Label>Theoretical Usage (JSON)</Label><Textarea value={cogsForm.theoreticalUsage} onChange={e => setCogsForm(f => ({ ...f, theoreticalUsage: e.target.value }))} placeholder='{"tequila": 12, "limes": 50}' rows={2} /></div>
            <div><Label>Actual Usage (JSON)</Label><Textarea value={cogsForm.actualUsage} onChange={e => setCogsForm(f => ({ ...f, actualUsage: e.target.value }))} placeholder='{"tequila": 15, "limes": 48}' rows={2} /></div>
            <div><Label>Notes</Label><Textarea value={cogsForm.notes} onChange={e => setCogsForm(f => ({ ...f, notes: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddCOGSOpen(false)}>Cancel</Button>
            <Button onClick={() => recordCOGS.mutate({
              restaurantSlug: slug, weekStartDate: cogsForm.weekStart, totalCost: Number(cogsForm.totalCost),
              theoreticalUsage: cogsForm.theoreticalUsage || undefined, actualUsage: cogsForm.actualUsage || undefined,
              notes: cogsForm.notes || undefined,
            })} disabled={!cogsForm.weekStart || !cogsForm.totalCost || recordCOGS.isPending}>
              Record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Sales Dialog */}
      <Dialog open={addSalesOpen} onOpenChange={setAddSalesOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Sales Data</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Date *</Label><Input type="date" value={salesForm.date} onChange={e => setSalesForm(f => ({ ...f, date: e.target.value }))} /></div>
            <div><Label>Item Name *</Label><Input value={salesForm.itemName} onChange={e => setSalesForm(f => ({ ...f, itemName: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Quantity Sold *</Label><Input type="number" value={salesForm.quantitySold} onChange={e => setSalesForm(f => ({ ...f, quantitySold: e.target.value }))} /></div>
              <div><Label>Revenue ($)</Label><Input type="number" value={salesForm.revenue} onChange={e => setSalesForm(f => ({ ...f, revenue: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddSalesOpen(false)}>Cancel</Button>
            <Button onClick={() => recordSales.mutate({
              restaurantSlug: slug, date: salesForm.date, itemName: salesForm.itemName,
              quantitySold: Number(salesForm.quantitySold), source: "manual",
            })} disabled={!salesForm.date || !salesForm.itemName || !salesForm.quantitySold || recordSales.isPending}>
              Add Entry
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
