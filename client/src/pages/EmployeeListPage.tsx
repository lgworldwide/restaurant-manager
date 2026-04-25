import { useState, useMemo, useEffect } from "react";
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
  UserPlus, Search, Phone, Shield, ShieldAlert, ShieldCheck,
  BookOpen, ChevronRight, AlertTriangle, CheckCircle2, XCircle,
  Users, HeartPulse, Plus, X as XIcon, Stethoscope
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";

const ROLES = ["Server", "Bartender", "Cook", "Host", "Manager", "Busser", "Floor Manager"];

function tenure(hireDate: string | Date | null): string {
  if (!hireDate) return "—";
  const d = new Date(hireDate);
  const now = new Date();
  const months = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m} month${m !== 1 ? "s" : ""}`;
  return `${y} yr${y !== 1 ? "s" : ""}, ${m} mo`;
}

function credStatus(exp: string | Date | null): "valid" | "expiring" | "expired" {
  if (!exp) return "valid";
  const d = new Date(exp);
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  if (diff < 0) return "expired";
  if (diff < 30 * 24 * 60 * 60 * 1000) return "expiring";
  return "valid";
}

export default function EmployeeListPage() {
  const params = useParams<{ restaurant: string }>();
  const restaurantSlug = params.restaurant ?? "tipsy-taco";
  const { user } = useAuth();

  const { data: employees = [], refetch, isLoading } = trpc.employees.list.useQuery({ restaurantSlug });
  const createMut = trpc.employees.create.useMutation({ onSuccess: () => { refetch(); setShowAdd(false); } });
  const updateMut = trpc.employees.update.useMutation({ onSuccess: () => refetch() });
  const deleteMut = trpc.employees.delete.useMutation({ onSuccess: () => refetch() });

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [selectedEmp, setSelectedEmp] = useState<number | null>(null);

  // Add form state
  const [form, setForm] = useState({ firstName: "", lastName: "", hireDate: "", role: "Server", phone: "", emergencyContactName: "", emergencyContactPhone: "" });

  const filtered = useMemo(() => {
    let list = employees as any[];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((e: any) => `${e.firstName} ${e.lastName}`.toLowerCase().includes(q) || e.role?.toLowerCase().includes(q));
    }
    if (roleFilter !== "all") list = list.filter((e: any) => e.role === roleFilter);
    return list;
  }, [employees, search, roleFilter]);

  if (selectedEmp) {
    return <EmployeeDetail empId={selectedEmp} restaurantSlug={restaurantSlug} onBack={() => setSelectedEmp(null)} />;
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Users className="h-6 w-6 text-amber-600" /> Employees</h1>
          <p className="text-muted-foreground text-sm mt-1">{filtered.length} active team member{filtered.length !== 1 ? "s" : ""}</p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="bg-amber-600 hover:bg-amber-700">
          <UserPlus className="h-4 w-4 mr-2" /> Add Employee
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search employees..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="All Roles" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            {ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Employee Cards */}
      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-lg font-medium">No employees yet</p>
          <p className="text-sm">Add your first team member to get started</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((emp: any) => (
            <button
              key={emp.id}
              onClick={() => setSelectedEmp(emp.id)}
              className="w-full text-left bg-card border rounded-lg p-4 hover:bg-accent/50 transition-colors flex items-center gap-4"
            >
              <div className="h-12 w-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-700 font-bold text-lg shrink-0">
                {emp.firstName?.[0]}{emp.lastName?.[0]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold">{emp.firstName} {emp.lastName}</span>
                  <Badge variant="outline" className="text-xs">{emp.role}</Badge>
                </div>
                <div className="text-sm text-muted-foreground flex items-center gap-3 mt-0.5">
                  <span>{tenure(emp.hireDate)}</span>
                  {emp.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{emp.phone}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {emp.handbookAgreed ? (
                  <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 text-xs"><BookOpen className="h-3 w-3 mr-1" />Handbook</Badge>
                ) : (
                  <Badge variant="outline" className="text-xs text-muted-foreground"><BookOpen className="h-3 w-3 mr-1" />No Handbook</Badge>
                )}
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Add Employee Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Employee</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input placeholder="First Name" value={form.firstName} onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} />
              <Input placeholder="Last Name" value={form.lastName} onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} />
            </div>
            <Select value={form.role} onValueChange={v => setForm(f => ({ ...f, role: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
            </Select>
            <Input type="date" value={form.hireDate} onChange={e => setForm(f => ({ ...f, hireDate: e.target.value }))} />
            <Input placeholder="Phone" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            <Input placeholder="Emergency Contact Name" value={form.emergencyContactName} onChange={e => setForm(f => ({ ...f, emergencyContactName: e.target.value }))} />
            <Input placeholder="Emergency Contact Phone" value={form.emergencyContactPhone} onChange={e => setForm(f => ({ ...f, emergencyContactPhone: e.target.value }))} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700"
              disabled={!form.firstName || !form.lastName || !form.hireDate || createMut.isPending}
              onClick={() => createMut.mutate({ ...form, restaurantSlug })}
            >
              {createMut.isPending ? "Adding..." : "Add Employee"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Employee Detail View ────────────────────────────────────────────
function EmployeeDetail({ empId, restaurantSlug, onBack }: { empId: number; restaurantSlug: string; onBack: () => void }) {
  const { data: emp, refetch: refetchEmp } = trpc.employees.getById.useQuery({ id: empId });
  const { data: creds = [], refetch: refetchCreds } = trpc.employees.listCredentials.useQuery({ employeeId: empId });
  const { data: evals = [] } = trpc.employees.listEvaluations.useQuery({ employeeId: empId });
  const { data: hs, refetch: refetchHs } = trpc.employees.getHealthSafety.useQuery({ employeeId: empId });
  const updateMut = trpc.employees.update.useMutation({ onSuccess: () => refetchEmp() });
  const createCredMut = trpc.employees.createCredential.useMutation({ onSuccess: () => { refetchCreds(); setShowAddCred(false); } });
  const deleteCredMut = trpc.employees.deleteCredential.useMutation({ onSuccess: () => refetchCreds() });
  const deleteMut = trpc.employees.delete.useMutation({ onSuccess: () => onBack() });
  const upsertHsMut = trpc.employees.upsertHealthSafety.useMutation({ onSuccess: () => { refetchHs(); setHsEditing(false); } });

  const [editing, setEditing] = useState(false);
  const [showAddCred, setShowAddCred] = useState(false);
  const [credForm, setCredForm] = useState({ type: "bar_license", credentialName: "Bar License", expirationDate: "", issuedDate: "" });
  const [editForm, setEditForm] = useState<any>(null);

  // Health & Safety state
  const [hsEditing, setHsEditing] = useState(false);
  const [hsForm, setHsForm] = useState({
    allergies: [] as string[],
    healthConditions: [] as string[],
    doctorName: "",
    doctorPhone: "",
    insuranceProvider: "",
    policyNumber: "",
    groupNumber: "",
  });
  const [allergyInput, setAllergyInput] = useState("");
  const [conditionInput, setConditionInput] = useState("");

  // Sync hs data into form when editing starts
  useEffect(() => {
    if (hsEditing) {
      setHsForm({
        allergies: Array.isArray(hs?.allergies) ? (hs.allergies as string[]) : [],
        healthConditions: Array.isArray(hs?.healthConditions) ? (hs.healthConditions as string[]) : [],
        doctorName: hs?.doctorName ?? "",
        doctorPhone: hs?.doctorPhone ?? "",
        insuranceProvider: hs?.insuranceProvider ?? "",
        policyNumber: hs?.policyNumber ?? "",
        groupNumber: hs?.groupNumber ?? "",
      });
      setAllergyInput("");
      setConditionInput("");
    }
  }, [hsEditing]);

  if (!emp) return <div className="p-6 text-center text-muted-foreground">Loading...</div>;

  const startEdit = () => {
    setEditForm({
      firstName: emp.firstName, lastName: emp.lastName, role: emp.role,
      hireDate: emp.hireDate ? new Date(emp.hireDate).toISOString().split("T")[0] : "",
      phone: emp.phone || "", emergencyContactName: emp.emergencyContactName || "",
      emergencyContactPhone: emp.emergencyContactPhone || "",
    });
    setEditing(true);
  };

  const saveEdit = () => {
    updateMut.mutate({ id: empId, ...editForm });
    setEditing(false);
  };

  const latestScore = (evals as any[])[0]?.totalScore ?? null;

  const addAllergyTag = () => {
    const val = allergyInput.trim();
    if (val && !hsForm.allergies.includes(val)) {
      setHsForm(f => ({ ...f, allergies: [...f.allergies, val] }));
    }
    setAllergyInput("");
  };

  const addConditionTag = () => {
    const val = conditionInput.trim();
    if (val && !hsForm.healthConditions.includes(val)) {
      setHsForm(f => ({ ...f, healthConditions: [...f.healthConditions, val] }));
    }
    setConditionInput("");
  };

  const hsAllergies = Array.isArray(hs?.allergies) ? (hs.allergies as string[]) : [];
  const hsConditions = Array.isArray(hs?.healthConditions) ? (hs.healthConditions as string[]) : [];
  const hasHsData = hsAllergies.length > 0 || hsConditions.length > 0 || hs?.doctorName || hs?.insuranceProvider;

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      <button onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground mb-4 flex items-center gap-1">
        ← Back to Employees
      </button>

      {/* Profile Header */}
      <div className="bg-card border rounded-lg p-6 mb-4">
        <div className="flex items-start gap-4">
          <div className="h-16 w-16 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-700 font-bold text-2xl shrink-0">
            {emp.firstName?.[0]}{emp.lastName?.[0]}
          </div>
          <div className="flex-1">
            {editing ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Input value={editForm.firstName} onChange={e => setEditForm((f: any) => ({ ...f, firstName: e.target.value }))} placeholder="First Name" />
                  <Input value={editForm.lastName} onChange={e => setEditForm((f: any) => ({ ...f, lastName: e.target.value }))} placeholder="Last Name" />
                </div>
                <Select value={editForm.role} onValueChange={v => setEditForm((f: any) => ({ ...f, role: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                </Select>
                <Input type="date" value={editForm.hireDate} onChange={e => setEditForm((f: any) => ({ ...f, hireDate: e.target.value }))} />
                <Input placeholder="Phone" value={editForm.phone} onChange={e => setEditForm((f: any) => ({ ...f, phone: e.target.value }))} />
                <Input placeholder="Emergency Contact Name" value={editForm.emergencyContactName} onChange={e => setEditForm((f: any) => ({ ...f, emergencyContactName: e.target.value }))} />
                <Input placeholder="Emergency Contact Phone" value={editForm.emergencyContactPhone} onChange={e => setEditForm((f: any) => ({ ...f, emergencyContactPhone: e.target.value }))} />
                <div className="flex gap-2">
                  <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={saveEdit}>Save</Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-bold">{emp.firstName} {emp.lastName}</h2>
                  <Badge variant="outline">{emp.role}</Badge>
                  {latestScore !== null && (
                    <Badge className={latestScore >= 80 ? "bg-green-100 text-green-700" : latestScore >= 60 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}>
                      {latestScore}/100
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-1">Hired {emp.hireDate ? new Date(emp.hireDate).toLocaleDateString() : "—"} · {tenure(emp.hireDate)}</p>
                {emp.phone && <p className="text-sm mt-1 flex items-center gap-1"><Phone className="h-3 w-3" />{emp.phone}</p>}
                {emp.emergencyContactName && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Emergency: {emp.emergencyContactName} {emp.emergencyContactPhone ? `(${emp.emergencyContactPhone})` : ""}
                  </p>
                )}
                <div className="flex gap-2 mt-3">
                  <Button size="sm" variant="outline" onClick={startEdit}>Edit Profile</Button>
                  <Button size="sm" variant="outline" className="text-red-600 hover:text-red-700" onClick={() => { if (confirm("Deactivate this employee?")) deleteMut.mutate({ id: empId }); }}>Deactivate</Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Handbook Agreement */}
      <div className="bg-card border rounded-lg p-4 mb-4">
        <h3 className="font-semibold flex items-center gap-2 mb-3"><BookOpen className="h-4 w-4 text-amber-600" /> Employee Handbook</h3>
        <div className="flex items-center justify-between">
          <div>
            {emp.handbookAgreed ? (
              <div className="flex items-center gap-2 text-green-600">
                <CheckCircle2 className="h-5 w-5" />
                <span className="font-medium">Signed</span>
                {emp.handbookSignedDate && <span className="text-sm text-muted-foreground">on {new Date(emp.handbookSignedDate).toLocaleDateString()}</span>}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-muted-foreground">
                <XCircle className="h-5 w-5" />
                <span>Not yet signed</span>
              </div>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => updateMut.mutate({
              id: empId,
              handbookAgreed: !emp.handbookAgreed,
              handbookSignedDate: !emp.handbookAgreed ? new Date().toISOString() : undefined,
            })}
          >
            {emp.handbookAgreed ? "Revoke" : "Mark as Signed"}
          </Button>
        </div>
      </div>

      {/* Credentials */}
      <div className="bg-card border rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold flex items-center gap-2"><Shield className="h-4 w-4 text-amber-600" /> Credentials & Certifications</h3>
          <Button size="sm" variant="outline" onClick={() => setShowAddCred(true)}>+ Add</Button>
        </div>
        {(creds as any[]).length === 0 ? (
          <p className="text-sm text-muted-foreground">No credentials on file</p>
        ) : (
          <div className="space-y-2">
            {(creds as any[]).map((c: any) => {
              const st = credStatus(c.expirationDate);
              return (
                <div key={c.id} className="flex items-center justify-between p-3 rounded-md bg-muted/50">
                  <div className="flex items-center gap-3">
                    {st === "valid" && <ShieldCheck className="h-5 w-5 text-green-600" />}
                    {st === "expiring" && <ShieldAlert className="h-5 w-5 text-yellow-600" />}
                    {st === "expired" && <AlertTriangle className="h-5 w-5 text-red-600" />}
                    <div>
                      <p className="font-medium text-sm">{c.credentialName}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.expirationDate ? `Expires ${new Date(c.expirationDate).toLocaleDateString()}` : "No expiration"}
                        {st === "expired" && <span className="text-red-600 font-medium ml-2">EXPIRED</span>}
                        {st === "expiring" && <span className="text-yellow-600 font-medium ml-2">EXPIRING SOON</span>}
                      </p>
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" className="text-red-500 h-8" onClick={() => deleteCredMut.mutate({ id: c.id })}>Remove</Button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Health & Safety ─────────────────────────────────────────── */}
      <div className="bg-card border rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-rose-500" /> Health &amp; Safety
          </h3>
          {!hsEditing && (
            <Button size="sm" variant="outline" onClick={() => setHsEditing(true)}>
              {hasHsData ? "Edit" : "+ Add Info"}
            </Button>
          )}
        </div>

        {hsEditing ? (
          <div className="space-y-5">
            {/* Allergies */}
            <div>
              <label className="text-sm font-medium mb-1.5 block">Allergies</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {hsForm.allergies.map(a => (
                  <span key={a} className="inline-flex items-center gap-1 bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 text-xs px-2 py-1 rounded-full">
                    {a}
                    <button onClick={() => setHsForm(f => ({ ...f, allergies: f.allergies.filter(x => x !== a) }))} className="hover:opacity-70">
                      <XIcon className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Peanuts, Penicillin, Pollen"
                  value={allergyInput}
                  onChange={e => setAllergyInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addAllergyTag(); } }}
                  className="text-sm"
                />
                <Button size="sm" variant="outline" onClick={addAllergyTag}><Plus className="h-4 w-4" /></Button>
              </div>
            </div>

            {/* Health Conditions */}
            <div>
              <label className="text-sm font-medium mb-1.5 block">Health Conditions</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {hsForm.healthConditions.map(c => (
                  <span key={c} className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-xs px-2 py-1 rounded-full">
                    {c}
                    <button onClick={() => setHsForm(f => ({ ...f, healthConditions: f.healthConditions.filter(x => x !== c) }))} className="hover:opacity-70">
                      <XIcon className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Diabetes, Asthma, Epilepsy"
                  value={conditionInput}
                  onChange={e => setConditionInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addConditionTag(); } }}
                  className="text-sm"
                />
                <Button size="sm" variant="outline" onClick={addConditionTag}><Plus className="h-4 w-4" /></Button>
              </div>
            </div>

            {/* Doctor Info */}
            <div>
              <label className="text-sm font-medium mb-1.5 block flex items-center gap-1.5">
                <Stethoscope className="h-3.5 w-3.5" /> Doctor Information
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input placeholder="Doctor's Name" value={hsForm.doctorName} onChange={e => setHsForm(f => ({ ...f, doctorName: e.target.value }))} className="text-sm" />
                <Input placeholder="Doctor's Phone" value={hsForm.doctorPhone} onChange={e => setHsForm(f => ({ ...f, doctorPhone: e.target.value }))} className="text-sm" type="tel" />
              </div>
            </div>

            {/* Insurance Info */}
            <div>
              <label className="text-sm font-medium mb-1.5 block">Insurance Information</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input placeholder="Insurance Provider" value={hsForm.insuranceProvider} onChange={e => setHsForm(f => ({ ...f, insuranceProvider: e.target.value }))} className="text-sm" />
                <Input placeholder="Policy Number" value={hsForm.policyNumber} onChange={e => setHsForm(f => ({ ...f, policyNumber: e.target.value }))} className="text-sm" />
                <Input placeholder="Group Number" value={hsForm.groupNumber} onChange={e => setHsForm(f => ({ ...f, groupNumber: e.target.value }))} className="text-sm" />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                className="bg-rose-600 hover:bg-rose-700"
                disabled={upsertHsMut.isPending}
                onClick={() => upsertHsMut.mutate({ employeeId: empId, ...hsForm })}
              >
                {upsertHsMut.isPending ? "Saving..." : "Save Health & Safety"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setHsEditing(false)}>Cancel</Button>
            </div>
          </div>
        ) : hasHsData ? (
          <div className="space-y-4">
            {hsAllergies.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Allergies</p>
                <div className="flex flex-wrap gap-1.5">
                  {hsAllergies.map(a => (
                    <span key={a} className="bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 text-xs px-2.5 py-1 rounded-full font-medium">{a}</span>
                  ))}
                </div>
              </div>
            )}
            {hsConditions.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Health Conditions</p>
                <div className="flex flex-wrap gap-1.5">
                  {hsConditions.map(c => (
                    <span key={c} className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-xs px-2.5 py-1 rounded-full font-medium">{c}</span>
                  ))}
                </div>
              </div>
            )}
            {(hs?.doctorName || hs?.doctorPhone) && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Doctor</p>
                <p className="text-sm">{hs.doctorName}{hs.doctorPhone ? ` · ${hs.doctorPhone}` : ""}</p>
              </div>
            )}
            {(hs?.insuranceProvider || hs?.policyNumber) && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Insurance</p>
                <p className="text-sm">
                  {hs.insuranceProvider}
                  {hs.policyNumber ? ` · Policy: ${hs.policyNumber}` : ""}
                  {hs.groupNumber ? ` · Group: ${hs.groupNumber}` : ""}
                </p>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No health &amp; safety info on file. Tap &quot;+ Add Info&quot; to add allergies, health conditions, doctor, and insurance details.</p>
        )}
      </div>

      {/* Evaluation Summary */}
      <div className="bg-card border rounded-lg p-4">
        <h3 className="font-semibold flex items-center gap-2 mb-3">📊 Performance History</h3>
        {(evals as any[]).length === 0 ? (
          <p className="text-sm text-muted-foreground">No evaluations yet — go to Performance Checklist to create one</p>
        ) : (
          <div className="space-y-2">
            {(evals as any[]).slice(0, 5).map((ev: any) => (
              <div key={ev.id} className="flex items-center justify-between p-3 rounded-md bg-muted/50">
                <div>
                  <p className="font-medium text-sm">{new Date(ev.evaluationDate).toLocaleDateString()}</p>
                  <p className="text-xs text-muted-foreground">by {ev.evaluatorName}</p>
                </div>
                <div className={`text-lg font-bold ${ev.totalScore >= 80 ? "text-green-600" : ev.totalScore >= 60 ? "text-yellow-600" : "text-red-600"}`}>
                  {ev.totalScore}/100
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Credential Dialog */}
      <Dialog open={showAddCred} onOpenChange={setShowAddCred}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Add Credential</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={credForm.type} onValueChange={v => {
              const names: Record<string, string> = { bar_license: "Bar License", food_handler: "Food Handler Certification", custom: "Custom" };
              setCredForm(f => ({ ...f, type: v, credentialName: names[v] || v }));
            }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="bar_license">Bar License</SelectItem>
                <SelectItem value="food_handler">Food Handler Certification</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
            {credForm.type === "custom" && (
              <Input placeholder="Credential Name" value={credForm.credentialName} onChange={e => setCredForm(f => ({ ...f, credentialName: e.target.value }))} />
            )}
            <div>
              <label className="text-sm text-muted-foreground">Issued Date</label>
              <Input type="date" value={credForm.issuedDate} onChange={e => setCredForm(f => ({ ...f, issuedDate: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm text-muted-foreground">Expiration Date</label>
              <Input type="date" value={credForm.expirationDate} onChange={e => setCredForm(f => ({ ...f, expirationDate: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddCred(false)}>Cancel</Button>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={() => createCredMut.mutate({ employeeId: empId, ...credForm })}>
              Add Credential
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
