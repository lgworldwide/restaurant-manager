/**
 * TimeCardsPage.tsx
 *
 * Time Cards section under Employees:
 *  - Tab 1: Weekly Summary (hours, pay, overtime by employee/role)
 *  - Tab 2: Shift Entries (list/add/delete individual shifts)
 *  - Tab 3: Import (CSV / Excel / Photo with editable preview)
 *  - Tab 4: Toast Comparison
 *  - Tab 5: Import History (audit log)
 */
import { useState, useMemo, useRef } from "react";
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
  Camera,
  FileSpreadsheet,
  GitCompare,
  Pencil,
  Check,
  X,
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

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ─── Week Picker ──────────────────────────────────────────────────────────────

function WeekPicker({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const weekEnd = new Date(value);
  weekEnd.setDate(weekEnd.getDate() + 6);
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={() => { const p = new Date(value); p.setDate(p.getDate() - 7); onChange(p); }}>←</Button>
      <span className="text-sm font-medium min-w-[200px] text-center">{formatDate(value)} – {formatDate(weekEnd)}</span>
      <Button variant="outline" size="sm" onClick={() => { const n = new Date(value); n.setDate(n.getDate() + 7); onChange(n); }}>→</Button>
      <Button variant="ghost" size="sm" onClick={() => onChange(getWeekStart(new Date()))} className="text-xs text-muted-foreground">This Week</Button>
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
    setExpanded((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  };

  if (isLoading) return <div className="flex items-center justify-center py-16 text-muted-foreground"><Clock className="w-5 h-5 mr-2 animate-spin" />Loading summary…</div>;

  if (!data || data.summaries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
        <Users className="w-10 h-10 opacity-30" />
        <p className="text-sm">No timecard entries for this week.</p>
        <p className="text-xs">Import a file or add shifts manually.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        <Card><CardContent className="pt-4 pb-3"><div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total Hours</div><div className="text-2xl font-bold">{formatHours(data.totals.totalHours)}</div></CardContent></Card>
        <Card><CardContent className="pt-4 pb-3"><div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total Pay</div><div className="text-2xl font-bold text-green-600">{formatCurrency(data.totals.totalPay)}</div></CardContent></Card>
        <Card><CardContent className="pt-4 pb-3"><div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Overtime Hours</div><div className={`text-2xl font-bold ${data.totals.overtimeHours > 0 ? "text-amber-600" : "text-muted-foreground"}`}>{formatHours(data.totals.overtimeHours)}</div></CardContent></Card>
      </div>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Employee Breakdown</CardTitle></CardHeader>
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
              {data.summaries.map((emp: any) => (
                <>
                  <TableRow key={emp.employeeId} className="cursor-pointer hover:bg-muted/40" onClick={() => toggleExpand(emp.employeeId)}>
                    <TableCell>{expanded.has(emp.employeeId) ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}</TableCell>
                    <TableCell className="font-medium">{emp.employeeName}</TableCell>
                    <TableCell className="text-right">{formatHours(emp.regularHours)}</TableCell>
                    <TableCell className="text-right">{emp.overtimeHours > 0 ? <span className="text-amber-600 font-medium">{formatHours(emp.overtimeHours)}</span> : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(emp.totalPay)}</TableCell>
                  </TableRow>
                  {expanded.has(emp.employeeId) && emp.byRole.map((role: any) => (
                    <TableRow key={`${emp.employeeId}-${role.roleName}`} className="bg-muted/20">
                      <TableCell></TableCell>
                      <TableCell className="pl-8 text-sm text-muted-foreground"><Badge variant="outline" className="text-xs">{role.roleName}</Badge><span className="ml-2">{role.shifts} shift{role.shifts !== 1 ? "s" : ""}</span></TableCell>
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
  const [form, setForm] = useState({ employeeId: "", employeeRoleId: "", shiftDate: "", startTime: "", endTime: "", payRate: "", notes: "" });

  const { data: entries = [], isLoading } = trpc.timecard.entries.list.useQuery({ restaurantSlug: slug, weekStartDate: weekStart.toISOString() });
  const { data: empList = [] } = trpc.timecard.employees.list.useQuery({ restaurantSlug: slug });
  const { data: roleList = [] } = trpc.timecard.roles.list.useQuery({ restaurantSlug: slug });

  const createEntry = trpc.timecard.entries.create.useMutation({
    onSuccess: () => { utils.timecard.entries.list.invalidate(); utils.timecard.summary.byWeek.invalidate(); setAddOpen(false); setForm({ employeeId: "", employeeRoleId: "", shiftDate: "", startTime: "", endTime: "", payRate: "", notes: "" }); toast.success("Shift added"); },
    onError: (err) => toast.error(err.message),
  });
  const deleteEntry = trpc.timecard.entries.delete.useMutation({
    onSuccess: () => { utils.timecard.entries.list.invalidate(); utils.timecard.summary.byWeek.invalidate(); toast.success("Shift deleted"); },
  });

  const selectedEmpRoles = useMemo(() => roleList.filter((r: any) => r.employeeId === parseInt(form.employeeId)), [roleList, form.employeeId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId || !form.shiftDate || !form.startTime || !form.endTime) { toast.error("Please fill in all required fields"); return; }
    createEntry.mutate({ employeeId: parseInt(form.employeeId), employeeRoleId: form.employeeRoleId ? parseInt(form.employeeRoleId) : undefined, restaurantSlug: slug, shiftDate: form.shiftDate, startTime: form.startTime, endTime: form.endTime, payRate: form.payRate ? parseFloat(form.payRate) : 0, notes: form.notes || undefined });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="w-4 h-4 mr-1" /> Add Shift</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Shift</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Label>Employee *</Label>
                  <Select value={form.employeeId} onValueChange={(v) => setForm((f) => ({ ...f, employeeId: v, employeeRoleId: "" }))}>
                    <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                    <SelectContent>{empList.map((e: any) => <SelectItem key={e.id} value={String(e.id)}>{e.firstName} {e.lastName}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                {selectedEmpRoles.length > 0 && (
                  <div className="col-span-2">
                    <Label>Role</Label>
                    <Select value={form.employeeRoleId} onValueChange={(v) => setForm((f) => ({ ...f, employeeRoleId: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select role (optional)" /></SelectTrigger>
                      <SelectContent>{selectedEmpRoles.map((r: any) => <SelectItem key={r.id} value={String(r.id)}>{r.roleName} — ${parseFloat(r.payRate).toFixed(2)}/hr</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                )}
                <div className="col-span-2"><Label>Shift Date *</Label><Input type="date" value={form.shiftDate} onChange={(e) => setForm((f) => ({ ...f, shiftDate: e.target.value }))} /></div>
                <div><Label>Start Time *</Label><Input type="time" value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} /></div>
                <div><Label>End Time *</Label><Input type="time" value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} /></div>
                <div className="col-span-2"><Label>Pay Rate ($/hr)</Label><Input type="number" step="0.01" min="0" placeholder="0.00" value={form.payRate} onChange={(e) => setForm((f) => ({ ...f, payRate: e.target.value }))} /></div>
                <div className="col-span-2"><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} /></div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createEntry.isPending}>{createEntry.isPending ? "Saving…" : "Add Shift"}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground"><Clock className="w-5 h-5 mr-2 animate-spin" /> Loading…</div>
      ) : entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3"><Calendar className="w-10 h-10 opacity-30" /><p className="text-sm">No shifts this week.</p></div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead><TableHead>Date</TableHead><TableHead>Time</TableHead><TableHead>Role</TableHead>
                  <TableHead className="text-right">Hours</TableHead><TableHead className="text-right">Pay</TableHead><TableHead className="text-right">Method</TableHead><TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((e: any) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">{e.employeeName}</TableCell>
                    <TableCell className="text-sm">{formatDate(e.shiftDate)}</TableCell>
                    <TableCell className="text-sm">{e.startTime} – {e.endTime}</TableCell>
                    <TableCell>{e.roleName ? <Badge variant="outline" className="text-xs">{e.roleName}</Badge> : <span className="text-muted-foreground text-xs">—</span>}</TableCell>
                    <TableCell className="text-right text-sm">{formatHours(parseFloat(e.hoursWorked))}</TableCell>
                    <TableCell className="text-right text-sm">{formatCurrency(parseFloat(e.totalPay))}</TableCell>
                    <TableCell className="text-right"><Badge variant={e.entryMethod === "csv_import" ? "secondary" : "outline"} className="text-xs capitalize">{e.entryMethod === "csv_import" ? "CSV" : e.entryMethod}</Badge></TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => { if (confirm("Delete this shift?")) deleteEntry.mutate({ id: e.id }); }}>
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

// ─── Editable Photo Preview ───────────────────────────────────────────────────

type PhotoPreviewRow = {
  employeeName: string;
  dayOfWeek: string;
  shiftDate: string;
  startTime: string;
  endTime: string;
  hoursWorked: number;
  role: string;
};

function EditablePreviewTable({
  rows,
  onChange,
}: {
  rows: PhotoPreviewRow[];
  onChange: (rows: PhotoPreviewRow[]) => void;
}) {
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editBuf, setEditBuf] = useState<PhotoPreviewRow | null>(null);

  const startEdit = (idx: number) => { setEditingIdx(idx); setEditBuf({ ...rows[idx] }); };
  const cancelEdit = () => { setEditingIdx(null); setEditBuf(null); };
  const saveEdit = (idx: number) => {
    if (!editBuf) return;
    const next = [...rows];
    next[idx] = editBuf;
    onChange(next);
    setEditingIdx(null);
    setEditBuf(null);
  };
  const removeRow = (idx: number) => onChange(rows.filter((_, i) => i !== idx));

  return (
    <div className="border rounded-lg overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Employee</TableHead>
            <TableHead>Day</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Start</TableHead>
            <TableHead>End</TableHead>
            <TableHead className="text-right">Hours</TableHead>
            <TableHead>Role</TableHead>
            <TableHead className="w-20"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, idx) =>
            editingIdx === idx && editBuf ? (
              <TableRow key={idx} className="bg-blue-50/50 dark:bg-blue-950/20">
                <TableCell><Input className="h-7 text-xs" value={editBuf.employeeName} onChange={(e) => setEditBuf((b) => ({ ...b!, employeeName: e.target.value }))} /></TableCell>
                <TableCell><span className="text-xs text-muted-foreground">{row.dayOfWeek}</span></TableCell>
                <TableCell><Input type="date" className="h-7 text-xs" value={editBuf.shiftDate} onChange={(e) => setEditBuf((b) => ({ ...b!, shiftDate: e.target.value }))} /></TableCell>
                <TableCell><Input type="time" className="h-7 text-xs" value={editBuf.startTime} onChange={(e) => setEditBuf((b) => ({ ...b!, startTime: e.target.value }))} /></TableCell>
                <TableCell><Input type="time" className="h-7 text-xs" value={editBuf.endTime} onChange={(e) => setEditBuf((b) => ({ ...b!, endTime: e.target.value }))} /></TableCell>
                <TableCell className="text-right"><Input type="number" step="0.25" className="h-7 text-xs w-16 ml-auto" value={editBuf.hoursWorked} onChange={(e) => setEditBuf((b) => ({ ...b!, hoursWorked: parseFloat(e.target.value) || 0 }))} /></TableCell>
                <TableCell><Input className="h-7 text-xs" value={editBuf.role} onChange={(e) => setEditBuf((b) => ({ ...b!, role: e.target.value }))} /></TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-green-600" onClick={() => saveEdit(idx)}><Check className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground" onClick={cancelEdit}><X className="w-3.5 h-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              <TableRow key={idx} className="hover:bg-muted/30">
                <TableCell className="text-sm font-medium">{row.employeeName}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{row.dayOfWeek}</TableCell>
                <TableCell className="text-xs">{row.shiftDate}</TableCell>
                <TableCell className="text-xs">{row.startTime}</TableCell>
                <TableCell className="text-xs">{row.endTime}</TableCell>
                <TableCell className="text-right text-xs">{row.hoursWorked.toFixed(2)}h</TableCell>
                <TableCell>{row.role ? <Badge variant="outline" className="text-xs">{row.role}</Badge> : <span className="text-muted-foreground text-xs">—</span>}</TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground" onClick={() => startEdit(idx)}><Pencil className="w-3 h-3" /></Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => removeRow(idx)}><Trash2 className="w-3 h-3" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            )
          )}
        </TableBody>
      </Table>
    </div>
  );
}

// ─── Import Tab ───────────────────────────────────────────────────────────────

function ImportTab({ slug, userName }: { slug: string; userName: string }) {
  const utils = trpc.useUtils();
  const [file, setFile] = useState<File | null>(null);
  const [csvText, setCsvText] = useState("");
  const [defaultPayRate, setDefaultPayRate] = useState("0");
  const [isDragging, setIsDragging] = useState(false);
  const [csvResult, setCsvResult] = useState<any>(null);
  const [photoPreview, setPhotoPreview] = useState<PhotoPreviewRow[] | null>(null);
  const [photoMeta, setPhotoMeta] = useState<any>(null);
  const [weekStartOverride, setWeekStartOverride] = useState("");

  const isPhoto = file ? file.type.startsWith("image/") : false;
  const isXlsx = file ? (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) : false;
  const isCsv = file ? (!isPhoto && !isXlsx) : false;

  const importCsv = trpc.timecard.importCsv.useMutation({
    onSuccess: (data) => { setCsvResult(data); if (data.success) { utils.timecard.summary.byWeek.invalidate(); utils.timecard.entries.list.invalidate(); utils.timecard.imports.list.invalidate(); toast.success(`Imported ${data.totalShifts} shifts`); } else { toast.error(data.errors?.[0] ?? "Import failed"); } },
    onError: (err) => toast.error(err.message),
  });

  const importXlsx = trpc.timecard.importXlsx.useMutation({
    onSuccess: (data) => { setCsvResult(data); if (data.success) { utils.timecard.summary.byWeek.invalidate(); utils.timecard.entries.list.invalidate(); utils.timecard.imports.list.invalidate(); toast.success(`Imported ${data.totalShifts} shifts`); } else { toast.error(data.errors?.[0] ?? "Import failed"); } },
    onError: (err) => toast.error(err.message),
  });

  const extractPhoto = trpc.timecard.extractPhoto.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        setPhotoPreview(data.previewRows ?? []);
        setPhotoMeta(data);
        toast.success(`Extracted ${data.totalShifts} shifts — review and confirm`);
      } else {
        toast.error((data as any).error ?? "Extraction failed");
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const confirmPhoto = trpc.timecard.confirmPhotoImport.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        utils.timecard.summary.byWeek.invalidate();
        utils.timecard.entries.list.invalidate();
        utils.timecard.imports.list.invalidate();
        setPhotoPreview(null);
        setPhotoMeta(null);
        setFile(null);
        toast.success(`Imported ${data.totalShifts} shifts`);
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const handleFileChange = (f: File | null) => {
    if (!f) return;
    setFile(f);
    setCsvResult(null);
    setPhotoPreview(null);
    setPhotoMeta(null);
    if (!f.type.startsWith("image/") && !f.name.endsWith(".xlsx") && !f.name.endsWith(".xls")) {
      const reader = new FileReader();
      reader.onload = (e) => setCsvText(e.target?.result as string ?? "");
      reader.readAsText(f);
    }
  };

  const handleImport = async () => {
    if (!file) { toast.error("Please select a file first"); return; }
    if (isPhoto) {
      const base64 = await fileToBase64(file);
      extractPhoto.mutate({
        base64Data: base64,
        contentType: file.type as any,
        fileName: file.name,
        weekStartDate: weekStartOverride || undefined,
      });
    } else if (isXlsx) {
      const base64 = await fileToBase64(file);
      importXlsx.mutate({ restaurantSlug: slug, base64Data: base64, fileName: file.name, importedByName: userName, defaultPayRate: parseFloat(defaultPayRate) || 0 });
    } else {
      if (!csvText.trim()) { toast.error("Could not read file"); return; }
      importCsv.mutate({ restaurantSlug: slug, csvText, fileName: file.name, importedByName: userName, defaultPayRate: parseFloat(defaultPayRate) || 0 });
    }
  };

  const handleConfirmPhoto = () => {
    if (!photoPreview || !photoMeta) return;
    confirmPhoto.mutate({
      restaurantSlug: slug,
      fileName: file?.name ?? "photo-import",
      importedByName: userName,
      defaultPayRate: parseFloat(defaultPayRate) || 0,
      weekStart: photoMeta.weekStart ?? new Date().toISOString(),
      weekEnd: photoMeta.weekEnd ?? new Date().toISOString(),
      rows: photoPreview,
    });
  };

  const isPending = importCsv.isPending || importXlsx.isPending || extractPhoto.isPending || confirmPhoto.isPending;

  const fileTypeIcon = isPhoto ? <Camera className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" /> : isXlsx ? <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" /> : <FileText className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />;

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Upload className="w-4 h-4" />
            Import Timecard
          </CardTitle>
          <p className="text-xs text-muted-foreground">Accepts CSV, Excel (.xlsx), or a photo of a handwritten timecard</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Drop zone */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFileChange(f); }}
            onClick={() => document.getElementById("tc-file-input")?.click()}
          >
            <input id="tc-file-input" type="file" accept=".csv,.txt,.xlsx,.xls,.jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)} />
            {file ? (
              <div>
                {fileTypeIcon}
                <p className="font-medium text-sm">{file.name}</p>
                <p className="text-xs text-muted-foreground mt-1">{(file.size / 1024).toFixed(1)} KB — {isPhoto ? "photo" : isXlsx ? "Excel" : "CSV"} ready</p>
              </div>
            ) : (
              <div>
                <FileText className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
                <p className="text-sm font-medium">Drop file here or click to browse</p>
                <p className="text-xs text-muted-foreground mt-1">CSV, Excel (.xlsx), or photo (.jpg, .png) of handwritten timecard</p>
              </div>
            )}
          </div>

          {/* Photo week override */}
          {isPhoto && (
            <div className="flex items-center gap-3">
              <Label className="whitespace-nowrap text-sm">Week Start Date</Label>
              <Input type="date" value={weekStartOverride} onChange={(e) => setWeekStartOverride(e.target.value)} className="w-40" />
              <p className="text-xs text-muted-foreground">Optional — AI will infer from the photo if left blank</p>
            </div>
          )}

          {/* Default pay rate */}
          <div className="flex items-center gap-3">
            <Label className="whitespace-nowrap text-sm">Default Pay Rate ($/hr)</Label>
            <Input type="number" step="0.01" min="0" value={defaultPayRate} onChange={(e) => setDefaultPayRate(e.target.value)} className="w-28" />
          </div>

          <Button onClick={handleImport} disabled={!file || isPending} className="w-full">
            {isPending ? (
              <><Clock className="w-4 h-4 mr-2 animate-spin" />{isPhoto ? "Extracting with AI…" : "Importing…"}</>
            ) : (
              <><Upload className="w-4 h-4 mr-2" />{isPhoto ? "Extract Shifts from Photo" : "Import Shifts"}</>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Photo editable preview */}
      {photoPreview && photoMeta && (
        <Card className="border-blue-200 bg-blue-50/30 dark:bg-blue-950/10">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Camera className="w-4 h-4 text-blue-600" />
                AI Extraction Preview
                <Badge variant="outline" className={`text-xs ${photoMeta.confidence === "high" ? "text-green-600 border-green-300" : photoMeta.confidence === "medium" ? "text-amber-600 border-amber-300" : "text-red-600 border-red-300"}`}>
                  {photoMeta.confidence} confidence
                </Badge>
              </CardTitle>
              <span className="text-xs text-muted-foreground">{photoPreview.length} shifts — edit before confirming</span>
            </div>
            {photoMeta.notes && <p className="text-xs text-muted-foreground mt-1 italic">"{photoMeta.notes}"</p>}
          </CardHeader>
          <CardContent className="space-y-3">
            <EditablePreviewTable rows={photoPreview} onChange={setPhotoPreview} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setPhotoPreview(null); setPhotoMeta(null); }}>Discard</Button>
              <Button onClick={handleConfirmPhoto} disabled={confirmPhoto.isPending || photoPreview.length === 0}>
                {confirmPhoto.isPending ? "Importing…" : `Confirm Import (${photoPreview.length} shifts)`}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* CSV/Excel result */}
      {csvResult && (
        <Card className={csvResult.success ? "border-green-200 bg-green-50/50" : "border-red-200 bg-red-50/50"}>
          <CardContent className="pt-4">
            {csvResult.success ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-green-700 font-medium"><CheckCircle2 className="w-5 h-5" />Import Successful</div>
                <div className="grid grid-cols-3 gap-4 mt-3">
                  <div className="text-center"><div className="text-2xl font-bold text-green-700">{csvResult.totalShifts}</div><div className="text-xs text-muted-foreground">Shifts</div></div>
                  <div className="text-center"><div className="text-2xl font-bold text-green-700">{csvResult.totalEmployees}</div><div className="text-xs text-muted-foreground">Employees</div></div>
                  <div className="text-center"><div className="text-2xl font-bold text-green-700">{csvResult.totalHours?.toFixed(1)}h</div><div className="text-xs text-muted-foreground">Total Hours</div></div>
                </div>
                {csvResult.errors?.length > 0 && (
                  <div className="mt-3 space-y-1">
                    <p className="text-xs font-medium text-amber-700 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Notes:</p>
                    {csvResult.errors.map((err: string, i: number) => <p key={i} className="text-xs text-amber-600 pl-4">• {err}</p>)}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-red-700 font-medium"><AlertTriangle className="w-5 h-5" />Import Failed</div>
                {csvResult.errors?.map((err: string, i: number) => <p key={i} className="text-xs text-red-600">• {err}</p>)}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Format guide */}
      <Card className="bg-muted/30">
        <CardContent className="pt-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Supported Formats</p>
          <div className="space-y-2 text-xs text-muted-foreground">
            <p><strong>CSV / Excel:</strong> Employee column + Sunday–Saturday columns with time ranges (e.g. <code className="bg-muted px-1 rounded">9-3</code> or <code className="bg-muted px-1 rounded">9-3 / 5-10</code> for split shifts)</p>
            <p><strong>Photo:</strong> Handwritten grid with employee names on the left, days across the top. Role abbreviations (S=Server, B=Bartender, H=Host, FS=Floor Server) are recognized.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Toast Comparison Tab ─────────────────────────────────────────────────────

function ToastComparisonTab({ slug, weekStart }: { slug: string; weekStart: Date }) {
  const [toastFile, setToastFile] = useState<File | null>(null);
  const [toastCsvText, setToastCsvText] = useState("");
  const [result, setResult] = useState<any>(null);
  const [isDragging, setIsDragging] = useState(false);

  const compare = trpc.timecard.compareToast.useMutation({
    onSuccess: (data) => {
      setResult(data);
      if (data.success) {
        const { majorDiscrepancies, minorDiscrepancies, missingInToast, missingInTimecard } = data.summary;
        const issues = majorDiscrepancies + minorDiscrepancies + missingInToast + missingInTimecard;
        if (issues === 0) toast.success("All hours match!");
        else toast.warning(`Found ${issues} discrepancies`);
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const handleFileChange = (f: File | null) => {
    if (!f) return;
    setToastFile(f);
    setResult(null);
    const reader = new FileReader();
    reader.onload = (e) => setToastCsvText(e.target?.result as string ?? "");
    reader.readAsText(f);
  };

  const handleCompare = () => {
    if (!toastCsvText.trim()) { toast.error("Please upload a Toast payroll CSV first"); return; }
    compare.mutate({ restaurantSlug: slug, weekStartDate: weekStart.toISOString(), toastCsvText });
  };

  const statusConfig = {
    match: { label: "Match", className: "bg-green-100 text-green-800 border-green-200 dark:bg-green-950/30 dark:text-green-400" },
    minor: { label: "Minor diff", className: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400" },
    major: { label: "Major diff", className: "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/30 dark:text-red-400" },
    missing_toast: { label: "Not in Toast", className: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/30 dark:text-orange-400" },
    missing_timecard: { label: "Not in timecard", className: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/30 dark:text-purple-400" },
  };

  const rowBg = {
    match: "",
    minor: "bg-amber-50/50 dark:bg-amber-950/10",
    major: "bg-red-50/50 dark:bg-red-950/10",
    missing_toast: "bg-orange-50/50 dark:bg-orange-950/10",
    missing_timecard: "bg-purple-50/50 dark:bg-purple-950/10",
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <GitCompare className="w-4 h-4" />
            Compare Timecards vs Toast
          </CardTitle>
          <p className="text-xs text-muted-foreground">Upload a Toast payroll export CSV to compare against the timecard entries for the selected week</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer ${isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFileChange(f); }}
            onClick={() => document.getElementById("toast-file-input")?.click()}
          >
            <input id="toast-file-input" type="file" accept=".csv,.txt" className="hidden" onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)} />
            <FileText className="w-7 h-7 mx-auto mb-2 text-muted-foreground/50" />
            {toastFile ? (
              <div><p className="font-medium text-sm">{toastFile.name}</p><p className="text-xs text-muted-foreground mt-1">{(toastFile.size / 1024).toFixed(1)} KB</p></div>
            ) : (
              <div><p className="text-sm font-medium">Drop Toast payroll CSV here</p><p className="text-xs text-muted-foreground mt-1">Export from Toast → Payroll → Hours Summary</p></div>
            )}
          </div>
          <Button onClick={handleCompare} disabled={!toastCsvText.trim() || compare.isPending} className="w-full">
            {compare.isPending ? <><Clock className="w-4 h-4 mr-2 animate-spin" />Comparing…</> : <><GitCompare className="w-4 h-4 mr-2" />Run Comparison</>}
          </Button>
        </CardContent>
      </Card>

      {result?.success && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: "Employees", value: result.summary.totalEmployees, color: "" },
              { label: "Major Diff", value: result.summary.majorDiscrepancies, color: result.summary.majorDiscrepancies > 0 ? "text-red-600" : "" },
              { label: "Minor Diff", value: result.summary.minorDiscrepancies, color: result.summary.minorDiscrepancies > 0 ? "text-amber-600" : "" },
              { label: "Missing Toast", value: result.summary.missingInToast, color: result.summary.missingInToast > 0 ? "text-orange-600" : "" },
              { label: "Total Hrs Diff", value: `${result.summary.totalHoursDifference}h`, color: result.summary.totalHoursDifference > 0 ? "text-amber-600" : "" },
            ].map((s) => (
              <Card key={s.label}>
                <CardContent className="pt-3 pb-2 text-center">
                  <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Comparison table */}
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead className="text-right">Timecard Hrs</TableHead>
                    <TableHead className="text-right">Toast Hrs</TableHead>
                    <TableHead className="text-right">Difference</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.rows.map((row: any, i: number) => {
                    const cfg = statusConfig[row.status as keyof typeof statusConfig];
                    return (
                      <TableRow key={i} className={rowBg[row.status as keyof typeof rowBg]}>
                        <TableCell className="font-medium">{row.employeeName}</TableCell>
                        <TableCell className="text-right">{row.timecardHours !== null ? `${row.timecardHours.toFixed(2)}h` : <span className="text-muted-foreground">—</span>}</TableCell>
                        <TableCell className="text-right">{row.toastHours !== null ? `${row.toastHours.toFixed(2)}h` : <span className="text-muted-foreground">—</span>}</TableCell>
                        <TableCell className="text-right">
                          {row.difference !== null ? (
                            <span className={Math.abs(row.difference) > 2 ? "text-red-600 font-medium" : Math.abs(row.difference) > 0.25 ? "text-amber-600" : "text-green-600"}>
                              {row.difference > 0 ? "+" : ""}{row.difference.toFixed(2)}h
                            </span>
                          ) : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`text-xs ${cfg.className}`}>{cfg.label}</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// ─── Import History Tab ───────────────────────────────────────────────────────

function ImportsTab({ slug }: { slug: string }) {
  const { data: imports = [], isLoading } = trpc.timecard.imports.list.useQuery({ restaurantSlug: slug });
  if (isLoading) return <div className="flex items-center justify-center py-12 text-muted-foreground"><Clock className="w-5 h-5 mr-2 animate-spin" /> Loading…</div>;
  if (imports.length === 0) return <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3"><FileText className="w-10 h-10 opacity-30" /><p className="text-sm">No imports yet.</p></div>;
  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>File</TableHead><TableHead>Week</TableHead>
              <TableHead className="text-right">Employees</TableHead><TableHead className="text-right">Shifts</TableHead>
              <TableHead className="text-right">Hours</TableHead><TableHead>Imported By</TableHead><TableHead>Date</TableHead>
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

  const showWeekPicker = activeTab === "summary" || activeTab === "entries" || activeTab === "toast";

  return (
    <div className="p-3 md:p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Clock className="w-6 h-6" />Time Cards</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Track employee hours, pay by role, and overtime</p>
        </div>
        {showWeekPicker && <WeekPicker value={weekStart} onChange={setWeekStart} />}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="summary"><DollarSign className="w-4 h-4 mr-1.5" />Summary</TabsTrigger>
          <TabsTrigger value="entries"><Calendar className="w-4 h-4 mr-1.5" />Shifts</TabsTrigger>
          <TabsTrigger value="import"><Upload className="w-4 h-4 mr-1.5" />Import</TabsTrigger>
          <TabsTrigger value="toast"><GitCompare className="w-4 h-4 mr-1.5" />Toast Compare</TabsTrigger>
          <TabsTrigger value="history"><FileText className="w-4 h-4 mr-1.5" />History</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-4"><SummaryTab slug={slug} weekStart={weekStart} /></TabsContent>
        <TabsContent value="entries" className="mt-4"><EntriesTab slug={slug} weekStart={weekStart} /></TabsContent>
        <TabsContent value="import" className="mt-4"><ImportTab slug={slug} userName={userName} /></TabsContent>
        <TabsContent value="toast" className="mt-4"><ToastComparisonTab slug={slug} weekStart={weekStart} /></TabsContent>
        <TabsContent value="history" className="mt-4"><ImportsTab slug={slug} /></TabsContent>
      </Tabs>
    </div>
  );
}
