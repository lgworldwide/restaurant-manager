import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  ClipboardList, Plus, ChevronDown, ChevronRight, CheckCircle2,
  Truck, Clock, Package, Trash2, MapPin, Users, Calendar,
  Phone, Check, Camera, FileText, CalendarDays, Sparkles,
  Upload, Loader2, AlertCircle, X,
} from "lucide-react";

interface CateringEvent {
  id: number;
  eventName: string;
  clientName: string;
  clientPhone: string | null;
  clientEmail: string | null;
  eventDate: string;
  eventTime: string | null;
  guestCount: number | null;
  eventType: string | null;
  orderTotal: string | null;
  deliveryType: string;
  deliveryAddress: string | null;
  deliveryNotes: string | null;
  menuSummary: string | null;
  packingStatus: string;
  kitchenConfirmedAt: Date | null;
  kitchenConfirmedBy: string | null;
  driverConfirmedAt: Date | null;
  driverConfirmedBy: string | null;
  deliveredAt: Date | null;
  assignedDriverName: string | null;
}

interface PackingItem {
  id: number;
  eventId: number;
  itemName: string;
  quantity: string;
  unit: string;
  notes: string | null;
  kitchenChecked: boolean;
  driverChecked: boolean;
}

interface ExtractedData {
  eventName?: string | null;
  clientName?: string | null;
  clientPhone?: string | null;
  clientEmail?: string | null;
  eventDate?: string | null;
  eventTime?: string | null;
  guestCount?: number | null;
  eventType?: string | null;
  orderTotal?: number | null;
  deliveryAddress?: string | null;
  deliveryNotes?: string | null;
  menuSummary?: string | null;
  packingItems?: Array<{ itemName: string; quantity: number; unit: string; notes?: string | null }>;
  confidence?: string;
  notes?: string | null;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending:           { label: "Pending",           color: "bg-gray-100 text-gray-700 border-gray-200",   icon: <Clock className="w-3 h-3" /> },
  kitchen_confirmed: { label: "Kitchen Confirmed", color: "bg-amber-100 text-amber-800 border-amber-200", icon: <Package className="w-3 h-3" /> },
  driver_confirmed:  { label: "Driver Confirmed",  color: "bg-blue-100 text-blue-800 border-blue-200",   icon: <Truck className="w-3 h-3" /> },
  delivered:         { label: "Delivered",          color: "bg-green-100 text-green-800 border-green-200", icon: <CheckCircle2 className="w-3 h-3" /> },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium border rounded-full px-2 py-0.5 ${cfg.color}`}>
      {cfg.icon} {cfg.label}
    </span>
  );
}

// ── AI Extraction Dialog ────────────────────────────────────────────────────
function AIExtractionDialog({ open, onClose, onImport }: {
  open: boolean;
  onClose: () => void;
  onImport: (data: ExtractedData) => void;
}) {
  const [mode, setMode] = useState<"choose" | "photo" | "pdf" | "calendar">("choose");
  const [loading, setLoading] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedData | null>(null);
  const [calendarText, setCalendarText] = useState("");
  const imageRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);

  const reset = () => { setMode("choose"); setExtracted(null); setCalendarText(""); setLoading(false); };
  const handleClose = () => { reset(); onClose(); };

  const handleFileUpload = async (file: File, type: "image" | "pdf") => {
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append(type === "image" ? "image" : "pdf", file);
      const endpoint = type === "image" ? "/api/catering/extract-image" : "/api/catering/extract-pdf";
      const res = await fetch(endpoint, { method: "POST", body: formData });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Extraction failed");
      setExtracted(json.data);
    } catch (e: any) {
      toast.error(e.message || "Extraction failed");
    } finally {
      setLoading(false);
    }
  };

  const handleCalendarImport = async () => {
    if (!calendarText.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/catering/import-calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: calendarText }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Import failed");
      setExtracted(json.data);
    } catch (e: any) {
      toast.error(e.message || "Import failed");
    } finally {
      setLoading(false);
    }
  };

  const confidenceColor = extracted?.confidence === "high" ? "text-green-600" : extracted?.confidence === "medium" ? "text-amber-600" : "text-red-600";

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            AI-Powered Import
          </DialogTitle>
        </DialogHeader>

        {mode === "choose" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {[
              { key: "photo" as const, icon: <Camera className="w-8 h-8 text-amber-500" />, title: "Photo / Screenshot", desc: "Upload a photo of a handwritten order, screenshot, or any image" },
              { key: "pdf" as const, icon: <FileText className="w-8 h-8 text-amber-500" />, title: "PDF Invoice", desc: "Upload a PDF invoice or order confirmation to auto-populate" },
              { key: "calendar" as const, icon: <CalendarDays className="w-8 h-8 text-amber-500" />, title: "Calendar / Webhook", desc: "Paste calendar event details, iCal data, or GoHighLevel webhook payload" },
            ].map(({ key, icon, title, desc }) => (
              <button key={key} onClick={() => setMode(key)}
                className="flex flex-col items-center gap-3 p-6 rounded-xl border-2 border-dashed border-gray-200 hover:border-amber-400 hover:bg-amber-50 transition-colors text-center">
                {icon}
                <div>
                  <p className="font-semibold text-sm">{title}</p>
                  <p className="text-xs text-gray-500 mt-1">{desc}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {(mode === "photo" || mode === "pdf") && !extracted && (
          <div className="space-y-4">
            <button onClick={() => setMode("choose")} className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1">
              <X className="w-3 h-3" /> Back
            </button>
            <div
              className="border-2 border-dashed border-gray-200 rounded-xl p-12 text-center cursor-pointer hover:border-amber-400 hover:bg-amber-50 transition-colors"
              onClick={() => mode === "photo" ? imageRef.current?.click() : pdfRef.current?.click()}
            >
              {loading ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
                  <p className="text-sm text-gray-600">AI is reading the {mode === "photo" ? "image" : "PDF"}...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="w-8 h-8 text-gray-400" />
                  <p className="font-medium text-sm">Click to upload {mode === "photo" ? "photo or screenshot" : "PDF invoice"}</p>
                  <p className="text-xs text-gray-500">{mode === "photo" ? "JPG, PNG, WEBP, HEIC up to 16MB" : "PDF up to 16MB"}</p>
                </div>
              )}
            </div>
            <input ref={imageRef} type="file" accept="image/*" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f, "image"); }} />
            <input ref={pdfRef} type="file" accept=".pdf,application/pdf" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f, "pdf"); }} />
          </div>
        )}

        {mode === "calendar" && !extracted && (
          <div className="space-y-4">
            <button onClick={() => setMode("choose")} className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1">
              <X className="w-3 h-3" /> Back
            </button>
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Paste calendar event details, iCal (.ics) content, GoHighLevel webhook JSON, or any event description:</p>
              <textarea
                className="w-full h-40 p-3 border rounded-lg text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-amber-400"
                placeholder="Paste event data here... (iCal, JSON, plain text, GoHighLevel webhook payload, etc.)"
                value={calendarText}
                onChange={e => setCalendarText(e.target.value)}
              />
            </div>
            <Button onClick={handleCalendarImport} disabled={!calendarText.trim() || loading}
              className="w-full bg-amber-500 hover:bg-amber-600 text-white">
              {loading ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Extracting...</> : <><Sparkles className="w-4 h-4 mr-2" /> Extract with AI</>}
            </Button>
          </div>
        )}

        {extracted && (
          <div className="space-y-4">
            <div className={`flex items-center gap-2 text-sm font-medium ${confidenceColor}`}>
              <AlertCircle className="w-4 h-4" />
              Extraction confidence: {extracted.confidence ?? "unknown"}
              {extracted.notes && <span className="text-gray-500 font-normal ml-1">— {extracted.notes}</span>}
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {[
                { label: "Event Name", value: extracted.eventName },
                { label: "Client", value: extracted.clientName },
                { label: "Phone", value: extracted.clientPhone },
                { label: "Email", value: extracted.clientEmail },
                { label: "Date", value: extracted.eventDate },
                { label: "Time", value: extracted.eventTime },
                { label: "Guests", value: extracted.guestCount?.toString() },
                { label: "Event Type", value: extracted.eventType },
                { label: "Order Total", value: extracted.orderTotal ? `$${extracted.orderTotal}` : null },
                { label: "Address", value: extracted.deliveryAddress },
              ].filter(({ value }) => value).map(({ label, value }) => (
                <div key={label} className="bg-gray-50 rounded-lg p-2">
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="font-medium truncate">{value}</p>
                </div>
              ))}
            </div>
            {(extracted.packingItems?.length ?? 0) > 0 && (
              <div>
                <p className="text-sm font-medium mb-2">Packing Items ({extracted.packingItems!.length})</p>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {extracted.packingItems!.map((item, i) => (
                    <div key={i} className="flex items-center justify-between text-sm bg-gray-50 rounded px-3 py-1.5">
                      <span>{item.itemName}</span>
                      <span className="text-gray-500">{item.quantity} {item.unit}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={reset} className="flex-1">Try Again</Button>
              <Button onClick={() => { onImport(extracted); reset(); onClose(); }}
                className="flex-1 bg-amber-500 hover:bg-amber-600 text-white">
                <Check className="w-4 h-4 mr-2" /> Use This Data
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Create Event Dialog ─────────────────────────────────────────────────────
const EVENT_TYPES = ["general", "wedding", "corporate", "birthday", "quinceañera", "graduation", "holiday", "other"];

function CreateEventDialog({ open, onClose, onCreated, prefill }: {
  open: boolean; onClose: () => void; onCreated: () => void; prefill?: ExtractedData | null;
}) {
  const [form, setForm] = useState({
    eventName: prefill?.eventName ?? "",
    clientName: prefill?.clientName ?? "",
    clientPhone: prefill?.clientPhone ?? "",
    clientEmail: prefill?.clientEmail ?? "",
    eventDate: prefill?.eventDate ?? "",
    eventTime: prefill?.eventTime ?? "",
    guestCount: prefill?.guestCount?.toString() ?? "",
    eventType: prefill?.eventType ?? "general",
    orderTotal: prefill?.orderTotal?.toString() ?? "",
    deliveryType: "pickup" as "pickup" | "delivery",
    deliveryAddress: prefill?.deliveryAddress ?? "",
    deliveryNotes: prefill?.deliveryNotes ?? "",
    menuSummary: prefill?.menuSummary ?? "",
  });

  const createMutation = trpc.catering.createEvent.useMutation({
    onSuccess: () => { toast.success("Event created"); onCreated(); onClose(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Catering Event</DialogTitle>
          {(prefill?.packingItems?.length ?? 0) > 0 && (
            <p className="text-sm text-amber-600 flex items-center gap-1 mt-1">
              <Sparkles className="w-3.5 h-3.5" /> AI extracted {prefill!.packingItems!.length} packing items — they'll be added automatically
            </p>
          )}
        </DialogHeader>
        <div className="space-y-3 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-xs font-medium text-gray-600 mb-1 block">Event Name *</label>
              <Input value={form.eventName} onChange={f("eventName")} placeholder="Smith Wedding, Corporate Lunch..." />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Client Name *</label>
              <Input value={form.clientName} onChange={f("clientName")} placeholder="Jane Smith" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Event Type</label>
              <select value={form.eventType} onChange={f("eventType")}
                className="w-full h-9 px-3 rounded-md border border-input bg-background text-sm">
                {EVENT_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Phone</label>
              <Input value={form.clientPhone} onChange={f("clientPhone")} placeholder="(555) 123-4567" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Email</label>
              <Input value={form.clientEmail} onChange={f("clientEmail")} placeholder="jane@email.com" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Date *</label>
              <Input type="date" value={form.eventDate} onChange={f("eventDate")} />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Time</label>
              <Input type="time" value={form.eventTime} onChange={f("eventTime")} />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Guest Count</label>
              <Input type="number" value={form.guestCount} onChange={f("guestCount")} placeholder="50" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Order Total ($)</label>
              <Input type="number" step="0.01" value={form.orderTotal} onChange={f("orderTotal")} placeholder="1250.00" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Delivery Type</label>
              <select value={form.deliveryType} onChange={e => setForm(p => ({ ...p, deliveryType: e.target.value as "pickup" | "delivery" }))}
                className="w-full h-9 px-3 rounded-md border border-input bg-background text-sm">
                <option value="pickup">Pickup</option>
                <option value="delivery">Delivery</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-gray-600 mb-1 block">Delivery Address</label>
              <Input value={form.deliveryAddress} onChange={f("deliveryAddress")} placeholder="123 Main St, Appleton, WI" />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-gray-600 mb-1 block">Menu Summary</label>
              <textarea value={form.menuSummary} onChange={f("menuSummary")}
                className="w-full h-20 px-3 py-2 rounded-md border border-input bg-background text-sm resize-none"
                placeholder="Taco bar for 50 with queso add-on, rice & beans..." />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-gray-600 mb-1 block">Delivery Notes</label>
              <Input value={form.deliveryNotes} onChange={f("deliveryNotes")} placeholder="Gate code: 1234, call on arrival..." />
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
            <Button
              onClick={() => createMutation.mutate({
                restaurantSlug: "sangrias",
                eventName: form.eventName,
                clientName: form.clientName,
                clientPhone: form.clientPhone || undefined,
                clientEmail: form.clientEmail || undefined,
                eventDate: form.eventDate,
                eventTime: form.eventTime || undefined,
                guestCount: form.guestCount ? parseInt(form.guestCount) : undefined,
                deliveryType: form.deliveryType,
                deliveryAddress: form.deliveryAddress || undefined,
                deliveryNotes: form.deliveryNotes || undefined,
                menuSummary: form.menuSummary || undefined,
              })}
              disabled={createMutation.isPending || !form.eventName || !form.clientName || !form.eventDate}
              className="flex-1 bg-amber-500 hover:bg-amber-600 text-white">
              {createMutation.isPending ? "Creating..." : "Create Event"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Event Card ──────────────────────────────────────────────────────────────
function EventCard({ event, onRefresh }: { event: CateringEvent; onRefresh: () => void }) {
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [newItem, setNewItem] = useState({ itemName: "", quantity: "1", unit: "each" });

  const { data, refetch: refetchItems } = trpc.catering.getEvent.useQuery({ id: event.id }, { enabled: expanded });
  const packingItems: PackingItem[] = (data as any)?.packingItems ?? [];

  const addItem = trpc.catering.addPackingItem.useMutation({ onSuccess: () => refetchItems(), onError: (e: { message: string }) => toast.error(e.message) });
  const updateItem = trpc.catering.updatePackingItem.useMutation({ onSuccess: () => refetchItems() });
  const deleteItem = trpc.catering.deletePackingItem.useMutation({ onSuccess: () => refetchItems() });
  const kitchenConfirm = trpc.catering.kitchenConfirm.useMutation({ onSuccess: () => { toast.success("Kitchen confirmed"); onRefresh(); }, onError: (e: { message: string }) => toast.error(e.message) });
  const driverConfirm = trpc.catering.driverConfirm.useMutation({ onSuccess: () => { toast.success("Driver confirmed"); onRefresh(); }, onError: (e: { message: string }) => toast.error(e.message) });
  const markDelivered = trpc.catering.markDelivered.useMutation({ onSuccess: () => { toast.success("Marked as delivered"); onRefresh(); }, onError: (e: { message: string }) => toast.error(e.message) });

  const allKitchenChecked = packingItems.length > 0 && packingItems.every(i => i.kitchenChecked);
  const allDriverChecked = packingItems.length > 0 && packingItems.every(i => i.driverChecked);

  const formatDate = (d: string) => {
    const [y, m, day] = d.split("-");
    return new Date(parseInt(y), parseInt(m) - 1, parseInt(day)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  };

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="p-4 cursor-pointer hover:bg-gray-50 transition-colors" onClick={() => setExpanded(!expanded)}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold text-base">{event.eventName}</h3>
                <StatusBadge status={event.packingStatus} />
                {event.eventType && event.eventType !== "general" && (
                  <span className="text-xs bg-purple-100 text-purple-700 border border-purple-200 rounded-full px-2 py-0.5 capitalize">{event.eventType}</span>
                )}
              </div>
              <div className="flex items-center gap-3 mt-1 text-sm text-gray-600 flex-wrap">
                <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{formatDate(event.eventDate)}{event.eventTime && ` at ${event.eventTime}`}</span>
                {event.guestCount && <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{event.guestCount} guests</span>}
                {event.orderTotal && <span className="font-semibold text-green-700">${parseFloat(event.orderTotal).toFixed(2)}</span>}
              </div>
              <div className="flex items-center gap-3 mt-0.5 text-sm text-gray-500 flex-wrap">
                <span>{event.clientName}</span>
                {event.clientPhone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{event.clientPhone}</span>}
                {event.deliveryAddress && <span className="flex items-center gap-1 truncate"><MapPin className="w-3 h-3 shrink-0" />{event.deliveryAddress}</span>}
              </div>
            </div>
            <div className="shrink-0 text-gray-400 mt-1">
              {expanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </div>
          </div>
        </div>

        {expanded && (
          <div className="border-t px-4 pb-4 pt-3 space-y-4">
            {event.menuSummary && (
              <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">{event.menuSummary}</p>
            )}

            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                <Package className="w-4 h-4" /> Packing List
                <span className="text-xs font-normal text-gray-400">
                  ({packingItems.filter(i => i.kitchenChecked).length}/{packingItems.length} kitchen · {packingItems.filter(i => i.driverChecked).length}/{packingItems.length} driver)
                </span>
              </h4>
              <div className="space-y-1.5">
                {packingItems.map((item) => (
                  <div key={item.id} className="flex items-center gap-2 text-sm bg-gray-50 rounded-lg px-3 py-2">
                    <button onClick={() => updateItem.mutate({ id: item.id, kitchenChecked: !item.kitchenChecked })}
                      className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${item.kitchenChecked ? "bg-amber-500 border-amber-500 text-white" : "border-gray-300 hover:border-amber-400"}`}
                      title="Kitchen check">
                      {item.kitchenChecked && <Check className="w-3 h-3" />}
                    </button>
                    <button onClick={() => updateItem.mutate({ id: item.id, driverChecked: !item.driverChecked })}
                      className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${item.driverChecked ? "bg-blue-500 border-blue-500 text-white" : "border-gray-300 hover:border-blue-400"}`}
                      title="Driver check">
                      {item.driverChecked && <Check className="w-3 h-3" />}
                    </button>
                    <span className={`flex-1 ${item.kitchenChecked && item.driverChecked ? "line-through text-gray-400" : ""}`}>{item.itemName}</span>
                    <span className="text-gray-500 shrink-0">{item.quantity} {item.unit}</span>
                    {item.notes && <span className="text-gray-400 text-xs shrink-0">({item.notes})</span>}
                    <button onClick={() => deleteItem.mutate({ id: item.id })} className="text-gray-300 hover:text-red-400 shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 mt-2">
                <Input placeholder="Item name" value={newItem.itemName} onChange={e => setNewItem(p => ({ ...p, itemName: e.target.value }))} className="flex-1 h-8 text-sm" />
                <Input placeholder="Qty" type="number" value={newItem.quantity} onChange={e => setNewItem(p => ({ ...p, quantity: e.target.value }))} className="w-16 h-8 text-sm" />
                <Input placeholder="Unit" value={newItem.unit} onChange={e => setNewItem(p => ({ ...p, unit: e.target.value }))} className="w-20 h-8 text-sm" />
                <Button size="sm" variant="outline" onClick={() => {
                  if (!newItem.itemName) return;
                  addItem.mutate({ eventId: event.id, itemName: newItem.itemName, quantity: newItem.quantity, unit: newItem.unit });
                  setNewItem({ itemName: "", quantity: "1", unit: "each" });
                }}><Plus className="w-3.5 h-3.5" /></Button>
              </div>
              <div className="flex gap-4 text-xs text-gray-400 mt-2">
                <span><span className="inline-block w-3 h-3 rounded border-2 border-amber-500 bg-amber-500 mr-1" />Amber = Kitchen packed</span>
                <span><span className="inline-block w-3 h-3 rounded border-2 border-blue-500 bg-blue-500 mr-1" />Blue = Driver received</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {event.packingStatus === "pending" && (
                <Button size="sm" onClick={() => kitchenConfirm.mutate({ eventId: event.id, confirmedBy: user?.name ?? "Staff" })}
                  disabled={!allKitchenChecked || kitchenConfirm.isPending}
                  className="bg-amber-500 hover:bg-amber-600 text-white">
                  <Package className="w-3.5 h-3.5 mr-1" />
                  {allKitchenChecked ? "Confirm Kitchen Packed" : `Check all items (${packingItems.filter(i => i.kitchenChecked).length}/${packingItems.length})`}
                </Button>
              )}
              {event.packingStatus === "kitchen_confirmed" && (
                <Button size="sm" onClick={() => driverConfirm.mutate({ eventId: event.id, confirmedBy: user?.name ?? "Driver" })}
                  disabled={!allDriverChecked || driverConfirm.isPending}
                  className="bg-blue-500 hover:bg-blue-600 text-white">
                  <Truck className="w-3.5 h-3.5 mr-1" />
                  {allDriverChecked ? "Confirm Driver Received" : `Driver check all (${packingItems.filter(i => i.driverChecked).length}/${packingItems.length})`}
                </Button>
              )}
              {event.packingStatus === "driver_confirmed" && (
                <Button size="sm" onClick={() => markDelivered.mutate({ eventId: event.id, driverName: user?.name ?? "Driver" })}
                  disabled={markDelivered.isPending} className="bg-green-500 hover:bg-green-600 text-white">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Mark Delivered
                </Button>
              )}
              {event.packingStatus === "delivered" && (
                <span className="text-sm text-green-600 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Delivered {event.deliveredAt ? new Date(event.deliveredAt).toLocaleDateString() : ""}
                </span>
              )}
            </div>

            {(event.kitchenConfirmedAt || event.driverConfirmedAt) && (
              <div className="text-xs text-gray-400 space-y-0.5">
                {event.kitchenConfirmedAt && <p>Kitchen confirmed by {event.kitchenConfirmedBy} at {new Date(event.kitchenConfirmedAt).toLocaleString()}</p>}
                {event.driverConfirmedAt && <p>Driver confirmed by {event.driverConfirmedBy} at {new Date(event.driverConfirmedAt).toLocaleString()}</p>}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────
export default function PackingListsPage() {
  const [filter, setFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [prefillData, setPrefillData] = useState<ExtractedData | null>(null);

  const { data: events = [], refetch } = trpc.catering.listEvents.useQuery({ restaurantSlug: "sangrias" });

  const typedEvents = events as unknown as CateringEvent[];
  const filtered = filter === "all" ? typedEvents : typedEvents.filter(e => e.packingStatus === filter);

  const counts = {
    all: typedEvents.length,
    pending: typedEvents.filter(e => e.packingStatus === "pending").length,
    kitchen_confirmed: typedEvents.filter(e => e.packingStatus === "kitchen_confirmed").length,
    driver_confirmed: typedEvents.filter(e => e.packingStatus === "driver_confirmed").length,
    delivered: typedEvents.filter(e => e.packingStatus === "delivered").length,
  };

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-6 h-6 text-amber-500" />
          <h1 className="text-xl font-bold">Packing Lists</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowAI(true)}>
            <Sparkles className="w-4 h-4 mr-1.5 text-amber-500" /> AI Import
          </Button>
          <Button size="sm" onClick={() => { setPrefillData(null); setShowCreate(true); }}
            className="bg-amber-500 hover:bg-amber-600 text-white">
            <Plus className="w-4 h-4 mr-1.5" /> New Event
          </Button>
        </div>
      </div>

      <div className="flex gap-1.5 flex-wrap">
        {[
          { key: "all", label: "All" },
          { key: "pending", label: "Pending" },
          { key: "kitchen_confirmed", label: "Kitchen ✓" },
          { key: "driver_confirmed", label: "Driver ✓" },
          { key: "delivered", label: "Delivered" },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setFilter(key)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${filter === key ? "bg-amber-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
            {label} <span className="opacity-70">{counts[key as keyof typeof counts]}</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No events found</p>
          <p className="text-sm mt-1">Create a new event or use AI Import to get started</p>
          <div className="flex gap-2 justify-center mt-4">
            <Button variant="outline" size="sm" onClick={() => setShowAI(true)}>
              <Sparkles className="w-4 h-4 mr-1.5 text-amber-500" /> AI Import
            </Button>
            <Button size="sm" onClick={() => { setPrefillData(null); setShowCreate(true); }}
              className="bg-amber-500 hover:bg-amber-600 text-white">
              <Plus className="w-4 h-4 mr-1.5" /> New Event
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(event => (
            <EventCard key={event.id} event={event} onRefresh={refetch} />
          ))}
        </div>
      )}

      <AIExtractionDialog open={showAI} onClose={() => setShowAI(false)}
        onImport={data => { setPrefillData(data); setShowAI(false); setShowCreate(true); }} />
      <CreateEventDialog open={showCreate} onClose={() => { setShowCreate(false); setPrefillData(null); }}
        onCreated={refetch} prefill={prefillData} />
    </div>
  );
}
