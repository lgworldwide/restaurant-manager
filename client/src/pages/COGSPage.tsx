import { useState, useMemo, useCallback } from "react";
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
import { RESTAURANTS } from "@/lib/constants";
import {
  TrendingUp, TrendingDown, AlertTriangle, DollarSign, Plus, BarChart3,
  FileSpreadsheet, Upload, Brain, Loader2, CheckCircle2, XCircle,
  ArrowUpRight, ArrowDownRight, Lightbulb, ShieldAlert, Activity,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, AreaChart, Area,
} from "recharts";

interface ParsedCSVItem {
  itemName: string;
  quantity: number;
  revenue: number;
  date: string;
  category: string;
}

interface AIAnalysis {
  overallHealthScore: number;
  totalTheoreticalCost: number;
  totalActualCost: number;
  variancePercentage: number;
  topVarianceItems: { itemName: string; variancePercent: number; possibleCause: string; recommendation: string }[];
  costSavingOpportunities: { area: string; potentialSavings: string; action: string }[];
  wasteAlerts: { item: string; severity: string; detail: string }[];
  trendInsights: { insight: string; impact: string }[];
  summary: string;
}

export default function COGSPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "";
  const restaurant = RESTAURANTS.find(r => r.slug === slug);
  const [tab, setTab] = useState("overview");
  const [addCOGSOpen, setAddCOGSOpen] = useState(false);
  const [cogsForm, setCogsForm] = useState({ weekStart: "", totalCost: "", theoreticalUsage: "", actualUsage: "", variancePercentage: "", notes: "" });

  // CSV upload state
  const [csvData, setCsvData] = useState<ParsedCSVItem[] | null>(null);
  const [csvUploading, setCsvUploading] = useState(false);
  const [csvFileName, setCsvFileName] = useState("");

  // AI analysis state
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const utils = trpc.useUtils();
  const { data: cogsEntries = [] } = trpc.inventory.listCOGSEntries.useQuery({ restaurantSlug: slug, limit: 20 });
  const { data: varianceReport } = trpc.inventory.getVarianceReport.useQuery({ restaurantSlug: slug });
  const { data: salesEntries = [] } = trpc.inventory.listSalesEntries.useQuery({ restaurantSlug: slug, limit: 100 });
  const { data: inventoryItems = [] } = trpc.inventory.list.useQuery({ restaurantSlug: slug });

  const recordCOGS = trpc.inventory.recordCOGSEntry.useMutation({
    onSuccess: () => { utils.inventory.listCOGSEntries.invalidate(); utils.inventory.getVarianceReport.invalidate(); setAddCOGSOpen(false); toast.success("COGS entry recorded"); },
  });
  const recordSales = trpc.inventory.recordSalesEntry.useMutation({
    onSuccess: () => { utils.inventory.listSalesEntries.invalidate(); },
  });

  // CSV upload handler
  const handleCSVUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvUploading(true);
    setCsvFileName(file.name);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const resp = await fetch("/api/cogs/upload-csv", { method: "POST", body: formData });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || "Upload failed");
      setCsvData(json.data.parsedItems);
      toast.success(`Parsed ${json.data.parsedItems.length} items from ${file.name}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to parse CSV");
    } finally {
      setCsvUploading(false);
      e.target.value = "";
    }
  }, []);

  // Import CSV data as sales entries
  const importCSVToSales = useCallback(async () => {
    if (!csvData) return;
    let imported = 0;
    for (const item of csvData) {
      if (item.itemName && item.quantity > 0) {
        await recordSales.mutateAsync({
          restaurantSlug: slug,
          date: item.date || new Date().toISOString().slice(0, 10),
          itemName: item.itemName,
          quantitySold: item.quantity,
          source: "toast",
        });
        imported++;
      }
    }
    toast.success(`Imported ${imported} sales entries from Toast CSV`);
    setCsvData(null);
  }, [csvData, slug, recordSales]);

  // AI Analysis
  const runAIAnalysis = useCallback(async () => {
    setAiLoading(true);
    try {
      const resp = await fetch("/api/cogs/ai-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salesData: csvData || salesEntries.slice(0, 50),
          inventoryData: inventoryItems.slice(0, 50).map(i => ({
            name: i.name, category: i.category,
            currentStock: Number(i.currentStock), parLevel: Number(i.parLevel),
            unitOfMeasure: i.unitOfMeasure,
          })),
          cogsEntries: cogsEntries.slice(0, 12).map(e => ({
            weekStart: e.weekStartDate, totalCost: Number(e.totalCost),
            variance: Number(e.variancePercentage || 0),
          })),
          restaurantName: restaurant?.name || slug,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || "Analysis failed");
      setAiAnalysis(json.analysis);
      setTab("ai-analysis");
      toast.success("AI analysis complete!");
    } catch (err: any) {
      toast.error(err.message || "AI analysis failed");
    } finally {
      setAiLoading(false);
    }
  }, [csvData, salesEntries, inventoryItems, cogsEntries, restaurant, slug]);

  // Chart data
  const costTrendData = useMemo(() => {
    return [...cogsEntries].reverse().map(e => ({
      week: e.weekStartDate?.slice(5) || "",
      cost: Number(e.totalCost),
      variance: Math.abs(Number(e.variancePercentage || 0)),
    }));
  }, [cogsEntries]);

  const categoryBreakdown = useMemo(() => {
    if (!csvData) return [];
    const cats: Record<string, number> = {};
    csvData.forEach(item => {
      const cat = item.category || "Uncategorized";
      cats[cat] = (cats[cat] || 0) + item.revenue;
    });
    return Object.entries(cats).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value).slice(0, 10);
  }, [csvData]);

  const healthColor = (score: number) => score >= 70 ? "text-green-600" : score >= 40 ? "text-yellow-600" : "text-red-600";

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-primary" /> COGS & Variance Tracking
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Upload Toast sales CSV, run AI analysis, track cost trends
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setCogsForm({ weekStart: "", totalCost: "", theoreticalUsage: "", actualUsage: "", variancePercentage: "", notes: "" }); setAddCOGSOpen(true); }}>
            <Plus className="w-4 h-4 mr-1" /> Record COGS
          </Button>
          <Button onClick={runAIAnalysis} disabled={aiLoading}>
            {aiLoading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Brain className="w-4 h-4 mr-1" />}
            AI Analysis
          </Button>
        </div>
      </div>

      {/* Variance Alerts */}
      {varianceReport && varianceReport.alerts && varianceReport.alerts.length > 0 && (
        <Card className="border-red-500/50 bg-red-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" /> Variance Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {varianceReport.alerts.map((alert: any, i: number) => (
              <div key={i} className="p-3 rounded-lg border border-red-500/30 text-sm">
                <p className="text-muted-foreground">{alert.message}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><DollarSign className="h-4 w-4" /> Latest COGS</div>
            <p className="text-2xl font-bold mt-1">
              {cogsEntries.length > 0 ? `$${Number(cogsEntries[0].totalCost).toLocaleString()}` : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><TrendingUp className="h-4 w-4" /> Avg Variance</div>
            <p className="text-2xl font-bold mt-1">{varianceReport?.averageVariance?.toFixed(1) ?? "—"}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><FileSpreadsheet className="h-4 w-4" /> Sales Records</div>
            <p className="text-2xl font-bold mt-1">{salesEntries.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><AlertTriangle className="h-4 w-4" /> Alerts</div>
            <p className="text-2xl font-bold mt-1 text-red-600">{varianceReport?.alerts?.length ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full grid grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="toast-csv">Toast CSV</TabsTrigger>
          <TabsTrigger value="ai-analysis">AI Analysis</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4 mt-4">
          {/* Cost Trend Chart */}
          {costTrendData.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Weekly COGS Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={costTrendData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="week" className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip formatter={(value: number) => [`$${value.toLocaleString()}`, "Cost"]} />
                      <Area type="monotone" dataKey="cost" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.1} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Variance Chart */}
          {costTrendData.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Variance % by Week</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={costTrendData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="week" className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip formatter={(value: number) => [`${value.toFixed(1)}%`, "Variance"]} />
                      <Bar dataKey="variance" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {costTrendData.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No COGS data yet. Record weekly costs or upload a Toast CSV to get started.</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Toast CSV Tab */}
        <TabsContent value="toast-csv" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Upload className="w-5 h-5" /> Upload Toast Sales CSV
              </CardTitle>
              <CardDescription>
                Export your product mix or sales report from Toast POS as CSV, then upload here.
                The system will parse item names, quantities, and revenue automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="border-2 border-dashed rounded-lg p-6 text-center">
                <label className="cursor-pointer">
                  <input type="file" accept=".csv" onChange={handleCSVUpload} className="hidden" />
                  {csvUploading ? (
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Parsing CSV...</span>
                    </div>
                  ) : (
                    <>
                      <FileSpreadsheet className="w-10 h-10 mx-auto mb-2 text-muted-foreground" />
                      <p className="font-medium">Click to upload Toast CSV</p>
                      <p className="text-xs text-muted-foreground mt-1">Supports standard Toast export formats</p>
                    </>
                  )}
                </label>
              </div>

              {csvData && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">Parsed: {csvFileName}</h3>
                      <p className="text-sm text-muted-foreground">{csvData.length} items found</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setCsvData(null)}>
                        <XCircle className="w-4 h-4 mr-1" /> Clear
                      </Button>
                      <Button size="sm" onClick={importCSVToSales}>
                        <CheckCircle2 className="w-4 h-4 mr-1" /> Import to Sales
                      </Button>
                      <Button size="sm" variant="secondary" onClick={runAIAnalysis} disabled={aiLoading}>
                        <Brain className="w-4 h-4 mr-1" /> Analyze
                      </Button>
                    </div>
                  </div>

                  {/* Category breakdown chart */}
                  {categoryBreakdown.length > 0 && (
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Revenue by Category</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="h-48">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={categoryBreakdown} layout="vertical">
                              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                              <XAxis type="number" className="text-xs" />
                              <YAxis dataKey="name" type="category" width={120} className="text-xs" />
                              <Tooltip formatter={(value: number) => [`$${value.toLocaleString()}`, "Revenue"]} />
                              <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Preview table */}
                  <div className="border rounded-lg overflow-auto max-h-64">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 sticky top-0">
                        <tr>
                          <th className="text-left p-2">Item</th>
                          <th className="text-right p-2">Qty</th>
                          <th className="text-right p-2">Revenue</th>
                          <th className="text-left p-2">Category</th>
                        </tr>
                      </thead>
                      <tbody>
                        {csvData.slice(0, 50).map((item, i) => (
                          <tr key={i} className="border-t">
                            <td className="p-2">{item.itemName}</td>
                            <td className="p-2 text-right font-mono">{item.quantity}</td>
                            <td className="p-2 text-right font-mono">${item.revenue.toFixed(2)}</td>
                            <td className="p-2 text-muted-foreground">{item.category || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {csvData.length > 50 && (
                      <p className="text-xs text-muted-foreground text-center py-2">
                        Showing 50 of {csvData.length} items
                      </p>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Workflow explanation */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">How It Works</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-3 gap-4 text-sm">
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-primary font-bold">1</span>
                  </div>
                  <div>
                    <p className="font-medium">Upload Toast CSV</p>
                    <p className="text-muted-foreground text-xs">Export product mix or sales report from Toast POS</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-primary font-bold">2</span>
                  </div>
                  <div>
                    <p className="font-medium">AI Calculates Variance</p>
                    <p className="text-muted-foreground text-xs">Compares sales data against inventory to find discrepancies</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-primary font-bold">3</span>
                  </div>
                  <div>
                    <p className="font-medium">Take Action</p>
                    <p className="text-muted-foreground text-xs">AI highlights waste, theft, and cost-saving opportunities</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* AI Analysis Tab */}
        <TabsContent value="ai-analysis" className="space-y-4 mt-4">
          {aiLoading && (
            <Card>
              <CardContent className="py-12 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-primary" />
                <p className="font-medium">Running AI analysis...</p>
                <p className="text-sm text-muted-foreground">Comparing sales data against inventory and cost records</p>
              </CardContent>
            </Card>
          )}

          {!aiLoading && !aiAnalysis && (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <Brain className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No analysis yet. Upload a Toast CSV or click "AI Analysis" to get started.</p>
              </CardContent>
            </Card>
          )}

          {aiAnalysis && (
            <>
              {/* Health Score */}
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className={`text-5xl font-bold ${healthColor(aiAnalysis.overallHealthScore)}`}>
                      {aiAnalysis.overallHealthScore}
                    </div>
                    <div>
                      <p className="font-semibold text-lg">Cost Control Health Score</p>
                      <p className="text-sm text-muted-foreground">{aiAnalysis.summary}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t">
                    <div>
                      <p className="text-xs text-muted-foreground">Theoretical Cost</p>
                      <p className="text-lg font-bold">${aiAnalysis.totalTheoreticalCost.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Actual Cost</p>
                      <p className="text-lg font-bold">${aiAnalysis.totalActualCost.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Variance</p>
                      <p className={`text-lg font-bold ${aiAnalysis.variancePercentage > 10 ? "text-red-600" : aiAnalysis.variancePercentage > 5 ? "text-yellow-600" : "text-green-600"}`}>
                        {aiAnalysis.variancePercentage.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Waste Alerts */}
              {aiAnalysis.wasteAlerts.length > 0 && (
                <Card className="border-red-500/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2 text-red-600">
                      <ShieldAlert className="w-5 h-5" /> Waste & Theft Alerts
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {aiAnalysis.wasteAlerts.map((alert, i) => (
                      <div key={i} className={`p-3 rounded-lg border text-sm ${
                        alert.severity === "high" ? "border-red-500/30 bg-red-500/5" :
                        alert.severity === "medium" ? "border-yellow-500/30 bg-yellow-500/5" :
                        "border-border"
                      }`}>
                        <div className="flex items-center gap-2">
                          <Badge variant={alert.severity === "high" ? "destructive" : "secondary"} className="text-xs">
                            {alert.severity}
                          </Badge>
                          <span className="font-medium">{alert.item}</span>
                        </div>
                        <p className="text-muted-foreground mt-1">{alert.detail}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Top Variance Items */}
              {aiAnalysis.topVarianceItems.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Activity className="w-5 h-5" /> Top Variance Items
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {aiAnalysis.topVarianceItems.map((item, i) => (
                      <div key={i} className="p-3 rounded-lg border text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{item.itemName}</span>
                          <Badge variant={Math.abs(item.variancePercent) > 15 ? "destructive" : "secondary"}>
                            {item.variancePercent > 0 ? "+" : ""}{item.variancePercent.toFixed(1)}%
                          </Badge>
                        </div>
                        <p className="text-muted-foreground mt-1"><strong>Cause:</strong> {item.possibleCause}</p>
                        <p className="text-primary mt-0.5"><strong>Action:</strong> {item.recommendation}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Cost Saving Opportunities */}
              {aiAnalysis.costSavingOpportunities.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Lightbulb className="w-5 h-5 text-yellow-500" /> Cost Saving Opportunities
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {aiAnalysis.costSavingOpportunities.map((opp, i) => (
                      <div key={i} className="p-3 rounded-lg border border-green-500/20 bg-green-500/5 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{opp.area}</span>
                          <Badge variant="secondary" className="bg-green-100 text-green-800">{opp.potentialSavings}</Badge>
                        </div>
                        <p className="text-muted-foreground mt-1">{opp.action}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Trend Insights */}
              {aiAnalysis.trendInsights.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Trend Insights</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {aiAnalysis.trendInsights.map((t, i) => (
                      <div key={i} className="flex items-start gap-2 text-sm">
                        {t.impact === "positive" ? <ArrowUpRight className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" /> :
                         t.impact === "negative" ? <ArrowDownRight className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" /> :
                         <TrendingUp className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />}
                        <span>{t.insight}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history" className="space-y-4 mt-4">
          <h2 className="text-lg font-semibold">Weekly COGS Entries</h2>
          {cogsEntries.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">No COGS entries yet.</CardContent></Card>
          ) : (
            <div className="space-y-2">
              {cogsEntries.map((entry: any) => (
                <Card key={entry.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-semibold">Week of {entry.weekStartDate}</span>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Total Cost: <strong>${Number(entry.totalCost).toLocaleString()}</strong>
                          {entry.variancePercentage != null && (
                            <span className={`ml-3 ${Number(entry.variancePercentage) > 10 ? "text-red-600" : "text-green-600"}`}>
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

          <h2 className="text-lg font-semibold mt-6">Sales Data Entries</h2>
          {salesEntries.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">No sales data yet.</CardContent></Card>
          ) : (
            <div className="border rounded-lg overflow-auto max-h-64">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="text-left p-2">Item</th>
                    <th className="text-left p-2">Date</th>
                    <th className="text-right p-2">Qty Sold</th>
                    <th className="text-left p-2">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {salesEntries.map((entry: any) => (
                    <tr key={entry.id} className="border-t">
                      <td className="p-2">{entry.itemName || `Item #${entry.inventoryItemId}`}</td>
                      <td className="p-2 text-muted-foreground">{entry.entryDate}</td>
                      <td className="p-2 text-right font-mono">{entry.quantitySold}</td>
                      <td className="p-2"><Badge variant="secondary" className="text-xs">{entry.source}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add COGS Dialog */}
      <Dialog open={addCOGSOpen} onOpenChange={setAddCOGSOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Record Weekly COGS</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Week Start Date *</Label><Input type="date" value={cogsForm.weekStart} onChange={e => setCogsForm(f => ({ ...f, weekStart: e.target.value }))} /></div>
            <div><Label>Total Cost ($) *</Label><Input type="number" value={cogsForm.totalCost} onChange={e => setCogsForm(f => ({ ...f, totalCost: e.target.value }))} /></div>
            <div><Label>Variance % (optional)</Label><Input type="number" value={cogsForm.variancePercentage} onChange={e => setCogsForm(f => ({ ...f, variancePercentage: e.target.value }))} placeholder="e.g. 5.2" /></div>
            <div><Label>Notes</Label><Textarea value={cogsForm.notes} onChange={e => setCogsForm(f => ({ ...f, notes: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddCOGSOpen(false)}>Cancel</Button>
            <Button onClick={() => recordCOGS.mutate({
              restaurantSlug: slug, weekStartDate: cogsForm.weekStart, totalCost: Number(cogsForm.totalCost),
              variancePercentage: cogsForm.variancePercentage ? Number(cogsForm.variancePercentage) : undefined,
              theoreticalUsage: cogsForm.theoreticalUsage || undefined, actualUsage: cogsForm.actualUsage || undefined,
              notes: cogsForm.notes || undefined,
            })} disabled={!cogsForm.weekStart || !cogsForm.totalCost || recordCOGS.isPending}>
              {recordCOGS.isPending ? "Saving..." : "Record"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
