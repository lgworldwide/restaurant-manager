import { useState, useMemo, useCallback } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import {
  DollarSign, Upload, TrendingUp, Trophy, Medal, Plus, FileSpreadsheet
} from "lucide-react";
import { toast } from "sonner";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend
} from "recharts";

export default function SalesMetricsPage() {
  const params = useParams<{ restaurant: string }>();
  const restaurantSlug = params.restaurant ?? "tipsy-taco";

  const { data: employees = [] } = trpc.employees.list.useQuery({ restaurantSlug });
  const { data: leaderboard = [], refetch: refetchLB } = trpc.employees.leaderboard.useQuery({ restaurantSlug });
  const addMetricMut = trpc.employees.addSalesMetric.useMutation();
  const bulkAddMut = trpc.employees.bulkAddSalesMetrics.useMutation();

  const [tab, setTab] = useState<"leaderboard" | "individual" | "upload">("leaderboard");
  const [selectedEmpId, setSelectedEmpId] = useState<number | null>(null);
  const { data: metrics = [], refetch: refetchMetrics } = trpc.employees.listSalesMetrics.useQuery(
    { employeeId: selectedEmpId! },
    { enabled: !!selectedEmpId }
  );

  // Manual entry
  const [showManual, setShowManual] = useState(false);
  const [manualForm, setManualForm] = useState({ employeeId: 0, shiftDate: "", totalSales: "", ticketCount: "", guestCount: "" });

  // CSV upload
  const [csvData, setCsvData] = useState<any[] | null>(null);
  const [csvFileName, setCsvFileName] = useState("");

  const handleCSV = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const lines = text.split("\n").filter(l => l.trim());
      if (lines.length < 2) { toast.error("CSV must have a header row and data"); return; }
      const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
      const rows = lines.slice(1).map(line => {
        const vals = line.split(",").map(v => v.trim());
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => { obj[h] = vals[i] || ""; });
        return obj;
      });
      setCsvData(rows);
      toast.success(`Parsed ${rows.length} rows from CSV`);
    };
    reader.readAsText(file);
  }, []);

  const importCSV = async () => {
    if (!csvData) return;
    // Try to match employee names from CSV to our employee list
    const empMap = new Map<string, number>();
    for (const emp of employees as any[]) {
      const full = `${emp.firstName} ${emp.lastName}`.toLowerCase();
      empMap.set(full, emp.id);
      empMap.set(emp.firstName.toLowerCase(), emp.id);
      empMap.set(emp.lastName.toLowerCase(), emp.id);
    }

    const metricsToInsert: any[] = [];
    let unmatched = 0;
    for (const row of csvData) {
      // Try common CSV column names
      const name = (row["employee"] || row["name"] || row["server"] || row["staff"] || "").toLowerCase();
      const empId = empMap.get(name);
      if (!empId) { unmatched++; continue; }
      const date = row["date"] || row["shift_date"] || row["shiftdate"] || "";
      const sales = parseFloat(row["total_sales"] || row["sales"] || row["totalsales"] || row["net_sales"] || "0");
      const tickets = parseInt(row["tickets"] || row["ticket_count"] || row["ticketcount"] || row["checks"] || "0");
      const guests = parseInt(row["guests"] || row["guest_count"] || row["guestcount"] || row["covers"] || "0");
      if (!date || isNaN(sales)) continue;
      metricsToInsert.push({ employeeId: empId, shiftDate: date, totalSales: sales, ticketCount: tickets || 0, guestCount: guests || 0, source: "toast_csv" });
    }

    if (metricsToInsert.length === 0) {
      toast.error("No matching employees found in CSV. Make sure employee names match.");
      return;
    }

    await bulkAddMut.mutateAsync({ metrics: metricsToInsert });
    toast.success(`Imported ${metricsToInsert.length} records${unmatched > 0 ? ` (${unmatched} rows skipped — name not matched)` : ""}`);
    setCsvData(null);
    setCsvFileName("");
    refetchLB();
    if (selectedEmpId) refetchMetrics();
  };

  const submitManual = async () => {
    if (!manualForm.employeeId || !manualForm.shiftDate || !manualForm.totalSales) {
      toast.error("Fill in employee, date, and total sales");
      return;
    }
    await addMetricMut.mutateAsync({
      employeeId: manualForm.employeeId,
      shiftDate: manualForm.shiftDate,
      totalSales: parseFloat(manualForm.totalSales),
      ticketCount: parseInt(manualForm.ticketCount) || 0,
      guestCount: parseInt(manualForm.guestCount) || 0,
      source: "manual",
    });
    toast.success("Sales metric added");
    setShowManual(false);
    setManualForm({ employeeId: 0, shiftDate: "", totalSales: "", ticketCount: "", guestCount: "" });
    refetchLB();
    if (selectedEmpId) refetchMetrics();
  };

  // Chart data for individual employee
  const chartData = useMemo(() => {
    return (metrics as any[]).slice().reverse().map((m: any) => ({
      date: new Date(m.shiftDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      sales: parseFloat(m.totalSales) || 0,
      tickets: m.ticketCount,
      avgTicket: m.ticketCount > 0 ? Math.round((parseFloat(m.totalSales) / m.ticketCount) * 100) / 100 : 0,
      perGuest: m.guestCount > 0 ? Math.round((parseFloat(m.totalSales) / m.guestCount) * 100) / 100 : 0,
    }));
  }, [metrics]);

  // Aggregate stats
  const stats = useMemo(() => {
    const m = metrics as any[];
    if (m.length === 0) return null;
    const totalSales = m.reduce((s, r) => s + (parseFloat(r.totalSales) || 0), 0);
    const totalTickets = m.reduce((s, r) => s + (r.ticketCount || 0), 0);
    const totalGuests = m.reduce((s, r) => s + (r.guestCount || 0), 0);
    return {
      avgSalesPerShift: Math.round(totalSales / m.length * 100) / 100,
      avgTicketPrice: totalTickets > 0 ? Math.round(totalSales / totalTickets * 100) / 100 : 0,
      avgPerGuest: totalGuests > 0 ? Math.round(totalSales / totalGuests * 100) / 100 : 0,
      totalShifts: m.length,
    };
  }, [metrics]);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-amber-600" /> Sales & Rankings
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Track performance and celebrate top sellers</p>
        </div>
        <Button onClick={() => setShowManual(true)} className="bg-amber-600 hover:bg-amber-700">
          <Plus className="h-4 w-4 mr-2" /> Add Entry
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-muted p-1 rounded-lg w-fit">
        {(["leaderboard", "individual", "upload"] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              tab === t ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "leaderboard" ? "Leaderboard" : t === "individual" ? "Individual" : "CSV Upload"}
          </button>
        ))}
      </div>

      {/* ─── Leaderboard Tab ─── */}
      {tab === "leaderboard" && (
        <div className="space-y-3">
          {(leaderboard as any[]).length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Trophy className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-lg font-medium">No rankings yet</p>
              <p className="text-sm">Complete performance evaluations to see the leaderboard</p>
            </div>
          ) : (
            (leaderboard as any[]).map((entry: any, idx: number) => {
              const emp = entry.employee;
              const score = entry.latestScore;
              const medal = idx === 0 ? "gold" : idx === 1 ? "silver" : idx === 2 ? "bronze" : null;
              return (
                <div
                  key={emp.id}
                  className={`bg-card border rounded-lg p-4 flex items-center gap-4 ${
                    medal === "gold" ? "ring-2 ring-yellow-400 bg-yellow-50/50 dark:bg-yellow-900/10" :
                    medal === "silver" ? "ring-1 ring-gray-300 bg-gray-50/50 dark:bg-gray-900/10" :
                    medal === "bronze" ? "ring-1 ring-amber-600 bg-amber-50/50 dark:bg-amber-900/10" : ""
                  }`}
                >
                  <div className="w-10 text-center shrink-0">
                    {medal === "gold" && <Trophy className="h-7 w-7 text-yellow-500 mx-auto" />}
                    {medal === "silver" && <Medal className="h-7 w-7 text-gray-400 mx-auto" />}
                    {medal === "bronze" && <Medal className="h-7 w-7 text-amber-600 mx-auto" />}
                    {!medal && <span className="text-lg font-bold text-muted-foreground">#{idx + 1}</span>}
                  </div>
                  <div className="h-10 w-10 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-700 font-bold shrink-0">
                    {emp.firstName?.[0]}{emp.lastName?.[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{emp.firstName} {emp.lastName}</p>
                    <p className="text-xs text-muted-foreground">{emp.role} · {entry.evaluationCount} evaluation{entry.evaluationCount !== 1 ? "s" : ""}</p>
                  </div>
                  <div className="text-right shrink-0">
                    {score !== null ? (
                      <div className={`text-2xl font-bold ${score >= 80 ? "text-green-600" : score >= 60 ? "text-yellow-600" : "text-red-600"}`}>
                        {score}
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-sm">No score</span>
                    )}
                    {entry.latestDate && (
                      <p className="text-xs text-muted-foreground">{new Date(entry.latestDate).toLocaleDateString()}</p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ─── Individual Tab ─── */}
      {tab === "individual" && (
        <div>
          <div className="bg-card border rounded-lg p-4 mb-4">
            <label className="text-sm font-medium mb-1 block">Select Employee</label>
            <Select value={selectedEmpId ? String(selectedEmpId) : "none"} onValueChange={v => setSelectedEmpId(v === "none" ? null : Number(v))}>
              <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select employee...</SelectItem>
                {(employees as any[]).map((e: any) => (
                  <SelectItem key={e.id} value={String(e.id)}>{e.firstName} {e.lastName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedEmpId && stats && (
            <>
              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                <div className="bg-card border rounded-lg p-3 text-center">
                  <p className="text-xs text-muted-foreground">Avg Sales/Shift</p>
                  <p className="text-xl font-bold text-green-600">${stats.avgSalesPerShift.toLocaleString()}</p>
                </div>
                <div className="bg-card border rounded-lg p-3 text-center">
                  <p className="text-xs text-muted-foreground">Avg Ticket</p>
                  <p className="text-xl font-bold">${stats.avgTicketPrice}</p>
                </div>
                <div className="bg-card border rounded-lg p-3 text-center">
                  <p className="text-xs text-muted-foreground">Per Guest Avg</p>
                  <p className="text-xl font-bold">${stats.avgPerGuest}</p>
                </div>
                <div className="bg-card border rounded-lg p-3 text-center">
                  <p className="text-xs text-muted-foreground">Total Shifts</p>
                  <p className="text-xl font-bold">{stats.totalShifts}</p>
                </div>
              </div>

              {/* Trend Chart */}
              {chartData.length > 1 && (
                <div className="bg-card border rounded-lg p-4 mb-4">
                  <h3 className="font-semibold mb-3">Sales Trend</h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="sales" stroke="#d97706" strokeWidth={2} dot={{ r: 4 }} name="Total Sales ($)" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {chartData.length > 1 && (
                <div className="bg-card border rounded-lg p-4 mb-4">
                  <h3 className="font-semibold mb-3">Tickets & Guests</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="tickets" fill="#d97706" name="Tickets" />
                      <Bar dataKey="avgTicket" fill="#059669" name="Avg Ticket ($)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Recent Entries */}
              <div className="bg-card border rounded-lg overflow-hidden">
                <div className="px-4 py-3 bg-muted/50 font-semibold text-sm">Recent Entries</div>
                <div className="divide-y">
                  {(metrics as any[]).slice(0, 20).map((m: any) => (
                    <div key={m.id} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <p className="font-medium text-sm">{new Date(m.shiftDate).toLocaleDateString()}</p>
                        <p className="text-xs text-muted-foreground">
                          {m.ticketCount} tickets · {m.guestCount} guests ·{" "}
                          <Badge variant="outline" className="text-xs">{m.source}</Badge>
                        </p>
                      </div>
                      <p className="font-bold text-green-600">${parseFloat(m.totalSales).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {selectedEmpId && !stats && (
            <div className="text-center py-12 text-muted-foreground">
              <DollarSign className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No sales data yet for this employee</p>
            </div>
          )}
        </div>
      )}

      {/* ─── CSV Upload Tab ─── */}
      {tab === "upload" && (
        <div>
          <div className="bg-card border rounded-lg p-6 mb-4">
            <div className="text-center">
              <FileSpreadsheet className="h-12 w-12 text-amber-600 mx-auto mb-3" />
              <h3 className="font-semibold text-lg mb-2">Upload Toast POS CSV</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Upload a CSV export from Toast with columns: employee/name, date, total_sales/sales, tickets/checks, guests/covers
              </p>
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-md cursor-pointer transition-colors">
                <Upload className="h-4 w-4" />
                {csvFileName || "Choose CSV File"}
                <input type="file" accept=".csv" className="hidden" onChange={handleCSV} />
              </label>
            </div>
          </div>

          {csvData && (
            <div className="bg-card border rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-muted/50 flex items-center justify-between">
                <span className="font-semibold text-sm">{csvData.length} rows parsed</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setCsvData(null); setCsvFileName(""); }}>Cancel</Button>
                  <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={importCSV} disabled={bulkAddMut.isPending}>
                    {bulkAddMut.isPending ? "Importing..." : "Import All"}
                  </Button>
                </div>
              </div>
              <div className="max-h-80 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30 sticky top-0">
                    <tr>
                      {csvData[0] && Object.keys(csvData[0]).map(k => (
                        <th key={k} className="px-3 py-2 text-left font-medium text-xs uppercase">{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {csvData.slice(0, 20).map((row, i) => (
                      <tr key={i}>
                        {Object.values(row).map((v: any, j) => (
                          <td key={j} className="px-3 py-2 text-xs">{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {csvData.length > 20 && <p className="text-center text-xs text-muted-foreground py-2">...and {csvData.length - 20} more rows</p>}
              </div>
            </div>
          )}

          <div className="mt-6 bg-muted/50 border rounded-lg p-4">
            <h4 className="font-semibold text-sm mb-2">Expected CSV Format</h4>
            <p className="text-xs text-muted-foreground mb-2">The importer will try to match these column names (case-insensitive):</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="font-mono bg-muted px-1 rounded">employee</span> or <span className="font-mono bg-muted px-1 rounded">name</span> or <span className="font-mono bg-muted px-1 rounded">server</span></div>
              <div>Employee full name or first name</div>
              <div><span className="font-mono bg-muted px-1 rounded">date</span> or <span className="font-mono bg-muted px-1 rounded">shift_date</span></div>
              <div>Shift date (YYYY-MM-DD)</div>
              <div><span className="font-mono bg-muted px-1 rounded">total_sales</span> or <span className="font-mono bg-muted px-1 rounded">sales</span></div>
              <div>Total sales amount</div>
              <div><span className="font-mono bg-muted px-1 rounded">tickets</span> or <span className="font-mono bg-muted px-1 rounded">checks</span></div>
              <div>Number of tickets/checks</div>
              <div><span className="font-mono bg-muted px-1 rounded">guests</span> or <span className="font-mono bg-muted px-1 rounded">covers</span></div>
              <div>Guest/cover count</div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Entry Dialog */}
      <Dialog open={showManual} onOpenChange={setShowManual}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Sales Entry</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={manualForm.employeeId ? String(manualForm.employeeId) : "none"} onValueChange={v => setManualForm(f => ({ ...f, employeeId: Number(v) }))}>
              <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select employee...</SelectItem>
                {(employees as any[]).map((e: any) => (
                  <SelectItem key={e.id} value={String(e.id)}>{e.firstName} {e.lastName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input type="date" value={manualForm.shiftDate} onChange={e => setManualForm(f => ({ ...f, shiftDate: e.target.value }))} />
            <Input type="number" placeholder="Total Sales ($)" value={manualForm.totalSales} onChange={e => setManualForm(f => ({ ...f, totalSales: e.target.value }))} />
            <div className="grid grid-cols-2 gap-3">
              <Input type="number" placeholder="Ticket Count" value={manualForm.ticketCount} onChange={e => setManualForm(f => ({ ...f, ticketCount: e.target.value }))} />
              <Input type="number" placeholder="Guest Count" value={manualForm.guestCount} onChange={e => setManualForm(f => ({ ...f, guestCount: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowManual(false)}>Cancel</Button>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={submitManual} disabled={addMetricMut.isPending}>
              {addMetricMut.isPending ? "Saving..." : "Add Entry"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
