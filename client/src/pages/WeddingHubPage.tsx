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
  AlertTriangle, CheckCircle2, Clock, User, CalendarPlus,
  ChefHat, Truck, Sparkles, X, Check,
} from "lucide-react";

const PIPELINE_STAGES = [
  { value: "inquiry", label: "Inquiry", color: "bg-blue-100 text-blue-700", border: "border-blue-200" },
  { value: "consultation", label: "Consultation", color: "bg-purple-100 text-purple-700", border: "border-purple-200" },
  { value: "proposal", label: "Proposal", color: "bg-indigo-100 text-indigo-700", border: "border-indigo-200" },
  { value: "contract", label: "Contract", color: "bg-amber-100 text-amber-700", border: "border-amber-200" },
  { value: "planning", label: "Planning", color: "bg-cyan-100 text-cyan-700", border: "border-cyan-200" },
  { value: "event_day", label: "Event Day", color: "bg-green-100 text-green-700", border: "border-green-200" },
  { value: "follow_up", label: "Follow Up", color: "bg-gray-100 text-gray-700", border: "border-gray-200" },
];

const PAYMENT_STATUSES = [
  { value: "pending", label: "Pending", color: "bg-gray-100 text-gray-700" },
  { value: "deposit_paid", label: "Deposit Paid", color: "bg-blue-100 text-blue-700" },
  { value: "balance_due", label: "Balance Due", color: "bg-amber-100 text-amber-700" },
  { value: "fully_paid", label: "Fully Paid", color: "bg-green-100 text-green-700" },
  { value: "overdue", label: "Overdue", color: "bg-red-100 text-red-700" },
];

const DATE_FILTER_OPTIONS = [
  { value: "this_week", label: "This Week" },
  { value: "this_month", label: "This Month" },
  { value: "next_3_months", label: "Next 3 Months" },
  { value: "all", label: "All Upcoming" },
  { value: "past", label: "Past Events" },
];

