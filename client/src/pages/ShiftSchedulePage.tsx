import { useState, useMemo, useCallback } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Calendar, ChevronLeft, ChevronRight, Plus, Clock, Users,
  UserCheck, AlertTriangle, Trash2, Hand, ArrowLeftRight,
  Upload, FileSpreadsheet, Check, X as XIcon, Copy, ShieldCheck,
  FileText, Camera, LayoutTemplate
} from "lucide-react";
import { toast } from "sonner";

const ROLES = ["Server", "Bartender", "Cook", "Host", "Manager", "Busser", "Floor Manager"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SHIFT_TYPES = [
  { value: "open", label: "Open", color: "bg-blue-100 text-blue-700 border-blue-300" },
  { value: "close", label: "Close", color: "bg-purple-100 text-purple-700 border-purple-300" },
  { value: "mid", label: "Mid", color: "bg-gray-100 text-gray-700 border-gray-300" },
  { value: "double", label: "Double", color: "bg-red-100 text-red-700 border-red-300" },
  { value: "first_cut", label: "First Cut", color: "bg-amber-100 text-amber-700 border-amber-300" },
];

function getWeekDates(offset: number): Date[] {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const sunday = new Date(now);
  sunday.setDate(now.getDate() - dayOfWeek + offset * 7);
  sunday.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(sunday);
    d.setDate(sunday.getDate() + i);
    return d;
  });
}

