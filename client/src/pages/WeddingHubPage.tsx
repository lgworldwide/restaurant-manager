import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Heart, Calendar, Users, DollarSign, MapPin, Phone, Mail,
  Plus, Edit, Trash2, ChevronRight, ArrowLeft, Upload, FileText,
  Image, AlertTriangle, CheckCircle2, Clock, User,
} from "lucide-react";

const PIPELINE_STAGES = [
  { value: "inquiry", label: "Inquiry", color: "bg-blue-100 text-blue-700" },
  { value: "consultation", label: "Consultation", color: "bg-purple-100 text-purple-700" },
  { value: "proposal", label: "Proposal", color: "bg-indigo-100 text-indigo-700" },
  { value: "contract", label: "Contract", color: "bg-amber-100 text-amber-700" },
  { value: "planning", label: "Planning", color: "bg-cyan-100 text-cyan-700" },
  { value: "event_day", label: "Event Day", color: "bg-green-100 text-green-700" },
  { value: "follow_up", label: "Follow Up", color: "bg-gray-100 text-gray-700" },
];

const PAYMENT_STATUSES = [
  { value: "pending", label: "Pending", color: "bg-gray-100 text-gray-700" },
  { value: "deposit_paid", label: "Deposit Paid", color: "bg-blue-100 text-blue-700" },
  { value: "balance_due", label: "Balance Due", color: "bg-amber-100 text-amber-700" },
  { value: "fully_paid", label: "Fully Paid", color: "bg-green-100 text-green-700" },
  { value: "overdue", label: "Overdue", color: "bg-red-100 text-red-700" },
];

