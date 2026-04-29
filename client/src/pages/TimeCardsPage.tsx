/**
 * TimeCardsPage.tsx
 *
 * Time Cards section under Employees:
 *  - Tab 1: Weekly Summary (hours, pay, overtime by employee/role)
 *  - Tab 2: Shift Entries (list/add/delete individual shifts)
 *  - Tab 3: CSV Upload (Sangrias weekly schedule format)
 *  - Tab 4: Import History (audit log)
 */
import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Clock,
  Upload,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Users,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Calendar,
} from "lucide-react";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDate(d: Date | string): string {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatCurrency(n: number): string {
  return `$${n.toFixed(2)}`;
}

function formatHours(n: number): string {
  return `${n.toFixed(2)}h`;
}

// ─── Week Picker ──────────────────────────────────────────────────────────────

function WeekPicker({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const weekEnd = new Date(value);
  weekEnd.setDate(weekEnd.getDate() + 6);
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          const prev = new Date(value);
          prev.setDate(prev.getDate() - 7);
          onChange(prev);
        }}
      >
        ←
      </Button>
      <span className="text-sm font-medium min-w-[200px] text-center">
        {formatDate(value)} – {formatDate(weekEnd)}
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          const next = new Date(value);
          next.setDate(next.getDate() + 7);
          onChange(next);
        }}
      >
        →
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onChange(getWeekStart(new Date()))}
        className="text-xs text-muted-foreground"
      >
        This Week
      </Button>
    </div>
  );
}

// ─── Summary Tab ──────────────────────────────────────────────────────────────