function formatDate(d: Date): string {
  return d.toISOString().split("T")[0];
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function getShiftTypeStyle(type: string | null | undefined) {
  return SHIFT_TYPES.find(t => t.value === type) || SHIFT_TYPES[2]; // default to mid
}

type TabType = "schedule" | "open" | "swaps" | "availability" | "templates" | "checkout" | "upload" | "licenses";

export default function ShiftSchedulePage() {
  const params = useParams<{ restaurant: string }>();
  const restaurantSlug = params.restaurant ?? "tipsy-taco";

  const [weekOffset, setWeekOffset] = useState(0);
  const weekDates = useMemo(() => getWeekDates(weekOffset), [weekOffset]);
  const weekStart = formatDate(weekDates[0]);
  const weekEnd = formatDate(weekDates[6]);

  const { data: employees = [] } = trpc.employees.list.useQuery({ restaurantSlug });
  const { data: shifts = [], refetch: refetchShifts } = trpc.employees.listShifts.useQuery({ restaurantSlug, weekStart, weekEnd });
  const { data: allAvail = [], refetch: refetchAvail } = trpc.employees.allAvailability.useQuery({ restaurantSlug });
  const { data: swapRequests = [], refetch: refetchSwaps } = trpc.employees.listSwapRequests.useQuery({ restaurantSlug });
  const { data: shiftTemplates = [], refetch: refetchTemplates } = trpc.employees.listShiftTemplates.useQuery({ restaurantSlug });

  const createShiftMut = trpc.employees.createShift.useMutation({ onSuccess: () => { refetchShifts(); setShowCreate(false); } });
  const deleteShiftMut = trpc.employees.deleteShift.useMutation({ onSuccess: () => refetchShifts() });
  const assignMut = trpc.employees.assignShift.useMutation({ onSuccess: () => refetchShifts() });
  const claimMut = trpc.employees.claimShift.useMutation({ onSuccess: () => { refetchShifts(); toast.success("Shift claimed!"); } });
  const removeAssignMut = trpc.employees.removeAssignment.useMutation({ onSuccess: () => refetchShifts() });
  const setAvailMut = trpc.employees.setAvailability.useMutation({ onSuccess: () => { refetchAvail(); toast.success("Availability saved"); } });
  const requestSwapMut = trpc.employees.requestSwap.useMutation({ onSuccess: () => { refetchSwaps(); toast.success("Swap request submitted"); } });
  const resolveSwapMut = trpc.employees.resolveSwap.useMutation({ onSuccess: () => { refetchSwaps(); refetchShifts(); toast.success("Swap request resolved"); } });
  const createTemplateMut = trpc.employees.createShiftTemplate.useMutation({ onSuccess: () => { refetchTemplates(); toast.success("Template created"); setShowTemplateCreate(false); } });
  const deleteTemplateMut = trpc.employees.deleteShiftTemplate.useMutation({ onSuccess: () => { refetchTemplates(); toast.success("Template deleted"); } });
  const applyTemplateMut = trpc.employees.applyShiftTemplate.useMutation({ onSuccess: () => { refetchShifts(); toast.success("Template applied to schedule"); setShowApplyTemplate(false); } });
  const verifyCheckoutMut = trpc.employees.verifyCheckout.useMutation({ onSuccess: () => { refetchShifts(); toast.success("Checkout verified"); } });
  const requestCheckoutMut = trpc.employees.requestCheckout.useMutation({ onSuccess: () => { refetchShifts(); toast.success("Checkout requested"); } });
  const importCSVMut = trpc.employees.importScheduleFromCSV.useMutation({ onSuccess: (data) => { refetchShifts(); toast.success(`Imported ${data.imported} shifts${data.skipped > 0 ? ` (${data.skipped} unmatched)` : ""}`); setCsvData(null); setCsvFileName(""); } });

  const [tab, setTab] = useState<TabType>("schedule");
  const [showCreate, setShowCreate] = useState(false);
  const [createDate, setCreateDate] = useState("");
  const [createForm, setCreateForm] = useState({ startTime: "09:00", endTime: "17:00", roleNeeded: "Server", positionsNeeded: "1", notes: "", shiftType: "mid" });
  const [showAssign, setShowAssign] = useState<number | null>(null);
  const [assignEmpId, setAssignEmpId] = useState<string>("none");

  // Open shifts claiming
  const [claimEmpId, setClaimEmpId] = useState<string>("none");

  // Swap request
  const [showSwapDialog, setShowSwapDialog] = useState(false);
  const [swapForm, setSwapForm] = useState({ shiftAssignmentId: 0, requestedById: 0, reason: "" });

  // Availability editor
  const [availEmpId, setAvailEmpId] = useState<number | null>(null);
  const [availData, setAvailData] = useState<Record<number, { start: string; end: string; available: boolean }>>({});

  // CSV upload
  const [csvData, setCsvData] = useState<any[] | null>(null);
  const [csvFileName, setCsvFileName] = useState("");

  // Templates
  const [showTemplateCreate, setShowTemplateCreate] = useState(false);
  const [templateForm, setTemplateForm] = useState({ name: "", positions: [{ role: "Server", count: 1 }] as { role: string; count: number }[] });
  const [showApplyTemplate, setShowApplyTemplate] = useState(false);
  const [applyForm, setApplyForm] = useState({ templateId: 0, shiftDate: "", startTime: "09:00", endTime: "17:00", shiftType: "mid" });

  // License upload
  const [selectedLicenseEmp, setSelectedLicenseEmp] = useState<number | null>(null);
  const licenseFilesQuery = trpc.employees.listLicenseFiles.useQuery(
    { employeeId: selectedLicenseEmp! },
    { enabled: !!selectedLicenseEmp }
  );
  const addLicenseMut = trpc.employees.addLicenseFile.useMutation({ onSuccess: () => { licenseFilesQuery.refetch(); toast.success("License uploaded"); } });
  const removeLicenseMut = trpc.employees.removeLicenseFile.useMutation({ onSuccess: () => { licenseFilesQuery.refetch(); toast.success("License removed"); } });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const openCreate = (dateStr: string) => {
    setCreateDate(dateStr);
    setShowCreate(true);
  };

  const handleCreate = () => {
    createShiftMut.mutate({
      restaurantSlug,
      shiftDate: createDate,
      startTime: createForm.startTime,
      endTime: createForm.endTime,
      roleNeeded: createForm.roleNeeded,
      positionsNeeded: parseInt(createForm.positionsNeeded) || 1,
      isOpen: true,
      notes: createForm.notes || undefined,
    });
  };

  const handleAssign = () => {
    if (!showAssign || assignEmpId === "none") return;
    assignMut.mutate({ shiftId: showAssign, employeeId: Number(assignEmpId) });
    setShowAssign(null);
    setAssignEmpId("none");
  };

  const handleClaim = (shiftId: number) => {
    if (claimEmpId === "none") { toast.error("Select your name first"); return; }
    claimMut.mutate({ shiftId, employeeId: Number(claimEmpId) });
  };

  // Load availability when employee is selected
  const loadAvail = (empId: number) => {
    setAvailEmpId(empId);
    const empAvail = (allAvail as any[]).find((a: any) => a.employee.id === empId);
    const data: Record<number, { start: string; end: string; available: boolean }> = {};
    for (let d = 0; d < 7; d++) {
      const existing = empAvail?.availability?.find((a: any) => a.dayOfWeek === d);
      data[d] = existing ? { start: existing.startTime, end: existing.endTime, available: existing.isAvailable } : { start: "09:00", end: "22:00", available: true };
    }
    setAvailData(data);
  };

  const saveAvail = () => {
    if (!availEmpId) return;
    const arr = Object.entries(availData).map(([day, v]) => ({
      dayOfWeek: Number(day),
      startTime: v.start,
      endTime: v.end,
      isAvailable: v.available,
    }));
    setAvailMut.mutate({ employeeId: availEmpId, availability: arr });
  };

  // Check if employee is available for a shift
  const isAvailable = (empId: number, shiftDate: Date, startTime: string, endTime: string): boolean => {
    const dayOfWeek = shiftDate.getDay();
    const empAvail = (allAvail as any[]).find((a: any) => a.employee.id === empId);
    if (!empAvail) return true;
    const dayAvail = empAvail.availability?.find((a: any) => a.dayOfWeek === dayOfWeek);
    if (!dayAvail) return true;
    if (!dayAvail.isAvailable) return false;
    return startTime >= dayAvail.startTime && endTime <= dayAvail.endTime;
  };

  // Open shifts (not fully staffed)
  const openShifts = useMemo(() => {
    return (shifts as any[]).filter((s: any) => s.isOpen && new Date(s.shiftDate) >= today);
  }, [shifts]);

  // CSV upload handler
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

  const importCSVShifts = () => {
    if (!csvData) return;
    const rows = csvData.map(row => ({
      employeeName: row["employee"] || row["name"] || row["employee_name"] || row["employeename"] || "",
      shiftDate: row["date"] || row["shift_date"] || row["shiftdate"] || "",
      startTime: row["start"] || row["start_time"] || row["starttime"] || row["from"] || "",
      endTime: row["end"] || row["end_time"] || row["endtime"] || row["to"] || "",
      role: row["role"] || row["position"] || row["role_needed"] || "Server",
      shiftType: row["type"] || row["shift_type"] || row["shifttype"] || "mid",
    })).filter(r => r.shiftDate && r.startTime && r.endTime);
    if (rows.length === 0) { toast.error("No valid rows found"); return; }
    importCSVMut.mutate({ restaurantSlug, rows });
  };

  // License file upload handler
  const handleLicenseUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedLicenseEmp) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (data.url && data.key) {
        addLicenseMut.mutate({
          employeeId: selectedLicenseEmp,
          fileUrl: data.url,
          fileKey: data.key,
          fileName: file.name,
          uploadedByName: "Manager",
        });
      } else {
        toast.error("Upload failed");
      }
    } catch {
      toast.error("Upload failed");
    }
  };

  // Shifts needing checkout verification (close/double shifts today)
  const checkoutShifts = useMemo(() => {
    return (shifts as any[]).filter((s: any) => {
      const isCloseOrDouble = s.shiftType === "close" || s.shiftType === "double";
      return isCloseOrDouble && s.assignments?.length > 0;
    });
  }, [shifts]);

  const tabItems: { key: TabType; label: string; icon?: any }[] = [
    { key: "schedule", label: "Schedule" },
    { key: "open", label: `Open${openShifts.length > 0 ? ` (${openShifts.length})` : ""}` },
    { key: "swaps", label: `Swaps${(swapRequests as any[]).length > 0 ? ` (${(swapRequests as any[]).length})` : ""}` },
    { key: "availability", label: "Availability" },
    { key: "templates", label: "Templates" },
    { key: "checkout", label: "Checkout" },
    { key: "upload", label: "Upload" },
    { key: "licenses", label: "Licenses" },
  ];

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Calendar className="h-6 w-6 text-amber-600" /> Shift Schedule
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Manage shifts, templates, checkout verification, and more</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-muted p-1 rounded-lg overflow-x-auto">
        {tabItems.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
              tab === t.key ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ─── Weekly Schedule Tab ─── */}
      {tab === "schedule" && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <Button variant="outline" size="sm" onClick={() => setWeekOffset(o => o - 1)}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Prev
            </Button>
            <div className="text-center">
              <p className="font-semibold">
                {weekDates[0].toLocaleDateString("en-US", { month: "short", day: "numeric" })} — {weekDates[6].toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </p>
              {weekOffset !== 0 && (
                <button onClick={() => setWeekOffset(0)} className="text-xs text-amber-600 hover:underline">Today</button>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={() => setWeekOffset(o => o + 1)}>
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
            {weekDates.map((date, dayIdx) => {
              const dateStr = formatDate(date);
              const dayShifts = (shifts as any[]).filter((s: any) => isSameDay(new Date(s.shiftDate), date));
              const isToday = isSameDay(date, today);

              return (
                <div
                  key={dayIdx}
                  className={`bg-card border rounded-lg overflow-hidden min-h-[140px] ${isToday ? "ring-2 ring-amber-500" : ""}`}
                >
                  <div className={`px-3 py-2 text-sm font-medium flex items-center justify-between ${isToday ? "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300" : "bg-muted/50"}`}>
                    <span>{DAYS[dayIdx]} {date.getDate()}</span>
                    <button
                      onClick={() => openCreate(dateStr)}
                      className="h-5 w-5 rounded-full bg-amber-600 text-white flex items-center justify-center hover:bg-amber-700 transition-colors"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="p-2 space-y-1.5">
                    {dayShifts.length === 0 && (
                      <p className="text-xs text-muted-foreground text-center py-2">No shifts</p>
                    )}
                    {dayShifts.map((shift: any) => {
                      const typeStyle = getShiftTypeStyle(shift.shiftType);
                      return (
                        <div key={shift.id} className="bg-muted/50 rounded-md p-2 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1">
                              <Badge variant="outline" className="text-[10px] px-1.5">{shift.roleNeeded}</Badge>
                              <Badge className={`text-[9px] px-1 ${typeStyle.color}`}>{typeStyle.label}</Badge>
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="text-muted-foreground">{shift.startTime}–{shift.endTime}</span>
                              <button onClick={() => { if (confirm("Delete this shift?")) deleteShiftMut.mutate({ id: shift.id }); }} className="text-red-400 hover:text-red-600">
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Users className="h-3 w-3 text-muted-foreground" />
                            <span className={shift.positionsFilled >= shift.positionsNeeded ? "text-green-600" : "text-amber-600"}>
                              {shift.positionsFilled}/{shift.positionsNeeded}
                            </span>
                            {shift.checkoutStatus === "pending" && (
                              <Badge className="text-[9px] px-1 bg-yellow-100 text-yellow-700 border-yellow-300 ml-1">Pending Checkout</Badge>
                            )}
                            {shift.checkoutStatus === "checked_out" && (
                              <Badge className="text-[9px] px-1 bg-green-100 text-green-700 border-green-300 ml-1">Checked Out</Badge>
                            )}
                          </div>
                          {shift.assignments?.map((a: any) => (
                            <div key={a.id} className="flex items-center justify-between pl-2">
                              <span className="flex items-center gap-1">
                                <UserCheck className="h-3 w-3 text-green-600" />
                                {a.employeeName}
                              </span>
                              <button onClick={() => removeAssignMut.mutate({ id: a.id })} className="text-red-400 hover:text-red-600">
                                <Trash2 className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          ))}
                          {shift.isOpen && (
                            <Button size="sm" variant="outline" className="w-full h-6 text-[10px]" onClick={() => { setShowAssign(shift.id); setAssignEmpId("none"); }}>
                              + Assign
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground flex-wrap">
            <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-green-500" /> Filled</span>
            <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-amber-500" /> Open</span>
            {SHIFT_TYPES.map(t => (
              <span key={t.value} className="flex items-center gap-1">
                <Badge className={`text-[9px] px-1 ${t.color}`}>{t.label}</Badge>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ─── Open Shifts Tab ─── */}
      {tab === "open" && (
        <div>
          <div className="bg-card border rounded-lg p-4 mb-4">
            <label className="text-sm font-medium mb-1 block">Who are you?</label>
            <Select value={claimEmpId} onValueChange={setClaimEmpId}>
              <SelectTrigger><SelectValue placeholder="Select your name" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select your name...</SelectItem>
                {(employees as any[]).map((e: any) => (
                  <SelectItem key={e.id} value={String(e.id)}>{e.firstName} {e.lastName} — {e.role}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {openShifts.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Hand className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-lg font-medium">No open shifts right now</p>
              <p className="text-sm">All upcoming shifts are fully staffed</p>
            </div>
          ) : (
            <div className="space-y-2">
              {openShifts.map((shift: any) => {
                const shiftDate = new Date(shift.shiftDate);
                const empId = claimEmpId !== "none" ? Number(claimEmpId) : null;
                const available = empId ? isAvailable(empId, shiftDate, shift.startTime, shift.endTime) : true;
                const alreadyClaimed = empId && shift.assignments?.some((a: any) => a.employeeId === empId);
                const typeStyle = getShiftTypeStyle(shift.shiftType);
                return (
                  <div key={shift.id} className="bg-card border rounded-lg p-4 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline">{shift.roleNeeded}</Badge>
                        <Badge className={`text-xs ${typeStyle.color}`}>{typeStyle.label}</Badge>
                        <span className="text-sm font-medium">
                          {shiftDate.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {shift.startTime} – {shift.endTime}</span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {shift.positionsFilled}/{shift.positionsNeeded} filled
                        </span>
                      </div>
                      {!available && empId && (
                        <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" /> Outside your availability
                        </p>
                      )}
                    </div>
                    <div className="shrink-0">
                      {alreadyClaimed ? (
                        <Badge className="bg-green-100 text-green-700 border-green-300">Claimed</Badge>
                      ) : (
                        <Button
                          size="sm"
                          className="bg-amber-600 hover:bg-amber-700"
                          onClick={() => handleClaim(shift.id)}
                          disabled={claimEmpId === "none" || claimMut.isPending}
                        >
                          <Hand className="h-4 w-4 mr-1" /> Claim
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* My Upcoming Schedule */}
          {claimEmpId !== "none" && (
            <div className="mt-6">
              <h3 className="font-semibold mb-3">My Upcoming Schedule</h3>
              {(() => {
                const myShifts = (shifts as any[]).filter((s: any) =>
                  s.assignments?.some((a: any) => a.employeeId === Number(claimEmpId))
                );
                if (myShifts.length === 0) return <p className="text-sm text-muted-foreground">No upcoming shifts assigned to you this week.</p>;
                return (
                  <div className="space-y-2">
                    {myShifts.map((shift: any) => {
                      const myAssignment = shift.assignments?.find((a: any) => a.employeeId === Number(claimEmpId));
                      const typeStyle = getShiftTypeStyle(shift.shiftType);
                      return (
                        <div key={shift.id} className="bg-card border rounded-lg p-3 flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">{shift.roleNeeded}</Badge>
                              <Badge className={`text-xs ${typeStyle.color}`}>{typeStyle.label}</Badge>
                              <span className="text-sm font-medium">
                                {new Date(shift.shiftDate).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                              </span>
                              <span className="text-sm text-muted-foreground">{shift.startTime} – {shift.endTime}</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge className="text-xs" variant="secondary">{myAssignment?.status || "assigned"}</Badge>
                              {shift.checkoutStatus === "pending" && (
                                <Badge className="text-xs bg-yellow-100 text-yellow-700 border-yellow-300">Pending Checkout</Badge>
                              )}
                              {shift.checkoutStatus === "checked_out" && (
                                <Badge className="text-xs bg-green-100 text-green-700 border-green-300">Checked Out</Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {(shift.shiftType === "close" || shift.shiftType === "double") && shift.checkoutStatus !== "checked_out" && shift.checkoutStatus !== "pending" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => requestCheckoutMut.mutate({ shiftId: shift.id })}
                                disabled={requestCheckoutMut.isPending}
                              >
                                <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Request Checkout
                              </Button>
                            )}
                            {myAssignment && myAssignment.status !== "swap_requested" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSwapForm({ shiftAssignmentId: myAssignment.id, requestedById: Number(claimEmpId), reason: "" });
                                  setShowSwapDialog(true);
                                }}
                              >
                                <ArrowLeftRight className="h-3.5 w-3.5 mr-1" /> Swap/Drop
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* ─── Swap Requests Tab ─── */}
      {tab === "swaps" && (
        <div>
          {(swapRequests as any[]).length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <ArrowLeftRight className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-lg font-medium">No pending swap requests</p>
              <p className="text-sm">Employees can request shift swaps or drops from the Open Shifts tab</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(swapRequests as any[]).map((swap: any) => (
                <div key={swap.id} className="bg-card border rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold">{swap.requestedBy?.firstName} {swap.requestedBy?.lastName}</p>
                      <p className="text-sm text-muted-foreground">
                        Wants to swap/drop: {swap.shift?.roleNeeded} on{" "}
                        {swap.shift?.shiftDate && new Date(swap.shift.shiftDate).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                        {" "}{swap.shift?.startTime}–{swap.shift?.endTime}
                      </p>
                      {swap.reason && <p className="text-sm mt-1">Reason: {swap.reason}</p>}
                    </div>
                    <Badge>{swap.status}</Badge>
                  </div>
                  {swap.status === "pending" && (
                    <div className="flex gap-2 mt-3">
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700"
                        onClick={() => resolveSwapMut.mutate({ id: swap.id, status: "approved" })}
                        disabled={resolveSwapMut.isPending}
                      >
                        <Check className="h-3.5 w-3.5 mr-1" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => resolveSwapMut.mutate({ id: swap.id, status: "denied" })}
                        disabled={resolveSwapMut.isPending}
                      >
                        <XIcon className="h-3.5 w-3.5 mr-1" /> Deny
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── Availability Tab ─── */}
      {tab === "availability" && (
        <div>
          <div className="bg-card border rounded-lg p-4 mb-4">
            <label className="text-sm font-medium mb-1 block">Select Employee</label>
            <Select value={availEmpId ? String(availEmpId) : "none"} onValueChange={v => { if (v !== "none") loadAvail(Number(v)); else setAvailEmpId(null); }}>
              <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select employee...</SelectItem>
                {(employees as any[]).map((e: any) => (
                  <SelectItem key={e.id} value={String(e.id)}>{e.firstName} {e.lastName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {availEmpId && (
            <div className="bg-card border rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-muted/50 font-semibold text-sm">Weekly Availability</div>
              <div className="divide-y">
                {FULL_DAYS.map((day, idx) => (
                  <div key={idx} className="flex items-center gap-4 px-4 py-3">
                    <div className="w-24 font-medium text-sm">{day}</div>
                    <Switch
                      checked={availData[idx]?.available ?? true}
                      onCheckedChange={v => setAvailData(d => ({ ...d, [idx]: { ...d[idx], available: v } }))}
                    />
                    {availData[idx]?.available ? (
                      <div className="flex items-center gap-2 flex-1">
                        <Input type="time" value={availData[idx]?.start ?? "09:00"} onChange={e => setAvailData(d => ({ ...d, [idx]: { ...d[idx], start: e.target.value } }))} className="w-28 h-8 text-sm" />
                        <span className="text-muted-foreground text-sm">to</span>
                        <Input type="time" value={availData[idx]?.end ?? "22:00"} onChange={e => setAvailData(d => ({ ...d, [idx]: { ...d[idx], end: e.target.value } }))} className="w-28 h-8 text-sm" />
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">Unavailable</span>
                    )}
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 border-t">
                <Button className="bg-amber-600 hover:bg-amber-700" onClick={saveAvail} disabled={setAvailMut.isPending}>
                  {setAvailMut.isPending ? "Saving..." : "Save Availability"}
                </Button>
              </div>
            </div>
          )}

          {!availEmpId && (allAvail as any[]).length > 0 && (
            <div className="bg-card border rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-muted/50 font-semibold text-sm">Team Availability Overview</div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="px-3 py-2 text-left font-medium">Employee</th>
                      {DAYS.map(d => <th key={d} className="px-2 py-2 text-center font-medium">{d}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(allAvail as any[]).map((entry: any) => (
                      <tr key={entry.employee.id} className="hover:bg-accent/30">
                        <td className="px-3 py-2 font-medium whitespace-nowrap">{entry.employee.firstName} {entry.employee.lastName}</td>
                        {DAYS.map((_, dayIdx) => {
                          const avail = entry.availability?.find((a: any) => a.dayOfWeek === dayIdx);
                          const available = avail ? avail.isAvailable : true;
                          return (
                            <td key={dayIdx} className="px-2 py-2 text-center">
                              {available ? (
                                <span className="text-green-600 text-xs">{avail ? `${avail.startTime}-${avail.endTime}` : "All day"}</span>
                              ) : (
                                <span className="text-red-400 text-xs">Off</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── Templates Tab ─── */}
      {tab === "templates" && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <LayoutTemplate className="h-5 w-5 text-amber-600" /> Shift Templates
              </h3>
              <p className="text-sm text-muted-foreground">Create reusable templates like "Friday Night" and apply them to any date</p>
            </div>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={() => { setShowTemplateCreate(true); setTemplateForm({ name: "", positions: [{ role: "Server", count: 1 }] }); }}>
              <Plus className="h-4 w-4 mr-1" /> New Template
            </Button>
          </div>

          {(shiftTemplates as any[]).length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <LayoutTemplate className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-lg font-medium">No templates yet</p>
              <p className="text-sm">Create templates like "Friday Night — 2 Bartenders, 3 Servers, 1 Host"</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(shiftTemplates as any[]).map((tmpl: any) => (
                <div key={tmpl.id} className="bg-card border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <h4 className="font-semibold">{tmpl.name}</h4>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setApplyForm({ templateId: tmpl.id, shiftDate: formatDate(new Date()), startTime: "09:00", endTime: "17:00", shiftType: "mid" });
                          setShowApplyTemplate(true);
                        }}
                      >
                        <Copy className="h-3.5 w-3.5 mr-1" /> Apply
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-500 hover:text-red-700"
                        onClick={() => { if (confirm("Delete this template?")) deleteTemplateMut.mutate({ id: tmpl.id }); }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    {(tmpl.positions as any[])?.map((pos: any, i: number) => (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        <Badge variant="outline" className="text-xs">{pos.role}</Badge>
                        <span className="text-muted-foreground">× {pos.count}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Total: {(tmpl.positions as any[])?.reduce((sum: number, p: any) => sum + p.count, 0)} positions
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── Manager Checkout Tab ─── */}
      {tab === "checkout" && (
        <div>
          <div className="mb-4">
            <h3 className="font-semibold text-lg flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-amber-600" /> Manager Checkout Verification
            </h3>
            <p className="text-sm text-muted-foreground">Verify that closing/double shift employees completed their side work before leaving</p>
          </div>

          {checkoutShifts.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <ShieldCheck className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-lg font-medium">No close/double shifts this week</p>
              <p className="text-sm">Checkout verification applies to Close and Double shifts</p>
            </div>
          ) : (
            <div className="space-y-3">
              {checkoutShifts.map((shift: any) => {
                const shiftDate = new Date(shift.shiftDate);
                const typeStyle = getShiftTypeStyle(shift.shiftType);
                return (
                  <div key={shift.id} className="bg-card border rounded-lg p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline">{shift.roleNeeded}</Badge>
                          <Badge className={`text-xs ${typeStyle.color}`}>{typeStyle.label}</Badge>
                          <span className="text-sm font-medium">
                            {shiftDate.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                          </span>
                          <span className="text-sm text-muted-foreground">{shift.startTime}–{shift.endTime}</span>
                        </div>
                        <div className="mt-2 space-y-1">
                          {shift.assignments?.map((a: any) => (
                            <div key={a.id} className="flex items-center gap-2 text-sm">
                              <UserCheck className="h-3.5 w-3.5 text-green-600" />
                              <span>{a.employeeName}</span>
                            </div>
                          ))}
                        </div>
                        {shift.checkoutVerifiedBy && (
                          <p className="text-xs text-green-600 mt-2">
                            Verified by {shift.checkoutVerifiedBy} at {shift.checkoutVerifiedAt ? new Date(shift.checkoutVerifiedAt).toLocaleString() : ""}
                          </p>
                        )}
                      </div>
                      <div>
                        {shift.checkoutStatus === "checked_out" ? (
                          <Badge className="bg-green-100 text-green-700 border-green-300">
                            <Check className="h-3 w-3 mr-1" /> Checked Out
                          </Badge>
                        ) : shift.checkoutStatus === "pending" ? (
                          <Button
                            size="sm"
                            className="bg-green-600 hover:bg-green-700"
                            onClick={() => verifyCheckoutMut.mutate({ shiftId: shift.id, verifiedBy: "Manager" })}
                            disabled={verifyCheckoutMut.isPending}
                          >
                            <ShieldCheck className="h-4 w-4 mr-1" /> Verify Checkout
                          </Button>
                        ) : (
                          <Badge className="bg-gray-100 text-gray-600 border-gray-300">Not Requested</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ─── Upload Tab ─── */}
      {tab === "upload" && (
        <div>
          <div className="bg-card border rounded-lg p-6 mb-4">
            <div className="text-center">
              <FileSpreadsheet className="h-12 w-12 text-amber-600 mx-auto mb-3" />
              <h3 className="font-semibold text-lg mb-2">Upload Schedule CSV/Excel</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Import shifts with employee names — the system will auto-match employees and assign them.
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
                  <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={importCSVShifts} disabled={importCSVMut.isPending}>
                    {importCSVMut.isPending ? "Importing..." : "Import All"}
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
            <p className="text-xs text-muted-foreground mb-2">Column names are case-insensitive. Include an <strong>employee</strong> column to auto-assign:</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="font-mono bg-muted px-1 rounded">employee</span> or <span className="font-mono bg-muted px-1 rounded">name</span></div>
              <div>Employee name (matched to roster)</div>
              <div><span className="font-mono bg-muted px-1 rounded">date</span> or <span className="font-mono bg-muted px-1 rounded">shift_date</span></div>
              <div>Date (YYYY-MM-DD) <span className="text-red-500">*required</span></div>
              <div><span className="font-mono bg-muted px-1 rounded">start</span> or <span className="font-mono bg-muted px-1 rounded">start_time</span></div>
              <div>Start time (HH:MM) <span className="text-red-500">*required</span></div>
              <div><span className="font-mono bg-muted px-1 rounded">end</span> or <span className="font-mono bg-muted px-1 rounded">end_time</span></div>
              <div>End time (HH:MM) <span className="text-red-500">*required</span></div>
              <div><span className="font-mono bg-muted px-1 rounded">role</span> or <span className="font-mono bg-muted px-1 rounded">position</span></div>
              <div>Role (Server, Cook, etc.)</div>
              <div><span className="font-mono bg-muted px-1 rounded">type</span> or <span className="font-mono bg-muted px-1 rounded">shift_type</span></div>
              <div>open, close, mid, double, first_cut</div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Licenses Tab ─── */}
      {tab === "licenses" && (
        <div>
          <div className="mb-4">
            <h3 className="font-semibold text-lg flex items-center gap-2">
              <FileText className="h-5 w-5 text-amber-600" /> Employee License Files
            </h3>
            <p className="text-sm text-muted-foreground">Upload and manage bar licenses, certifications, and other documents</p>
          </div>

          <div className="bg-card border rounded-lg p-4 mb-4">
            <label className="text-sm font-medium mb-1 block">Select Employee</label>
            <Select value={selectedLicenseEmp ? String(selectedLicenseEmp) : "none"} onValueChange={v => setSelectedLicenseEmp(v !== "none" ? Number(v) : null)}>
              <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select employee...</SelectItem>
                {(employees as any[]).map((e: any) => (
                  <SelectItem key={e.id} value={String(e.id)}>{e.firstName} {e.lastName} — {e.role}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedLicenseEmp && (
            <div className="space-y-4">
              <div className="bg-card border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold">Uploaded Files</h4>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-md cursor-pointer transition-colors text-sm">
                    <Camera className="h-4 w-4" />
                    Upload License
                    <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleLicenseUpload} />
                  </label>
                </div>

                {licenseFilesQuery.isLoading ? (
                  <p className="text-sm text-muted-foreground">Loading...</p>
                ) : (licenseFilesQuery.data as any[] || []).length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No license files uploaded yet. Upload a photo or scan of the employee's bar license.</p>
                ) : (
                  <div className="space-y-2">
                    {(licenseFilesQuery.data as any[]).map((file: any) => (
                      <div key={file.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <FileText className="h-5 w-5 text-amber-600" />
                          <div>
                            <p className="text-sm font-medium">{file.fileName || "License File"}</p>
                            <p className="text-xs text-muted-foreground">
                              Uploaded {file.createdAt ? new Date(file.createdAt).toLocaleDateString() : ""}
                              {file.uploadedByName && ` by ${file.uploadedByName}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {file.fileUrl && (
                            <a href={file.fileUrl} target="_blank" rel="noopener noreferrer">
                              <Button size="sm" variant="outline">View</Button>
                            </a>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-500 hover:text-red-700"
                            onClick={() => { if (confirm("Remove this file?")) removeLicenseMut.mutate({ id: file.id }); }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Shift Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Create Shift — {createDate && new Date(createDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={createForm.roleNeeded} onValueChange={v => setCreateForm(f => ({ ...f, roleNeeded: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={createForm.shiftType} onValueChange={v => setCreateForm(f => ({ ...f, shiftType: v }))}>
              <SelectTrigger><SelectValue placeholder="Shift Type" /></SelectTrigger>
              <SelectContent>
                {SHIFT_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Start Time</label>
                <Input type="time" value={createForm.startTime} onChange={e => setCreateForm(f => ({ ...f, startTime: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">End Time</label>
                <Input type="time" value={createForm.endTime} onChange={e => setCreateForm(f => ({ ...f, endTime: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Positions Needed</label>
              <Input type="number" min="1" value={createForm.positionsNeeded} onChange={e => setCreateForm(f => ({ ...f, positionsNeeded: e.target.value }))} />
            </div>
            <Input placeholder="Notes (optional)" value={createForm.notes} onChange={e => setCreateForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleCreate} disabled={createShiftMut.isPending}>
              {createShiftMut.isPending ? "Creating..." : "Create Shift"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Employee Dialog */}
      <Dialog open={!!showAssign} onOpenChange={() => setShowAssign(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Assign Employee to Shift</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={assignEmpId} onValueChange={setAssignEmpId}>
              <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select employee...</SelectItem>
                {(employees as any[]).map((e: any) => {
                  const shift = (shifts as any[]).find((s: any) => s.id === showAssign);
                  const available = shift ? isAvailable(e.id, new Date(shift.shiftDate), shift.startTime, shift.endTime) : true;
                  return (
                    <SelectItem key={e.id} value={String(e.id)}>
                      {e.firstName} {e.lastName} — {e.role}
                      {!available && " ⚠️ Unavailable"}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssign(null)}>Cancel</Button>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleAssign} disabled={assignEmpId === "none" || assignMut.isPending}>
              {assignMut.isPending ? "Assigning..." : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Swap/Drop Request Dialog */}
      <Dialog open={showSwapDialog} onOpenChange={setShowSwapDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Request Shift Swap or Drop</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Your manager will review and approve or deny this request.</p>
            <Textarea
              placeholder="Reason for swap/drop request..."
              value={swapForm.reason}
              onChange={e => setSwapForm(f => ({ ...f, reason: e.target.value }))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSwapDialog(false)}>Cancel</Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700"
              onClick={() => {
                requestSwapMut.mutate({
                  shiftAssignmentId: swapForm.shiftAssignmentId,
                  requestedById: swapForm.requestedById,
                  reason: swapForm.reason || undefined,
                });
                setShowSwapDialog(false);
              }}
              disabled={requestSwapMut.isPending}
            >
              {requestSwapMut.isPending ? "Submitting..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Template Dialog */}
      <Dialog open={showTemplateCreate} onOpenChange={setShowTemplateCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Create Shift Template</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Template Name</label>
              <Input placeholder="e.g., Friday Night" value={templateForm.name} onChange={e => setTemplateForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Positions</label>
              <div className="space-y-2">
                {templateForm.positions.map((pos, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Select value={pos.role} onValueChange={v => {
                      const newPos = [...templateForm.positions];
                      newPos[idx] = { ...newPos[idx], role: v };
                      setTemplateForm(f => ({ ...f, positions: newPos }));
                    }}>
                      <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                      <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                    </Select>
                    <Input
                      type="number"
                      min="1"
                      className="w-20"
                      value={pos.count}
                      onChange={e => {
                        const newPos = [...templateForm.positions];
                        newPos[idx] = { ...newPos[idx], count: parseInt(e.target.value) || 1 };
                        setTemplateForm(f => ({ ...f, positions: newPos }));
                      }}
                    />
                    {templateForm.positions.length > 1 && (
                      <Button size="sm" variant="ghost" className="text-red-500" onClick={() => {
                        setTemplateForm(f => ({ ...f, positions: f.positions.filter((_, i) => i !== idx) }));
                      }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button size="sm" variant="outline" onClick={() => setTemplateForm(f => ({ ...f, positions: [...f.positions, { role: "Server", count: 1 }] }))}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Position
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTemplateCreate(false)}>Cancel</Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700"
              onClick={() => {
                if (!templateForm.name.trim()) { toast.error("Template name required"); return; }
                createTemplateMut.mutate({ restaurantSlug, name: templateForm.name, positions: templateForm.positions });
              }}
              disabled={createTemplateMut.isPending}
            >
              {createTemplateMut.isPending ? "Creating..." : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Apply Template Dialog */}
      <Dialog open={showApplyTemplate} onOpenChange={setShowApplyTemplate}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Apply Template to Date</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground">Date</label>
              <Input type="date" value={applyForm.shiftDate} onChange={e => setApplyForm(f => ({ ...f, shiftDate: e.target.value }))} />
            </div>
            <Select value={applyForm.shiftType} onValueChange={v => setApplyForm(f => ({ ...f, shiftType: v }))}>
              <SelectTrigger><SelectValue placeholder="Shift Type" /></SelectTrigger>
              <SelectContent>
                {SHIFT_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Start Time</label>
                <Input type="time" value={applyForm.startTime} onChange={e => setApplyForm(f => ({ ...f, startTime: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">End Time</label>
                <Input type="time" value={applyForm.endTime} onChange={e => setApplyForm(f => ({ ...f, endTime: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApplyTemplate(false)}>Cancel</Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700"
              onClick={() => {
                if (!applyForm.shiftDate) { toast.error("Select a date"); return; }
                applyTemplateMut.mutate({ restaurantSlug, ...applyForm });
              }}
              disabled={applyTemplateMut.isPending}
            >
              {applyTemplateMut.isPending ? "Applying..." : "Apply Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
