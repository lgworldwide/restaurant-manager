import { useState, useRef, useEffect, useCallback, useMemo } from "react";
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
import { MapView } from "@/components/Map";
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

const PIN_COLORS: Record<string, string> = {
  inquiry: "#3b82f6",
  consultation: "#a855f7",
  proposal: "#6366f1",
  contract: "#f59e0b",
  planning: "#06b6d4",
  event_day: "#22c55e",
  follow_up: "#6b7280",
};

const DATE_FILTER_OPTIONS = [
  { value: "all", label: "All Upcoming" },
  { value: "this_week", label: "This Week" },
  { value: "this_month", label: "This Month" },
  { value: "next_3_months", label: "Next 3 Months" },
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

export default function WeddingHubPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "sangrias";
  const { user } = useAuth();
  const [tab, setTab] = useState("pipeline");
  const [selectedWedding, setSelectedWedding] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [form, setForm] = useState<any>({});
  const [mapDateFilter, setMapDateFilter] = useState("all");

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
            <CardContent className="text-sm text-muted-foreground">{w.notes}</CardContent>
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Heart className="w-6 h-6 text-pink-500" /> Wedding Hub</h1>
          <p className="text-muted-foreground">Manage wedding catering events</p>
        </div>
        <Button onClick={() => { setForm({}); setShowCreate(true); }}><Plus className="w-4 h-4 mr-1" /> New Wedding</Button>
      </div>

      {/* MAP — always visible at top */}
      <WeddingMapTab
        weddings={weddingList.data || []}
        dateFilter={mapDateFilter}
        onDateFilterChange={setMapDateFilter}
        onWeddingClick={(id) => setSelectedWedding(id)}
      />

      {/* Pipeline summary counts */}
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

      {/* Pipeline list — filterable by stage */}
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

// ─── Wedding Map Tab ────────────────────────────────────────────────────────

interface WeddingMapTabProps {
  weddings: any[];
  dateFilter: string;
  onDateFilterChange: (v: string) => void;
  onWeddingClick: (id: number) => void;
}

function WeddingMapTab({ weddings, dateFilter, onDateFilterChange, onWeddingClick }: WeddingMapTabProps) {
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  // Cache geocoded coordinates keyed by address string so we never re-geocode the same address
  const geocacheRef = useRef<Map<string, { lat: number; lng: number }>>(new Map());
  const [geocoding, setGeocoding] = useState(false);
  const buildingRef = useRef(false);

  // Stable key representing the current set of weddings + filter — only rebuild when this changes
  const filteredKey = useMemo(() => {
    const filtered = filterByDate(weddings, dateFilter);
    return filtered.map(w => `${w.id}:${w.pipelineStage}:${w.paymentStatus}:${w.venueAddress || w.venueName || ""}`).join("|");
  }, [weddings, dateFilter]);

  const filtered = useMemo(() => filterByDate(weddings, dateFilter), [weddings, dateFilter]);
  const withAddress = useMemo(() => filtered.filter((w: any) => w.venueAddress || w.venueName), [filtered]);
  const withoutAddress = useMemo(() => filtered.filter((w: any) => !w.venueAddress && !w.venueName), [filtered]);

  // Stable click handler ref so it never causes effect re-runs
  const onWeddingClickRef = useRef(onWeddingClick);
  useEffect(() => { onWeddingClickRef.current = onWeddingClick; }, [onWeddingClick]);

  // Expose click handler to info window HTML — stable, never re-registers
  useEffect(() => {
    (window as any).__weddingMapClick = (id: number) => onWeddingClickRef.current(id);
    return () => { delete (window as any).__weddingMapClick; };
  }, []);

  const buildMarkers = useCallback(async (map: google.maps.Map, items: any[]) => {
    if (buildingRef.current) return; // prevent concurrent builds
    buildingRef.current = true;

    // Clear old markers
    markersRef.current.forEach(m => { m.map = null; });
    markersRef.current = [];
    if (infoWindowRef.current) infoWindowRef.current.close();

    if (items.length === 0) { buildingRef.current = false; return; }

    setGeocoding(true);
    const geocoder = new window.google.maps.Geocoder();
    const bounds = new window.google.maps.LatLngBounds();

    for (const w of items) {
      const address = w.venueAddress || w.venueName;
      try {
        // Use cached coordinates if available
        let latLng: { lat: number; lng: number } | null = geocacheRef.current.get(address) || null;

        if (!latLng) {
          const result = await new Promise<google.maps.GeocoderResult | null>((resolve) => {
            geocoder.geocode({ address }, (results, status) => {
              resolve(status === "OK" && results?.[0] ? results[0] : null);
            });
          });
          if (!result) continue;
          latLng = { lat: result.geometry.location.lat(), lng: result.geometry.location.lng() };
          geocacheRef.current.set(address, latLng);
        }

        const pos = new window.google.maps.LatLng(latLng.lat, latLng.lng);
        bounds.extend(pos);

        const stageColor = PIN_COLORS[w.pipelineStage] || "#6b7280";
        const payInfo = PAYMENT_STATUSES.find(p => p.value === w.paymentStatus);
        const stageInfo = PIPELINE_STAGES.find(s => s.value === w.pipelineStage);

        const pin = document.createElement("div");
        pin.style.cssText = `background:${stageColor};border:2px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);width:28px;height:28px;box-shadow:0 2px 6px rgba(0,0,0,0.3);cursor:pointer;display:flex;align-items:center;justify-content:center;`;
        const inner = document.createElement("div");
        inner.style.cssText = "transform:rotate(45deg);color:white;font-size:12px;font-weight:bold;";
        inner.textContent = "♥";
        pin.appendChild(inner);

        const marker = new window.google.maps.marker.AdvancedMarkerElement({
          map,
          position: pos,
          title: w.brideName && w.groomName ? `${w.brideName} & ${w.groomName}` : "Wedding",
          content: pin,
        });

        // Capture w in closure at this point
        const wSnap = w;
        marker.addListener("click", () => {
          if (!infoWindowRef.current) {
            infoWindowRef.current = new window.google.maps.InfoWindow();
          }
          const coupleName = wSnap.brideName && wSnap.groomName
            ? `${wSnap.brideName} & ${wSnap.groomName}`
            : wSnap.brideName || wSnap.groomName || "Wedding";
          const content = `
            <div style="font-family:system-ui,sans-serif;min-width:220px;max-width:280px;padding:4px;">
              <div style="font-weight:700;font-size:15px;margin-bottom:6px;color:#111;">💍 ${coupleName}</div>
              <div style="font-size:13px;color:#555;margin-bottom:3px;">📅 ${new Date(wSnap.weddingDate).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"})}${wSnap.weddingTime ? " · " + wSnap.weddingTime : ""}</div>
              ${wSnap.guestCount ? `<div style="font-size:13px;color:#555;margin-bottom:3px;">👥 ${wSnap.guestCount} guests</div>` : ""}
              ${wSnap.venueName ? `<div style="font-size:13px;color:#555;margin-bottom:3px;">📍 ${wSnap.venueName}</div>` : ""}
              ${wSnap.venueAddress ? `<div style="font-size:12px;color:#888;margin-bottom:6px;">${wSnap.venueAddress}</div>` : ""}
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                <span style="background:${stageColor}22;color:${stageColor};border:1px solid ${stageColor}44;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:600;">${stageInfo?.label || wSnap.pipelineStage}</span>
                <span style="background:#f3f4f6;color:#374151;border:1px solid #e5e7eb;border-radius:4px;padding:2px 6px;font-size:11px;">${payInfo?.label || wSnap.paymentStatus}</span>
              </div>
              ${wSnap.contactName ? `<div style="font-size:12px;color:#555;">👤 ${wSnap.contactName}${wSnap.contactPhone ? " · " + wSnap.contactPhone : ""}</div>` : ""}
              ${wSnap.totalAmount ? `<div style="font-size:12px;color:#555;margin-top:3px;">💰 $${Number(wSnap.totalAmount).toLocaleString()}${wSnap.depositAmount ? " (deposit: $" + Number(wSnap.depositAmount).toLocaleString() + ")" : ""}</div>` : ""}
              <button onclick="window.__weddingMapClick(${wSnap.id})" style="margin-top:8px;width:100%;background:#ec4899;color:white;border:none;border-radius:6px;padding:6px 10px;font-size:12px;font-weight:600;cursor:pointer;">View Full Details →</button>
            </div>`;
          infoWindowRef.current!.setContent(content);
          infoWindowRef.current!.open({ anchor: marker, map });
        });

        markersRef.current.push(marker);
      } catch {
        // skip failed geocodes silently
      }
    }

    setGeocoding(false);
    buildingRef.current = false;

    if (markersRef.current.length > 0) {
      if (markersRef.current.length === 1) {
        map.setCenter(markersRef.current[0].position as google.maps.LatLng);
        map.setZoom(13);
      } else {
        map.fitBounds(bounds, 60);
      }
    }
  }, []); // stable — no deps, uses refs and closure snapshots

  // Rebuild markers only when the filtered wedding set actually changes
  const prevKeyRef = useRef("");
  useEffect(() => {
    if (!mapRef.current) return;
    if (filteredKey === prevKeyRef.current) return; // nothing changed
    prevKeyRef.current = filteredKey;
    buildMarkers(mapRef.current, withAddress);
  }, [filteredKey, withAddress, buildMarkers]);

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-medium">Show:</span>
        </div>
        <div className="flex gap-2 flex-wrap">
          {DATE_FILTER_OPTIONS.map(opt => (
            <Button
              key={opt.value}
              variant={dateFilter === opt.value ? "default" : "outline"}
              size="sm"
              onClick={() => onDateFilterChange(opt.value)}
            >
              {opt.label}
            </Button>
          ))}
        </div>
        <div className="ml-auto text-sm text-muted-foreground">
          {withAddress.length} venue{withAddress.length !== 1 ? "s" : ""} on map
          {withoutAddress.length > 0 && ` · ${withoutAddress.length} without address`}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Stage:</span>
        {PIPELINE_STAGES.map(s => (
          <span key={s.value} className="flex items-center gap-1">
            <span style={{ background: PIN_COLORS[s.value], width: 10, height: 10, borderRadius: "50%", display: "inline-block" }} />
            {s.label}
          </span>
        ))}
      </div>

      {geocoding && (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Clock className="w-4 h-4 animate-spin" /> Geocoding venue addresses…
        </div>
      )}

      {withAddress.length === 0 && !geocoding && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <MapPin className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No venues to show</p>
            <p className="text-sm mt-1">
              {filtered.length === 0
                ? "No weddings match the selected date filter."
                : "Add venue addresses to weddings to see them on the map."}
            </p>
          </CardContent>
        </Card>
      )}

      <div className={withAddress.length === 0 ? "hidden" : ""}>
        <MapView
          className="h-[520px] rounded-lg border shadow-sm"
          initialCenter={{ lat: 42.5, lng: -90.0 }}
          initialZoom={6}
          onMapReady={(map) => {
            mapRef.current = map;
            buildMarkers(map, withAddress);
          }}
        />
      </div>

      {/* Weddings without addresses */}
      {withoutAddress.length > 0 && (
        <Card className="border-dashed">
          <CardContent className="p-4">
            <p className="text-sm font-medium text-muted-foreground mb-2">
              {withoutAddress.length} wedding{withoutAddress.length !== 1 ? "s" : ""} without a venue address (not shown on map):
            </p>
            <div className="space-y-1">
              {withoutAddress.map((w: any) => {
                const stageInfo = PIPELINE_STAGES.find(s => s.value === w.pipelineStage);
                return (
                  <div
                    key={w.id}
                    className="flex items-center justify-between text-sm cursor-pointer hover:bg-muted/50 p-1 rounded"
                    onClick={() => onWeddingClick(w.id)}
                  >
                    <span>{w.brideName && w.groomName ? `${w.brideName} & ${w.groomName}` : "Wedding"} — {new Date(w.weddingDate).toLocaleDateString()}</span>
                    <Badge className={stageInfo?.color}>{stageInfo?.label}</Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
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
          placeholder="Venue address (used for map pin — include city & state)"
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
      <Textarea placeholder="Internal notes" value={form.notes || ""} onChange={e => upd("notes", e.target.value)} rows={2} />
    </div>
  );
}