function SummaryTab({ slug, weekStart }: { slug: string; weekStart: Date }) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const { data, isLoading } = trpc.timecard.summary.byWeek.useQuery({
    restaurantSlug: slug,
    weekStartDate: weekStart.toISOString(),
  });

  const toggleExpand = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Clock className="w-5 h-5 mr-2 animate-spin" />
        Loading summary…
      </div>
    );
  }

  if (!data || data.summaries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
        <Users className="w-10 h-10 opacity-30" />
        <p className="text-sm">No timecard entries for this week.</p>
        <p className="text-xs">Import a CSV or add shifts manually.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Totals bar */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total Hours</div>
            <div className="text-2xl font-bold">{formatHours(data.totals.totalHours)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total Pay</div>
            <div className="text-2xl font-bold text-green-600">{formatCurrency(data.totals.totalPay)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Overtime Hours</div>
            <div className={`text-2xl font-bold ${data.totals.overtimeHours > 0 ? "text-amber-600" : "text-muted-foreground"}`}>
              {formatHours(data.totals.overtimeHours)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Per-employee table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Employee Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"></TableHead>
                <TableHead>Employee</TableHead>
                <TableHead className="text-right">Reg. Hours</TableHead>
                <TableHead className="text-right">OT Hours</TableHead>
                <TableHead className="text-right">Total Pay</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.summaries.map((emp) => (
                <>
                  <TableRow
                    key={emp.employeeId}
                    className="cursor-pointer hover:bg-muted/40"
                    onClick={() => toggleExpand(emp.employeeId)}
                  >
                    <TableCell>
                      {expanded.has(emp.employeeId) ? (
                        <ChevronDown className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{emp.employeeName}</TableCell>
                    <TableCell className="text-right">{formatHours(emp.regularHours)}</TableCell>
                    <TableCell className="text-right">
                      {emp.overtimeHours > 0 ? (
                        <span className="text-amber-600 font-medium">{formatHours(emp.overtimeHours)}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(emp.totalPay)}</TableCell>
                  </TableRow>
                  {expanded.has(emp.employeeId) && emp.byRole.map((role) => (
                    <TableRow key={`${emp.employeeId}-${role.roleName}`} className="bg-muted/20">
                      <TableCell></TableCell>
                      <TableCell className="pl-8 text-sm text-muted-foreground">
                        <Badge variant="outline" className="text-xs">{role.roleName}</Badge>
                        <span className="ml-2">{role.shifts} shift{role.shifts !== 1 ? "s" : ""}</span>
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">{formatHours(role.hours)}</TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">{formatCurrency(role.pay)}</TableCell>
                    </TableRow>
                  ))}
                </>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Entries Tab ──────────────────────────────────────────────────────────────

function EntriesTab({ slug, weekStart }: { slug: string; weekStart: Date }) {
  const utils = trpc.useUtils();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    employeeId: "",
    employeeRoleId: "",
    shiftDate: "",
    startTime: "",
    endTime: "",
    payRate: "",
    notes: "",
  });

  const { data: entries = [], isLoading } = trpc.timecard.entries.list.useQuery({
    restaurantSlug: slug,
    weekStartDate: weekStart.toISOString(),
  });

  const { data: empList = [] } = trpc.timecard.employees.list.useQuery({ restaurantSlug: slug });
  const { data: roleList = [] } = trpc.timecard.roles.list.useQuery({ restaurantSlug: slug });

  const createEntry = trpc.timecard.entries.create.useMutation({
    onSuccess: () => {
      utils.timecard.entries.list.invalidate();
      utils.timecard.summary.byWeek.invalidate();
      setAddOpen(false);
      setForm({ employeeId: "", employeeRoleId: "", shiftDate: "", startTime: "", endTime: "", payRate: "", notes: "" });
      toast.success("Shift added");
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteEntry = trpc.timecard.entries.delete.useMutation({
    onSuccess: () => {
      utils.timecard.entries.list.invalidate();
      utils.timecard.summary.byWeek.invalidate();
      toast.success("Shift deleted");
    },
  });

  const selectedEmpRoles = useMemo(
    () => roleList.filter((r: any) => r.employeeId === parseInt(form.employeeId)),
    [roleList, form.employeeId]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId || !form.shiftDate || !form.startTime || !form.endTime) {
      toast.error("Please fill in all required fields");
      return;
    }
    createEntry.mutate({
      employeeId: parseInt(form.employeeId),
      employeeRoleId: form.employeeRoleId ? parseInt(form.employeeRoleId) : undefined,
      restaurantSlug: slug,
      shiftDate: form.shiftDate,
      startTime: form.startTime,
      endTime: form.endTime,
      payRate: form.payRate ? parseFloat(form.payRate) : 0,
      notes: form.notes || undefined,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="w-4 h-4 mr-1" /> Add Shift
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Shift</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Label>Employee *</Label>
                  <Select value={form.employeeId} onValueChange={(v) => setForm((f) => ({ ...f, employeeId: v, employeeRoleId: "" }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {empList.map((e: any) => (
                        <SelectItem key={e.id} value={String(e.id)}>
                          {e.firstName} {e.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {selectedEmpRoles.length > 0 && (
                  <div className="col-span-2">
                    <Label>Role</Label>
                    <Select value={form.employeeRoleId} onValueChange={(v) => setForm((f) => ({ ...f, employeeRoleId: v }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select role (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        {selectedEmpRoles.map((r: any) => (
                          <SelectItem key={r.id} value={String(r.id)}>
                            {r.roleName} — ${parseFloat(r.payRate).toFixed(2)}/hr
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="col-span-2">
                  <Label>Shift Date *</Label>
                  <Input type="date" value={form.shiftDate} onChange={(e) => setForm((f) => ({ ...f, shiftDate: e.target.value }))} />
                </div>
                <div>
                  <Label>Start Time *</Label>
                  <Input type="time" value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} />
                </div>
                <div>
                  <Label>End Time *</Label>
                  <Input type="time" value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} />
                </div>
                <div className="col-span-2">
                  <Label>Pay Rate ($/hr)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={form.payRate}
                    onChange={(e) => setForm((f) => ({ ...f, payRate: e.target.value }))}
                  />
                </div>
                <div className="col-span-2">
                  <Label>Notes</Label>
                  <Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createEntry.isPending}>
                  {createEntry.isPending ? "Saving…" : "Add Shift"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Clock className="w-5 h-5 mr-2 animate-spin" /> Loading…
        </div>
      ) : entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
          <Calendar className="w-10 h-10 opacity-30" />
          <p className="text-sm">No shifts this week.</p>
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Hours</TableHead>
                  <TableHead className="text-right">Pay</TableHead>
                  <TableHead className="text-right">Method</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((e: any) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">{e.employeeName}</TableCell>
                    <TableCell className="text-sm">{formatDate(e.shiftDate)}</TableCell>
                    <TableCell className="text-sm">{e.startTime} – {e.endTime}</TableCell>
                    <TableCell>
                      {e.roleName ? (
                        <Badge variant="outline" className="text-xs">{e.roleName}</Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-sm">{formatHours(parseFloat(e.hoursWorked))}</TableCell>
                    <TableCell className="text-right text-sm">{formatCurrency(parseFloat(e.totalPay))}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={e.entryMethod === "csv_import" ? "secondary" : "outline"} className="text-xs capitalize">
                        {e.entryMethod === "csv_import" ? "CSV" : e.entryMethod}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          if (confirm("Delete this shift?")) deleteEntry.mutate({ id: e.id });
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── CSV Upload Tab ───────────────────────────────────────────────────────────

function CsvUploadTab({ slug, userName }: { slug: string; userName: string }) {
  const utils = trpc.useUtils();
  const [file, setFile] = useState<File | null>(null);
  const [csvText, setCsvText] = useState("");
  const [defaultPayRate, setDefaultPayRate] = useState("0");
  const [result, setResult] = useState<any>(null);
  const [isDragging, setIsDragging] = useState(false);

  const importCsv = trpc.timecard.importCsv.useMutation({
    onSuccess: (data) => {
      setResult(data);
      if (data.success) {
        utils.timecard.summary.byWeek.invalidate();
        utils.timecard.entries.list.invalidate();
        utils.timecard.imports.list.invalidate();
        toast.success(`Imported ${data.totalShifts} shifts for ${data.totalEmployees} employees`);
      } else {
        toast.error(data.errors?.[0] ?? "Import failed");
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const handleFileChange = (f: File | null) => {
    if (!f) return;
    setFile(f);
    setResult(null);
    const reader = new FileReader();
    reader.onload = (e) => setCsvText(e.target?.result as string ?? "");
    reader.readAsText(f);
  };

  const handleImport = () => {
    if (!csvText.trim()) {
      toast.error("Please select a CSV file first");
      return;
    }
    importCsv.mutate({
      restaurantSlug: slug,
      csvText,
      fileName: file?.name ?? "pasted-data.csv",
      importedByName: userName,
      defaultPayRate: parseFloat(defaultPayRate) || 0,
    });
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Upload className="w-4 h-4" />
            Import Weekly Schedule CSV
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Drop zone */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
              isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
            }`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files[0];
              if (f) handleFileChange(f);
            }}
            onClick={() => document.getElementById("tc-file-input")?.click()}
          >
            <input
              id="tc-file-input"
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
            />
            <FileText className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
            {file ? (
              <div>
                <p className="font-medium text-sm">{file.name}</p>
                <p className="text-xs text-muted-foreground mt-1">{(file.size / 1024).toFixed(1)} KB — ready to import</p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium">Drop CSV file here or click to browse</p>
                <p className="text-xs text-muted-foreground mt-1">Sangrias weekly schedule format (EMPLOYEE, SUNDAY–SATURDAY)</p>
              </div>
            )}
          </div>

          {/* Default pay rate */}
          <div className="flex items-center gap-3">
            <Label className="whitespace-nowrap text-sm">Default Pay Rate ($/hr)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={defaultPayRate}
              onChange={(e) => setDefaultPayRate(e.target.value)}
              className="w-28"
            />
            <p className="text-xs text-muted-foreground">Used for employees without a configured role rate</p>
          </div>

          <Button
            onClick={handleImport}
            disabled={!csvText.trim() || importCsv.isPending}
            className="w-full"
          >
            {importCsv.isPending ? (
              <><Clock className="w-4 h-4 mr-2 animate-spin" /> Importing…</>
            ) : (
              <><Upload className="w-4 h-4 mr-2" /> Import Shifts</>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Result */}
      {result && (
        <Card className={result.success ? "border-green-200 bg-green-50/50" : "border-red-200 bg-red-50/50"}>
          <CardContent className="pt-4">
            {result.success ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-green-700 font-medium">
                  <CheckCircle2 className="w-5 h-5" />
                  Import Successful
                </div>
                <div className="grid grid-cols-3 gap-4 mt-3">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-700">{result.totalShifts}</div>
                    <div className="text-xs text-muted-foreground">Shifts</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-700">{result.totalEmployees}</div>
                    <div className="text-xs text-muted-foreground">Employees</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-700">{result.totalHours?.toFixed(1)}h</div>
                    <div className="text-xs text-muted-foreground">Total Hours</div>
                  </div>
                </div>
                {result.errors && result.errors.length > 0 && (
                  <div className="mt-3 space-y-1">
                    <p className="text-xs font-medium text-amber-700 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Notes / warnings:
                    </p>
                    {result.errors.map((err: string, i: number) => (
                      <p key={i} className="text-xs text-amber-600 pl-4">• {err}</p>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-red-700 font-medium">
                  <AlertTriangle className="w-5 h-5" />
                  Import Failed
                </div>
                {result.errors?.map((err: string, i: number) => (
                  <p key={i} className="text-xs text-red-600">• {err}</p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Format guide */}
      <Card className="bg-muted/30">
        <CardContent className="pt-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Expected CSV Format</p>
          <pre className="text-xs text-muted-foreground font-mono leading-relaxed whitespace-pre-wrap">
{`EMPLOYEE,SUNDAY,MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY,SATURDAY
,4/12/2026,4/13/2026,4/14/2026,4/15/2026,4/16/2026,4/17/2026,4/18/2026
John Smith,,9-3,,5-10,,9-3 / 5-10,
Jane Doe,10-4,,,9-3,9-3,,`}
          </pre>
          <p className="text-xs text-muted-foreground mt-2">
            Multiple shifts per day: separate with <code className="bg-muted px-1 rounded"> / </code> (e.g. <code className="bg-muted px-1 rounded">9-3 / 5-10</code>)
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Import History Tab ───────────────────────────────────────────────────────

function ImportsTab({ slug }: { slug: string }) {
  const { data: imports = [], isLoading } = trpc.timecard.imports.list.useQuery({ restaurantSlug: slug });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Clock className="w-5 h-5 mr-2 animate-spin" /> Loading…
      </div>
    );
  }

  if (imports.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
        <FileText className="w-10 h-10 opacity-30" />
        <p className="text-sm">No imports yet.</p>
      </div>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>File</TableHead>
              <TableHead>Week</TableHead>
              <TableHead className="text-right">Employees</TableHead>
              <TableHead className="text-right">Shifts</TableHead>
              <TableHead className="text-right">Hours</TableHead>
              <TableHead>Imported By</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {imports.map((imp: any) => (
              <TableRow key={imp.id}>
                <TableCell className="text-sm font-medium max-w-[200px] truncate">{imp.fileName}</TableCell>
                <TableCell className="text-sm">{formatDate(imp.weekStartDate)} – {formatDate(imp.weekEndDate)}</TableCell>
                <TableCell className="text-right text-sm">{imp.totalEmployees}</TableCell>
                <TableCell className="text-right text-sm">{imp.totalShifts}</TableCell>
                <TableCell className="text-right text-sm">{formatHours(parseFloat(imp.totalHours))}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{imp.importedByName}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{formatDate(imp.createdAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function TimeCardsPage() {
  const params = useParams<{ restaurant?: string; slug?: string }>();
  const slug = params.restaurant ?? params.slug ?? "sangrias";
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()));
  const [activeTab, setActiveTab] = useState("summary");

  const { data: user } = trpc.auth.me.useQuery(undefined, { retry: false });
  const userName = user?.name ?? "Unknown";

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Clock className="w-6 h-6" />
            Time Cards
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track employee hours, pay by role, and overtime
          </p>
        </div>
        {(activeTab === "summary" || activeTab === "entries") && (
          <WeekPicker value={weekStart} onChange={setWeekStart} />
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="summary">
            <DollarSign className="w-4 h-4 mr-1.5" />
            Summary
          </TabsTrigger>
          <TabsTrigger value="entries">
            <Calendar className="w-4 h-4 mr-1.5" />
            Shifts
          </TabsTrigger>
          <TabsTrigger value="upload">
            <Upload className="w-4 h-4 mr-1.5" />
            Import CSV
          </TabsTrigger>
          <TabsTrigger value="history">
            <FileText className="w-4 h-4 mr-1.5" />
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-4">
          <SummaryTab slug={slug} weekStart={weekStart} />
        </TabsContent>
        <TabsContent value="entries" className="mt-4">
          <EntriesTab slug={slug} weekStart={weekStart} />
        </TabsContent>
        <TabsContent value="upload" className="mt-4">
          <CsvUploadTab slug={slug} userName={userName} />
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <ImportsTab slug={slug} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
