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
  Upload, FileSpreadsheet, Check, X as XIcon
} from "lucide-react";
import { toast } from "sonner";

const ROLES = ["Server", "Bartender", "Cook", "Host", "Manager", "Busser", "Floor Manager"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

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

type TabType = "schedule" | "open" | "swaps" | "availability" | "upload";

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

  const createShiftMut = trpc.employees.createShift.useMutation({ onSuccess: () => { refetchShifts(); setShowCreate(false); } });
  const deleteShiftMut = trpc.employees.deleteShift.useMutation({ onSuccess: () => refetchShifts() });
  const assignMut = trpc.employees.assignShift.useMutation({ onSuccess: () => refetchShifts() });
  const claimMut = trpc.employees.claimShift.useMutation({ onSuccess: () => { refetchShifts(); toast.success("Shift claimed!"); } });
  const removeAssignMut = trpc.employees.removeAssignment.useMutation({ onSuccess: () => refetchShifts() });
  const setAvailMut = trpc.employees.setAvailability.useMutation({ onSuccess: () => { refetchAvail(); toast.success("Availability saved"); } });
  const requestSwapMut = trpc.employees.requestSwap.useMutation({ onSuccess: () => { refetchSwaps(); toast.success("Swap request submitted"); } });
  const resolveSwapMut = trpc.employees.resolveSwap.useMutation({ onSuccess: () => { refetchSwaps(); refetchShifts(); toast.success("Swap request resolved"); } });

  const [tab, setTab] = useState<TabType>("schedule");
  const [showCreate, setShowCreate] = useState(false);
  const [createDate, setCreateDate] = useState("");
  const [createForm, setCreateForm] = useState({ startTime: "09:00", endTime: "17:00", roleNeeded: "Server", positionsNeeded: "1", notes: "" });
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
  }, [shifts, today]);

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

  const importCSVShifts = async () => {
    if (!csvData) return;
    let created = 0;
    let skipped = 0;
    for (const row of csvData) {
      const date = row["date"] || row["shift_date"] || row["shiftdate"] || "";
      const start = row["start"] || row["start_time"] || row["starttime"] || row["from"] || "";
      const end = row["end"] || row["end_time"] || row["endtime"] || row["to"] || "";
      const role = row["role"] || row["position"] || row["role_needed"] || "Server";
      const positions = parseInt(row["positions"] || row["positions_needed"] || row["count"] || "1");
      const notes = row["notes"] || "";
      if (!date || !start || !end) { skipped++; continue; }
      try {
        await createShiftMut.mutateAsync({
          restaurantSlug,
          shiftDate: date,
          startTime: start,
          endTime: end,
          roleNeeded: role,
          positionsNeeded: positions || 1,
          isOpen: true,
          notes: notes || undefined,
        });
        created++;
      } catch { skipped++; }
    }
    toast.success(`Created ${created} shifts${skipped > 0 ? ` (${skipped} skipped)` : ""}`);
    setCsvData(null);
    setCsvFileName("");
    refetchShifts();
  };

  const tabItems: { key: TabType; label: string }[] = [
    { key: "schedule", label: "Weekly Schedule" },
    { key: "open", label: `Open Shifts${openShifts.length > 0 ? ` (${openShifts.length})` : ""}` },
    { key: "swaps", label: `Swap Requests${(swapRequests as any[]).length > 0 ? ` (${(swapRequests as any[]).length})` : ""}` },
    { key: "availability", label: "Availability" },
    { key: "upload", label: "Upload" },
  ];

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Calendar className="h-6 w-6 text-amber-600" /> Shift Schedule
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Manage shifts, claim open shifts, and set availability</p>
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

      {/* ─── Weekly Schedule Tab (Manager view) ─── */}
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
                    {dayShifts.map((shift: any) => (
                      <div key={shift.id} className="bg-muted/50 rounded-md p-2 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className="text-[10px] px-1.5">{shift.roleNeeded}</Badge>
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
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-green-500" /> Filled</span>
            <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-amber-500" /> Open</span>
            <span className="flex items-center gap-1"><AlertTriangle className="h-3 w-3 text-red-500" /> Conflict</span>
          </div>
        </div>
      )}

      {/* ─── Open Shifts Tab (Employee claiming) ─── */}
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
                return (
                  <div key={shift.id} className="bg-card border rounded-lg p-4 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline">{shift.roleNeeded}</Badge>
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
                      {shift.notes && <p className="text-xs text-muted-foreground mt-1">{shift.notes}</p>}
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
                      return (
                        <div key={shift.id} className="bg-card border rounded-lg p-3 flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">{shift.roleNeeded}</Badge>
                              <span className="text-sm font-medium">
                                {new Date(shift.shiftDate).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                              </span>
                              <span className="text-sm text-muted-foreground">{shift.startTime} – {shift.endTime}</span>
                            </div>
                            <Badge className="mt-1 text-xs" variant="secondary">{myAssignment?.status || "assigned"}</Badge>
                          </div>
                          {myAssignment && myAssignment.status !== "swap_requested" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSwapForm({ shiftAssignmentId: myAssignment.id, requestedById: Number(claimEmpId), reason: "" });
                                setShowSwapDialog(true);
                              }}
                            >
                              <ArrowLeftRight className="h-3.5 w-3.5 mr-1" /> Request Swap/Drop
                            </Button>
                          )}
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

      {/* ─── Swap Requests Tab (Manager approval) ─── */}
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
                        <Input
                          type="time"
                          value={availData[idx]?.start ?? "09:00"}
                          onChange={e => setAvailData(d => ({ ...d, [idx]: { ...d[idx], start: e.target.value } }))}
                          className="w-28 h-8 text-sm"
                        />
                        <span className="text-muted-foreground text-sm">to</span>
                        <Input
                          type="time"
                          value={availData[idx]?.end ?? "22:00"}
                          onChange={e => setAvailData(d => ({ ...d, [idx]: { ...d[idx], end: e.target.value } }))}
                          className="w-28 h-8 text-sm"
                        />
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

      {/* ─── Upload Tab ─── */}
      {tab === "upload" && (
        <div>
          <div className="bg-card border rounded-lg p-6 mb-4">
            <div className="text-center">
              <FileSpreadsheet className="h-12 w-12 text-amber-600 mx-auto mb-3" />
              <h3 className="font-semibold text-lg mb-2">Upload Schedule CSV</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Bulk-import shifts from a CSV file. Each row creates one shift.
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
                  <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={importCSVShifts} disabled={createShiftMut.isPending}>
                    {createShiftMut.isPending ? "Importing..." : "Import All"}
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
            <p className="text-xs text-muted-foreground mb-2">Column names are case-insensitive:</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="font-mono bg-muted px-1 rounded">date</span> or <span className="font-mono bg-muted px-1 rounded">shift_date</span></div>
              <div>Date (YYYY-MM-DD) <span className="text-red-500">*required</span></div>
              <div><span className="font-mono bg-muted px-1 rounded">start</span> or <span className="font-mono bg-muted px-1 rounded">start_time</span></div>
              <div>Start time (HH:MM) <span className="text-red-500">*required</span></div>
              <div><span className="font-mono bg-muted px-1 rounded">end</span> or <span className="font-mono bg-muted px-1 rounded">end_time</span></div>
              <div>End time (HH:MM) <span className="text-red-500">*required</span></div>
              <div><span className="font-mono bg-muted px-1 rounded">role</span> or <span className="font-mono bg-muted px-1 rounded">position</span></div>
              <div>Role (Server, Cook, etc.) Default: Server</div>
              <div><span className="font-mono bg-muted px-1 rounded">positions</span> or <span className="font-mono bg-muted px-1 rounded">count</span></div>
              <div>Number of positions. Default: 1</div>
              <div><span className="font-mono bg-muted px-1 rounded">notes</span></div>
              <div>Optional notes</div>
            </div>
          </div>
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
    </div>
  );
}