function filterByDate(weddings: any[], filter: string): any[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return weddings.filter((w) => {
    const d = new Date(w.weddingDate);
    if (filter === "this_week") {
      const end = new Date(startOfToday); end.setDate(end.getDate() + 7);
      return d >= startOfToday && d < end;
    }
    if (filter === "this_month") {
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    if (filter === "next_3_months") {
      const end = new Date(startOfToday); end.setMonth(end.getMonth() + 3);
      return d >= startOfToday && d < end;
    }
    if (filter === "past") return d < startOfToday;
    // "all" = all upcoming
    return d >= startOfToday;
  });
}

function getDaysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function DaysUntilBadge({ dateStr }: { dateStr: string }) {
  const days = getDaysUntil(dateStr);
  if (days < 0) return <span className="text-xs text-muted-foreground">{Math.abs(days)}d ago</span>;
  if (days === 0) return <Badge className="bg-green-100 text-green-700 text-xs">Today!</Badge>;
  if (days <= 7) return <Badge className="bg-red-100 text-red-700 text-xs">{days}d away</Badge>;
  if (days <= 30) return <Badge className="bg-amber-100 text-amber-700 text-xs">{days}d away</Badge>;
  return <span className="text-xs text-muted-foreground">{days}d away</span>;
}

export default function WeddingHubPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "sangrias";
  const { user } = useAuth();
  const [tab, setTab] = useState("pipeline");
  const [selectedWedding, setSelectedWedding] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [form, setForm] = useState<any>({});
  const [dateFilter, setDateFilter] = useState("all");
  const [showCalendarImport, setShowCalendarImport] = useState(false);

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
          <Button variant="destructive" size="sm" onClick={() => { if (confirm("Delete this wedding?")) deleteMut.mutate({ id: w.id }); }}>
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Calendar className="w-4 h-4" /> Event Details</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div><span className="text-muted-foreground">Date:</span> {new Date(w.weddingDate).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</div>
              {w.weddingTime && <div><span className="text-muted-foreground">Time:</span> {w.weddingTime}</div>}
              {w.guestCount && <div><span className="text-muted-foreground">Guests:</span> {w.guestCount}</div>}
              <div className="flex gap-2 mt-2">
                <Badge className={stageInfo?.color}>{stageInfo?.label}</Badge>
                <Badge className={payInfo?.color}>{payInfo?.label}</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><User className="w-4 h-4" /> Contact</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {w.contactName && <div><span className="text-muted-foreground">Name:</span> {w.contactName}</div>}
              {w.contactPhone && <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-muted-foreground" /> {w.contactPhone}</div>}
              {w.contactEmail && <div className="flex items-center gap-1"><Mail className="w-3 h-3 text-muted-foreground" /> {w.contactEmail}</div>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><MapPin className="w-4 h-4" /> Venue</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {w.venueName && <div className="font-medium">{w.venueName}</div>}
              {w.venueAddress && <div className="text-muted-foreground">{w.venueAddress}</div>}
              {w.venueContactName && <div><span className="text-muted-foreground">Contact:</span> {w.venueContactName}</div>}
              {w.venuePhone && <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-muted-foreground" /> {w.venuePhone}</div>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><DollarSign className="w-4 h-4" /> Financials</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {w.totalAmount && <div><span className="text-muted-foreground">Total:</span> ${Number(w.totalAmount).toLocaleString()}</div>}
              {w.depositAmount && <div><span className="text-muted-foreground">Deposit:</span> ${Number(w.depositAmount).toLocaleString()}</div>}
              {w.totalAmount && w.depositAmount && (
                <div><span className="text-muted-foreground">Balance:</span> ${(Number(w.totalAmount) - Number(w.depositAmount)).toLocaleString()}</div>
              )}
            </CardContent>
          </Card>
        </div>

        {(w.menuDetails || w.allergies || w.specialRequests) && (
          <Card>
            <CardHeader><CardTitle className="text-base">Menu & Special Requests</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {w.menuDetails && <div><span className="font-medium">Menu:</span> {w.menuDetails}</div>}
              {w.allergies && <div><span className="font-medium text-amber-600">Allergies:</span> {w.allergies}</div>}
              {w.specialRequests && <div><span className="font-medium">Special Requests:</span> {w.specialRequests}</div>}
            </CardContent>
          </Card>
        )}

        {w.notes && (
          <Card>
            <CardHeader><CardTitle className="text-base">Internal Notes</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground whitespace-pre-wrap">{w.notes}</CardContent>
          </Card>
        )}

        {/* Pipeline stage */}
        <Card>
          <CardHeader><CardTitle className="text-base">Pipeline Stage</CardTitle></CardHeader>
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

        {/* Payment status */}
        <Card>
          <CardHeader><CardTitle className="text-base">Payment Status</CardTitle></CardHeader>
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

  // Main list view
  return (
    <div className="container py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Heart className="w-6 h-6 text-pink-500" /> Wedding Hub</h1>
          <p className="text-muted-foreground">Manage wedding catering events</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => setShowCalendarImport(true)}>
            <CalendarPlus className="w-4 h-4 mr-1" /> Import from Calendar
          </Button>
          <Button onClick={() => { setForm({}); setShowCreate(true); }}>
            <Plus className="w-4 h-4 mr-1" /> New Wedding
          </Button>
        </div>
      </div>

      {/* Date filter bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
        <span className="text-sm font-medium text-muted-foreground">Show:</span>
        {DATE_FILTER_OPTIONS.map(opt => (
          <Button
            key={opt.value}
            variant={dateFilter === opt.value ? "default" : "outline"}
            size="sm"
            onClick={() => setDateFilter(opt.value)}
          >
            {opt.label}
          </Button>
        ))}
      </div>

      {/* Timeline / Card view */}
      <WeddingTimeline
        weddings={weddingList.data || []}
        dateFilter={dateFilter}
        onWeddingClick={(id) => setSelectedWedding(id)}
      />

      {/* Pipeline summary counts */}
      {pipeline.data && (
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Pipeline Overview</h2>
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

      {/* Pipeline list — filterable by stage */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">All Weddings by Stage</h2>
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
                          <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1 flex-wrap">
                            <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(w.weddingDate).toLocaleDateString()}</span>
                            {w.guestCount && <span className="flex items-center gap-1"><Users className="w-3 h-3" />{w.guestCount} guests</span>}
                            {w.venueName && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{w.venueName}</span>}
                            {w.totalAmount && <span className="flex items-center gap-1"><DollarSign className="w-3 h-3" />${Number(w.totalAmount).toLocaleString()}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap justify-end">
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
      </div>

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

      {/* Google Calendar Import dialog */}
      <CalendarImportDialog
        open={showCalendarImport}
        onClose={() => setShowCalendarImport(false)}
        restaurantSlug={slug}
        onImported={(data) => {
          setForm(data);
          setShowCalendarImport(false);
          setShowCreate(true);
        }}
      />
    </div>
  );
}

// ─── Wedding Timeline / Card View ─────────────────────────────────────────────

interface WeddingTimelineProps {
  weddings: any[];
  dateFilter: string;
  onWeddingClick: (id: number) => void;
}

function WeddingTimeline({ weddings, dateFilter, onWeddingClick }: WeddingTimelineProps) {
  const filtered = useMemo(() => {
    const f = filterByDate(weddings, dateFilter);
    return [...f].sort((a, b) => new Date(a.weddingDate).getTime() - new Date(b.weddingDate).getTime());
  }, [weddings, dateFilter]);

  if (filtered.length === 0) {
    return (
      <Card>
        <CardContent className="py-14 text-center text-muted-foreground">
          <Heart className="w-10 h-10 mx-auto mb-3 opacity-20" />
          <p className="font-medium">No weddings found</p>
          <p className="text-sm mt-1">Try a different date filter or add a new wedding.</p>
        </CardContent>
      </Card>
    );
  }

  // Group by month
  const groups: Record<string, any[]> = {};
  for (const w of filtered) {
    const key = new Date(w.weddingDate).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    if (!groups[key]) groups[key] = [];
    groups[key].push(w);
  }

  return (
    <div className="space-y-6">
      {Object.entries(groups).map(([month, items]) => (
        <div key={month}>
          <div className="flex items-center gap-3 mb-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-sm font-semibold text-muted-foreground uppercase tracking-wide px-2">{month}</span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {items.map((w) => {
              const stageInfo = PIPELINE_STAGES.find(s => s.value === w.pipelineStage);
              const payInfo = PAYMENT_STATUSES.find(p => p.value === w.paymentStatus);
              const coupleName = w.brideName && w.groomName
                ? `${w.brideName} & ${w.groomName}`
                : w.brideName || w.groomName || "Wedding";
              const dateObj = new Date(w.weddingDate);

              return (
                <Card
                  key={w.id}
                  className={`cursor-pointer hover:shadow-lg transition-all border-l-4 ${stageInfo?.border || "border-l-gray-200"}`}
                  onClick={() => onWeddingClick(w.id)}
                >
                  <CardContent className="p-4 space-y-3">
                    {/* Top row: couple name + days until */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-base leading-tight">{coupleName}</h3>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5">
                          <Calendar className="w-3 h-3" />
                          <span>{dateObj.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</span>
                          {w.weddingTime && <span>· {w.weddingTime}</span>}
                        </div>
                      </div>
                      <DaysUntilBadge dateStr={w.weddingDate} />
                    </div>

                    {/* Venue */}
                    {(w.venueName || w.venueAddress) && (
                      <div className="flex items-start gap-1.5 text-sm text-muted-foreground">
                        <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        <div>
                          {w.venueName && <span className="font-medium text-foreground">{w.venueName}</span>}
                          {w.venueAddress && <div className="text-xs">{w.venueAddress}</div>}
                        </div>
                      </div>
                    )}

                    {/* Guest count + amount */}
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      {w.guestCount && (
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {w.guestCount} guests
                        </span>
                      )}
                      {w.totalAmount && (
                        <span className="flex items-center gap-1">
                          <DollarSign className="w-3.5 h-3.5" />
                          ${Number(w.totalAmount).toLocaleString()}
                        </span>
                      )}
                    </div>

                    {/* Badges */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={`text-xs ${stageInfo?.color}`}>{stageInfo?.label}</Badge>
                      <Badge className={`text-xs ${payInfo?.color}`}>{payInfo?.label}</Badge>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Google Calendar Import Dialog ───────────────────────────────────────────

interface CalendarImportDialogProps {
  open: boolean;
  onClose: () => void;
  restaurantSlug: string;
  onImported: (formData: any) => void;
}

function CalendarImportDialog({ open, onClose, restaurantSlug, onImported }: CalendarImportDialogProps) {
  const [step, setStep] = useState<"input" | "preview">("input");
  const [eventText, setEventText] = useState("");
  const [extracted, setExtracted] = useState<any>(null);
  const [editedForm, setEditedForm] = useState<any>({});

  const parseMut = trpc.weddings.parseCalendarEvent.useMutation({
    onSuccess: (data) => {
      setExtracted(data);
      // Pre-fill the editable form with extracted data
      setEditedForm({
        brideName: data.brideName || "",
        groomName: data.groomName || "",
        weddingDate: data.weddingDate || "",
        weddingTime: data.weddingTime || "",
        guestCount: data.guestCount > 0 ? data.guestCount : undefined,
        contactName: data.contactName || "",
        contactPhone: data.contactPhone || "",
        contactEmail: data.contactEmail || "",
        venueName: data.venueName || "",
        venueAddress: data.venueAddress || "",
        menuDetails: data.menuDetails || "",
        allergies: data.allergies || "",
        specialRequests: data.specialRequests || "",
        notes: [
          data.kitchenPackingList ? `=== KITCHEN PACKING LIST ===\n${data.kitchenPackingList}` : "",
          data.driverPackingList ? `=== DRIVER PACKING LIST ===\n${data.driverPackingList}` : "",
        ].filter(Boolean).join("\n\n"),
      });
      setStep("preview");
    },
    onError: (e: any) => toast.error("Failed to parse event: " + e.message),
  });

  function handleClose() {
    setStep("input");
    setEventText("");
    setExtracted(null);
    setEditedForm({});
    onClose();
  }

  function handleConfirm() {
    onImported(editedForm);
    handleClose();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarPlus className="w-5 h-5 text-pink-500" />
            Import from Google Calendar
          </DialogTitle>
        </DialogHeader>

        {step === "input" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Paste the text from a Google Calendar event, or paste the contents of an .ics file.
              The AI will extract wedding details and generate kitchen + driver packing lists.
            </p>
            <Textarea
              placeholder={`Paste your Google Calendar event text here...\n\nExample:\nWedding Reception - Emily & James\nSaturday, June 14, 2026 · 5:00 – 10:00 PM\nLocation: The Grand Ballroom, 123 Main St, Appleton, WI\n150 guests\nContact: Sarah Miller · (920) 555-1234\nMenu: Buffet style, chicken & beef options\nAllergies: 3 guests nut allergy`}
              value={eventText}
              onChange={(e) => setEventText(e.target.value)}
              rows={10}
              className="font-mono text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button
                onClick={() => parseMut.mutate({ eventText, restaurantSlug })}
                disabled={!eventText.trim() || parseMut.isPending}
              >
                {parseMut.isPending ? (
                  <><Sparkles className="w-4 h-4 mr-1 animate-spin" /> Analyzing...</>
                ) : (
                  <><Sparkles className="w-4 h-4 mr-1" /> Extract with AI</>
                )}
              </Button>
            </div>
          </div>
        )}

        {step === "preview" && extracted && (
          <div className="space-y-5">
            {/* Confidence indicator */}
            <div className={`flex items-center gap-2 text-sm px-3 py-2 rounded-md ${
              extracted.confidence === "high" ? "bg-green-50 text-green-700 border border-green-200" :
              extracted.confidence === "medium" ? "bg-amber-50 text-amber-700 border border-amber-200" :
              "bg-red-50 text-red-700 border border-red-200"
            }`}>
              {extracted.confidence === "high" ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              <span>AI confidence: <strong>{extracted.confidence}</strong> — review and edit the fields below before importing.</span>
            </div>

            {/* Editable extracted fields */}
            <div className="space-y-3">
              <h3 className="font-semibold text-sm">Wedding Details (editable)</h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground">Bride's Name</label>
                  <Input value={editedForm.brideName || ""} onChange={e => setEditedForm((p: any) => ({ ...p, brideName: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Groom's Name</label>
                  <Input value={editedForm.groomName || ""} onChange={e => setEditedForm((p: any) => ({ ...p, groomName: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Date</label>
                  <Input type="date" value={editedForm.weddingDate || ""} onChange={e => setEditedForm((p: any) => ({ ...p, weddingDate: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Time</label>
                  <Input value={editedForm.weddingTime || ""} onChange={e => setEditedForm((p: any) => ({ ...p, weddingTime: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Guest Count</label>
                  <Input type="number" value={editedForm.guestCount || ""} onChange={e => setEditedForm((p: any) => ({ ...p, guestCount: e.target.value ? Number(e.target.value) : undefined }))} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Contact Name</label>
                  <Input value={editedForm.contactName || ""} onChange={e => setEditedForm((p: any) => ({ ...p, contactName: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Contact Phone</label>
                  <Input value={editedForm.contactPhone || ""} onChange={e => setEditedForm((p: any) => ({ ...p, contactPhone: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Contact Email</label>
                  <Input value={editedForm.contactEmail || ""} onChange={e => setEditedForm((p: any) => ({ ...p, contactEmail: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Venue Name</label>
                <Input value={editedForm.venueName || ""} onChange={e => setEditedForm((p: any) => ({ ...p, venueName: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Venue Address</label>
                <Input value={editedForm.venueAddress || ""} onChange={e => setEditedForm((p: any) => ({ ...p, venueAddress: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Menu Details</label>
                <Textarea rows={2} value={editedForm.menuDetails || ""} onChange={e => setEditedForm((p: any) => ({ ...p, menuDetails: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Allergies</label>
                <Input value={editedForm.allergies || ""} onChange={e => setEditedForm((p: any) => ({ ...p, allergies: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Special Requests</label>
                <Textarea rows={2} value={editedForm.specialRequests || ""} onChange={e => setEditedForm((p: any) => ({ ...p, specialRequests: e.target.value }))} />
              </div>
            </div>

            {/* Packing lists preview */}
            <div className="space-y-3">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-pink-500" />
                AI-Generated Packing Lists (saved in Notes)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {extracted.kitchenPackingList && (
                  <div className="rounded-lg border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 mb-2 font-medium text-sm">
                      <ChefHat className="w-4 h-4 text-orange-500" /> Kitchen Packing List
                    </div>
                    <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto">
                      {extracted.kitchenPackingList}
                    </pre>
                  </div>
                )}
                {extracted.driverPackingList && (
                  <div className="rounded-lg border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 mb-2 font-medium text-sm">
                      <Truck className="w-4 h-4 text-blue-500" /> Driver Packing List
                    </div>
                    <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto">
                      {extracted.driverPackingList}
                    </pre>
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground">Both packing lists will be saved in the wedding's Internal Notes field.</p>
            </div>

            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setStep("input")}>
                <ArrowLeft className="w-4 h-4 mr-1" /> Back
              </Button>
              <Button variant="outline" onClick={handleClose}>
                <X className="w-4 h-4 mr-1" /> Cancel
              </Button>
              <Button onClick={handleConfirm} className="bg-pink-600 hover:bg-pink-700">
                <Check className="w-4 h-4 mr-1" /> Import Wedding
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Wedding Form ────────────────────────────────────────────────────────────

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
        <Textarea
          className="mt-2"
          placeholder="Venue address"
          value={form.venueAddress || ""}
          onChange={e => upd("venueAddress", e.target.value)}
          rows={2}
        />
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
      <Textarea placeholder="Internal notes (packing lists, etc.)" value={form.notes || ""} onChange={e => upd("notes", e.target.value)} rows={3} />
    </div>
  );
}