export default function WeddingHubPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "sangrias";
  const { user } = useAuth();
  const [tab, setTab] = useState("pipeline");
  const [selectedWedding, setSelectedWedding] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [form, setForm] = useState<any>({});

  const weddingList = trpc.weddings.list.useQuery({ restaurantSlug: slug });
  const pipeline = trpc.weddings.getPipelineSummary.useQuery({ restaurantSlug: slug });
  const detail = trpc.weddings.getById.useQuery({ id: selectedWedding! }, { enabled: !!selectedWedding });

  const createMut = trpc.weddings.create.useMutation({
    onSuccess: () => { toast.success("Wedding added!"); setShowCreate(false); setForm({}); weddingList.refetch(); pipeline.refetch(); },
    onError: (e: any) => toast.error(e.message),
  });
  const updateMut = trpc.weddings.update.useMutation({
    onSuccess: () => { toast.success("Wedding updated"); setShowEdit(false); detail.refetch(); weddingList.refetch(); pipeline.refetch(); },
    onError: (e: any) => toast.error(e.message),
  });
  const deleteMut = trpc.weddings.delete.useMutation({
    onSuccess: () => { toast.success("Wedding removed"); setSelectedWedding(null); weddingList.refetch(); pipeline.refetch(); },
  });
  const removeStaffMut = trpc.weddings.removeStaff.useMutation({
    onSuccess: () => { toast.success("Staff removed"); detail.refetch(); },
  });

  // Detail view
  if (selectedWedding && detail.data) {
    const w = detail.data;
    const stageInfo = PIPELINE_STAGES.find(s => s.value === w.pipelineStage);
    const payInfo = PAYMENT_STATUSES.find(p => p.value === w.paymentStatus);
    return (
      <div className="container max-w-4xl py-6 space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setSelectedWedding(null)}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
          <h1 className="text-xl font-bold flex-1">
            {w.brideName && w.groomName ? `${w.brideName} & ${w.groomName}` : w.brideName || w.groomName || "Wedding"}
          </h1>
          <Button variant="outline" size="sm" onClick={() => { setForm({ ...w, weddingDate: new Date(w.weddingDate).toISOString().split("T")[0] }); setShowEdit(true); }}>
            <Edit className="w-4 h-4 mr-1" /> Edit
          </Button>
          <Button variant="outline" size="sm" className="text-red-600" onClick={() => { if (confirm("Delete this wedding?")) deleteMut.mutate({ id: w.id }); }}>
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Event Details</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span>{new Date(w.weddingDate).toLocaleDateString()}</span></div>
              {w.weddingTime && <div className="flex justify-between"><span className="text-muted-foreground">Time</span><span>{w.weddingTime}</span></div>}
              {w.guestCount && <div className="flex justify-between"><span className="text-muted-foreground">Guests</span><span>{w.guestCount}</span></div>}
              <div className="flex justify-between"><span className="text-muted-foreground">Stage</span><Badge className={stageInfo?.color}>{stageInfo?.label}</Badge></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Payment</span><Badge className={payInfo?.color}>{payInfo?.label}</Badge></div>
              {w.totalAmount && <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span>${Number(w.totalAmount).toLocaleString()}</span></div>}
              {w.depositAmount && <div className="flex justify-between"><span className="text-muted-foreground">Deposit</span><span>${Number(w.depositAmount).toLocaleString()}</span></div>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Contact Info</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {w.contactName && <div className="flex items-center gap-2"><User className="w-4 h-4 text-muted-foreground" />{w.contactName}</div>}
              {w.contactPhone && <div className="flex items-center gap-2"><Phone className="w-4 h-4 text-muted-foreground" />{w.contactPhone}</div>}
              {w.contactEmail && <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-muted-foreground" />{w.contactEmail}</div>}
              {w.venueName && (
                <>
                  <div className="border-t pt-2 mt-2 font-medium">Venue</div>
                  <div className="flex items-center gap-2"><MapPin className="w-4 h-4 text-muted-foreground" />{w.venueName}</div>
                  {w.venueContactName && <div className="text-muted-foreground ml-6">{w.venueContactName}</div>}
                  {w.venuePhone && <div className="flex items-center gap-2 ml-6"><Phone className="w-3 h-3" />{w.venuePhone}</div>}
                  {w.venueAddress && <div className="text-muted-foreground ml-6 text-xs">{w.venueAddress}</div>}
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {(w.menuDetails || w.allergies || w.specialRequests) && (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Menu & Special Requests</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {w.menuDetails && <div><span className="font-medium">Menu:</span> <span className="text-muted-foreground">{w.menuDetails}</span></div>}
              {w.allergies && <div><span className="font-medium text-red-600">Allergies:</span> <span className="text-muted-foreground">{w.allergies}</span></div>}
              {w.specialRequests && <div><span className="font-medium">Special Requests:</span> <span className="text-muted-foreground">{w.specialRequests}</span></div>}
            </CardContent>
          </Card>
        )}

        {w.notes && (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Notes</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground">{w.notes}</CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Staff Assignments ({w.staff.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {w.staff.length === 0 ? (
              <p className="text-sm text-muted-foreground">No staff assigned yet.</p>
            ) : (
              <div className="space-y-2">
                {w.staff.map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between text-sm">
                    <div><span className="font-medium">Employee #{s.employeeId}</span> {s.role && <Badge variant="outline" className="ml-2 text-xs">{s.role}</Badge>}</div>
                    <Button variant="ghost" size="sm" onClick={() => removeStaffMut.mutate({ id: s.id })}><Trash2 className="w-3 h-3" /></Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Files ({w.files.length})</CardTitle></CardHeader>
          <CardContent>
            {w.files.length === 0 ? (
              <p className="text-sm text-muted-foreground">No files uploaded yet.</p>
            ) : (
              <div className="space-y-2">
                {w.files.map((f: any) => (
                  <div key={f.id} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      {f.fileType === "photo" ? <Image className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                      <a href={f.fileUrl} target="_blank" rel="noopener" className="text-blue-600 hover:underline">{f.fileName || "File"}</a>
                      <Badge variant="outline" className="text-xs">{f.fileType}</Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">{new Date(f.createdAt).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick stage update */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Update Pipeline Stage</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {PIPELINE_STAGES.map(s => (
              <Button
                key={s.value}
                variant={w.pipelineStage === s.value ? "default" : "outline"}
                size="sm"
                onClick={() => updateMut.mutate({ id: w.id, pipelineStage: s.value })}
                disabled={updateMut.isPending}
              >
                {s.label}
              </Button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Update Payment Status</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {PAYMENT_STATUSES.map(p => (
              <Button
                key={p.value}
                variant={w.paymentStatus === p.value ? "default" : "outline"}
                size="sm"
                onClick={() => updateMut.mutate({ id: w.id, paymentStatus: p.value })}
                disabled={updateMut.isPending}
              >
                {p.label}
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Main list view
  return (
    <div className="container py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Heart className="w-6 h-6 text-pink-500" /> Wedding Hub</h1>
          <p className="text-muted-foreground">Manage wedding catering events</p>
        </div>
        <Button onClick={() => { setForm({}); setShowCreate(true); }}><Plus className="w-4 h-4 mr-1" /> New Wedding</Button>
      </div>

      {/* Pipeline summary */}
      {pipeline.data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {pipeline.data.summary.map((s: any) => {
            const stageInfo = PIPELINE_STAGES.find(st => st.value === s.stage);
            return (
              <Card key={s.stage} className="cursor-pointer hover:shadow-md" onClick={() => setTab(s.stage)}>
                <CardContent className="p-3 text-center">
                  <div className="text-2xl font-bold">{s.count}</div>
                  <div className="text-xs text-muted-foreground">{stageInfo?.label}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Payment alerts */}
      {pipeline.data?.paymentIssues && pipeline.data.paymentIssues.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span className="font-medium text-sm text-amber-800">Payment Attention Needed</span>
            </div>
            <div className="space-y-1">
              {pipeline.data.paymentIssues.map((w: any) => (
                <div key={w.id} className="flex items-center justify-between text-sm cursor-pointer hover:bg-amber-100/50 p-1 rounded" onClick={() => setSelectedWedding(w.id)}>
                  <span>{w.brideName && w.groomName ? `${w.brideName} & ${w.groomName}` : "Wedding"} — {new Date(w.weddingDate).toLocaleDateString()}</span>
                  <Badge className={PAYMENT_STATUSES.find(p => p.value === w.paymentStatus)?.color}>{w.paymentStatus.replace("_", " ")}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="pipeline">All</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          {PIPELINE_STAGES.map(s => <TabsTrigger key={s.value} value={s.value}>{s.label}</TabsTrigger>)}
        </TabsList>

        {["pipeline", "upcoming", ...PIPELINE_STAGES.map(s => s.value)].map(tabVal => (
          <TabsContent key={tabVal} value={tabVal} className="space-y-3 mt-4">
            {(tabVal === "pipeline" ? weddingList.data : tabVal === "upcoming" ? pipeline.data?.upcoming : pipeline.data?.summary.find((s: any) => s.stage === tabVal)?.weddings)?.map((w: any) => {
              const stageInfo = PIPELINE_STAGES.find(s => s.value === w.pipelineStage);
              const payInfo = PAYMENT_STATUSES.find(p => p.value === w.paymentStatus);
              return (
                <Card key={w.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setSelectedWedding(w.id)}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">
                          {w.brideName && w.groomName ? `${w.brideName} & ${w.groomName}` : w.brideName || w.groomName || "Wedding"}
                        </h3>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                          <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(w.weddingDate).toLocaleDateString()}</span>
                          {w.guestCount && <span className="flex items-center gap-1"><Users className="w-3 h-3" />{w.guestCount} guests</span>}
                          {w.venueName && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{w.venueName}</span>}
                          {w.totalAmount && <span className="flex items-center gap-1"><DollarSign className="w-3 h-3" />${Number(w.totalAmount).toLocaleString()}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={stageInfo?.color}>{stageInfo?.label}</Badge>
                        <Badge className={payInfo?.color}>{payInfo?.label}</Badge>
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>
        ))}
      </Tabs>

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>New Wedding</DialogTitle></DialogHeader>
          <WeddingForm form={form} setForm={setForm} />
          <DialogFooter>
            <Button onClick={() => createMut.mutate({ ...form, restaurantSlug: slug })} disabled={createMut.isPending}>
              {createMut.isPending ? "Creating..." : "Add Wedding"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit Wedding</DialogTitle></DialogHeader>
          <WeddingForm form={form} setForm={setForm} />
          <DialogFooter>
            <Button onClick={() => updateMut.mutate({ id: selectedWedding!, ...form })} disabled={updateMut.isPending}>
              {updateMut.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function WeddingForm({ form, setForm }: { form: any; setForm: (f: any) => void }) {
  const upd = (key: string, val: any) => setForm((prev: any) => ({ ...prev, [key]: val }));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Input placeholder="Bride's name" value={form.brideName || ""} onChange={e => upd("brideName", e.target.value)} />
        <Input placeholder="Groom's name" value={form.groomName || ""} onChange={e => upd("groomName", e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input type="date" value={form.weddingDate || ""} onChange={e => upd("weddingDate", e.target.value)} />
        <Input placeholder="Time (e.g. 5:00 PM)" value={form.weddingTime || ""} onChange={e => upd("weddingTime", e.target.value)} />
      </div>
      <Input type="number" placeholder="Guest count" value={form.guestCount || ""} onChange={e => upd("guestCount", e.target.value ? Number(e.target.value) : undefined)} />
      <div className="border-t pt-3 mt-2">
        <label className="text-sm font-medium">Contact Info</label>
        <div className="grid grid-cols-2 gap-3 mt-2">
          <Input placeholder="Contact name" value={form.contactName || ""} onChange={e => upd("contactName", e.target.value)} />
          <Input placeholder="Phone" value={form.contactPhone || ""} onChange={e => upd("contactPhone", e.target.value)} />
        </div>
        <Input className="mt-2" placeholder="Email" value={form.contactEmail || ""} onChange={e => upd("contactEmail", e.target.value)} />
      </div>
      <div className="border-t pt-3 mt-2">
        <label className="text-sm font-medium">Venue</label>
        <Input className="mt-2" placeholder="Venue name" value={form.venueName || ""} onChange={e => upd("venueName", e.target.value)} />
        <div className="grid grid-cols-2 gap-3 mt-2">
          <Input placeholder="Venue contact" value={form.venueContactName || ""} onChange={e => upd("venueContactName", e.target.value)} />
          <Input placeholder="Venue phone" value={form.venuePhone || ""} onChange={e => upd("venuePhone", e.target.value)} />
        </div>
        <Textarea className="mt-2" placeholder="Venue address" value={form.venueAddress || ""} onChange={e => upd("venueAddress", e.target.value)} rows={2} />
      </div>
      <div className="border-t pt-3 mt-2">
        <label className="text-sm font-medium">Financial</label>
        <div className="grid grid-cols-2 gap-3 mt-2">
          <Input placeholder="Total amount" value={form.totalAmount || ""} onChange={e => upd("totalAmount", e.target.value)} />
          <Input placeholder="Deposit amount" value={form.depositAmount || ""} onChange={e => upd("depositAmount", e.target.value)} />
        </div>
      </div>
      <Textarea placeholder="Menu details" value={form.menuDetails || ""} onChange={e => upd("menuDetails", e.target.value)} rows={2} />
      <Input placeholder="Allergies" value={form.allergies || ""} onChange={e => upd("allergies", e.target.value)} />
      <Textarea placeholder="Special requests" value={form.specialRequests || ""} onChange={e => upd("specialRequests", e.target.value)} rows={2} />
      <Textarea placeholder="Internal notes" value={form.notes || ""} onChange={e => upd("notes", e.target.value)} rows={2} />
    </div>
  );
}
