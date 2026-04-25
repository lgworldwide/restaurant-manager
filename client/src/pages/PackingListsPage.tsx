import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  ClipboardList, Plus, ChevronDown, ChevronRight, CheckCircle2,
  Truck, Clock, Package, Trash2, Edit2, MapPin, Users, Calendar,
  Phone, Mail, Check,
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

function CreateEventDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({
    eventName: "", clientName: "", clientPhone: "", clientEmail: "",
    eventDate: "", eventTime: "", guestCount: "", deliveryType: "pickup" as "pickup" | "delivery",
    deliveryAddress: "", deliveryNotes: "", menuSummary: "",
  });

  const createMutation = trpc.catering.createEvent.useMutation({
    onSuccess: () => { toast.success("Event created"); onCreated(); onClose(); setForm({ eventName: "", clientName: "", clientPhone: "", clientEmail: "", eventDate: "", eventTime: "", guestCount: "", deliveryType: "pickup", deliveryAddress: "", deliveryNotes: "", menuSummary: "" }); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-amber-600" /> New Catering Event
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-sm font-medium">Event Name *</label>
              <Input value={form.eventName} onChange={f("eventName")} placeholder="e.g., Smith Wedding" className="mt-1" />
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium">Client Name *</label>
              <Input value={form.clientName} onChange={f("clientName")} placeholder="Full name" className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Phone</label>
              <Input value={form.clientPhone} onChange={f("clientPhone")} placeholder="(555) 000-0000" className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Email</label>
              <Input value={form.clientEmail} onChange={f("clientEmail")} placeholder="client@email.com" className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Event Date *</label>
              <Input type="date" value={form.eventDate} onChange={f("eventDate")} className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Event Time</label>
              <Input type="time" value={form.eventTime} onChange={f("eventTime")} className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Guest Count</label>
              <Input type="number" min="1" value={form.guestCount} onChange={f("guestCount")} placeholder="50" className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Type</label>
              <select
                value={form.deliveryType}
                onChange={e => setForm(p => ({ ...p, deliveryType: e.target.value as "pickup" | "delivery" }))}
                className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-background"
              >
                <option value="pickup">Pickup</option>
                <option value="delivery">Delivery</option>
              </select>
            </div>
            {form.deliveryType === "delivery" && (
              <div className="col-span-2">
                <label className="text-sm font-medium">Delivery Address</label>
                <Input value={form.deliveryAddress} onChange={f("deliveryAddress")} placeholder="123 Main St, City, State" className="mt-1" />
              </div>
            )}
            <div className="col-span-2">
              <label className="text-sm font-medium">Menu Summary</label>
              <textarea
                value={form.menuSummary}
                onChange={f("menuSummary")}
                placeholder="e.g., Taco Bar for 50, Fajita Bar add-on, 3 pints queso..."
                className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-background resize-none h-20"
              />
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium">Delivery / Special Notes</label>
              <textarea
                value={form.deliveryNotes}
                onChange={f("deliveryNotes")}
                placeholder="Gate code, parking instructions, special requests..."
                className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-background resize-none h-16"
              />
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <Button
              onClick={() => createMutation.mutate({
                ...form,
                guestCount: form.guestCount ? parseInt(form.guestCount) : undefined,
                restaurantSlug: "sangrias",
              })}
              disabled={createMutation.isPending || !form.eventName || !form.clientName || !form.eventDate}
              className="flex-1"
            >
              {createMutation.isPending ? "Creating..." : "Create Event"}
            </Button>
            <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AddItemDialog({ eventId, open, onClose, onAdded }: { eventId: number; open: boolean; onClose: () => void; onAdded: () => void }) {
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("each");
  const [notes, setNotes] = useState("");

  const addMutation = trpc.catering.addPackingItem.useMutation({
    onSuccess: () => { toast.success("Item added"); onAdded(); onClose(); setItemName(""); setQuantity("1"); setUnit("each"); setNotes(""); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add Packing Item</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 pt-2">
          <div>
            <label className="text-sm font-medium">Item Name *</label>
            <Input value={itemName} onChange={e => setItemName(e.target.value)} placeholder="e.g., Guacamole" className="mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">Quantity</label>
              <Input type="number" min="0" step="0.5" value={quantity} onChange={e => setQuantity(e.target.value)} className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Unit</label>
              <Input value={unit} onChange={e => setUnit(e.target.value)} placeholder="each, lb, pint..." className="mt-1" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">Notes</label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional..." className="mt-1" />
          </div>
          <div className="flex gap-2 pt-1">
            <Button
              onClick={() => addMutation.mutate({ eventId, itemName, quantity, unit, notes: notes || undefined })}
              disabled={addMutation.isPending || !itemName}
              className="flex-1"
            >
              {addMutation.isPending ? "Adding..." : "Add Item"}
            </Button>
            <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PackingListDetail({ event, onClose, onRefresh }: { event: CateringEvent; onClose: () => void; onRefresh: () => void }) {
  const { user } = useAuth();
  const [showAddItem, setShowAddItem] = useState(false);

  const { data, refetch } = trpc.catering.getEvent.useQuery({ id: event.id });
  const packingItems = (data?.packingItems ?? []) as PackingItem[];

  const updateItemMutation = trpc.catering.updatePackingItem.useMutation({
    onSuccess: () => refetch(),
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const deleteItemMutation = trpc.catering.deletePackingItem.useMutation({
    onSuccess: () => refetch(),
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const kitchenConfirmMutation = trpc.catering.kitchenConfirm.useMutation({
    onSuccess: () => { toast.success("Kitchen confirmation saved!"); refetch(); onRefresh(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const driverConfirmMutation = trpc.catering.driverConfirm.useMutation({
    onSuccess: () => { toast.success("Driver confirmation saved!"); refetch(); onRefresh(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const markDeliveredMutation = trpc.catering.markDelivered.useMutation({
    onSuccess: () => { toast.success("Marked as delivered!"); refetch(); onRefresh(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const allKitchenChecked = packingItems.length > 0 && packingItems.every(i => i.kitchenChecked);
  const allDriverChecked = packingItems.length > 0 && packingItems.every(i => i.driverChecked);
  const status = event.packingStatus;

  const userName = user?.name ?? user?.email ?? "Staff";

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-amber-600" />
            <span className="truncate">{event.eventName}</span>
            <StatusBadge status={status} />
          </DialogTitle>
        </DialogHeader>

        {/* Event details */}
        <div className="grid grid-cols-2 gap-2 text-sm bg-muted/30 rounded-lg p-3 mt-1">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Users className="w-3.5 h-3.5" /> <span className="font-medium text-foreground">{event.clientName}</span>
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Calendar className="w-3.5 h-3.5" /> {event.eventDate}{event.eventTime ? ` @ ${event.eventTime}` : ""}
          </div>
          {event.clientPhone && (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Phone className="w-3.5 h-3.5" /> {event.clientPhone}
            </div>
          )}
          {event.guestCount && (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Users className="w-3.5 h-3.5" /> {event.guestCount} guests
            </div>
          )}
          {event.deliveryAddress && (
            <div className="flex items-center gap-1.5 text-muted-foreground col-span-2">
              <MapPin className="w-3.5 h-3.5 shrink-0" /> {event.deliveryAddress}
            </div>
          )}
          {event.menuSummary && (
            <div className="col-span-2 text-muted-foreground italic text-xs border-t border-border pt-2 mt-1">
              {event.menuSummary}
            </div>
          )}
        </div>

        {/* Two-step approval progress */}
        <div className="flex items-center gap-2 mt-3">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${status !== "pending" ? "bg-amber-50 text-amber-800 border-amber-200" : "bg-muted text-muted-foreground border-border"}`}>
            <Package className="w-3.5 h-3.5" /> Step 1: Kitchen Packed
            {status !== "pending" && <Check className="w-3 h-3 ml-0.5" />}
          </div>
          <div className="w-6 h-px bg-border" />
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${status === "driver_confirmed" || status === "delivered" ? "bg-blue-50 text-blue-800 border-blue-200" : "bg-muted text-muted-foreground border-border"}`}>
            <Truck className="w-3.5 h-3.5" /> Step 2: Driver Received
            {(status === "driver_confirmed" || status === "delivered") && <Check className="w-3 h-3 ml-0.5" />}
          </div>
          <div className="w-6 h-px bg-border" />
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${status === "delivered" ? "bg-green-50 text-green-800 border-green-200" : "bg-muted text-muted-foreground border-border"}`}>
            <CheckCircle2 className="w-3.5 h-3.5" /> Delivered
            {status === "delivered" && <Check className="w-3 h-3 ml-0.5" />}
          </div>
        </div>

        {/* Packing items */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-foreground">Packing List ({packingItems.length} items)</h3>
            {status === "pending" && (
              <Button size="sm" variant="outline" onClick={() => setShowAddItem(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Item
              </Button>
            )}
          </div>

          {packingItems.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground border border-dashed border-border rounded-lg">
              <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No items yet. Add items to the packing list.</p>
            </div>
          ) : (
            <div className="border border-border rounded-lg overflow-hidden">
              {/* Kitchen check column header */}
              <div className="grid grid-cols-[1fr_80px_80px_32px] gap-2 px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wide bg-muted/20 border-b border-border">
                <div>Item</div>
                <div className="text-center">Kitchen ✓</div>
                <div className="text-center">Driver ✓</div>
                <div></div>
              </div>
              <div className="divide-y divide-border">
                {packingItems.map(item => (
                  <div key={item.id} className="grid grid-cols-[1fr_80px_80px_32px] items-center gap-2 px-3 py-2.5 hover:bg-muted/10 transition-colors">
                    <div>
                      <span className="text-sm text-foreground">{item.itemName}</span>
                      <span className="text-xs text-muted-foreground ml-2">{parseFloat(item.quantity) % 1 === 0 ? parseInt(item.quantity) : parseFloat(item.quantity)} {item.unit}</span>
                      {item.notes && <p className="text-xs text-muted-foreground italic mt-0.5">{item.notes}</p>}
                    </div>
                    {/* Kitchen check */}
                    <div className="flex justify-center">
                      <button
                        onClick={() => {
                          if (status !== "pending" && status !== "kitchen_confirmed") return;
                          updateItemMutation.mutate({ id: item.id, kitchenChecked: !item.kitchenChecked });
                        }}
                        disabled={status !== "pending" && status !== "kitchen_confirmed"}
                        className={`w-7 h-7 rounded border-2 flex items-center justify-center transition-colors ${
                          item.kitchenChecked
                            ? "bg-amber-500 border-amber-500 text-white"
                            : "border-border hover:border-amber-400"
                        } disabled:opacity-40 disabled:cursor-not-allowed`}
                      >
                        {item.kitchenChecked && <Check className="w-4 h-4" />}
                      </button>
                    </div>
                    {/* Driver check */}
                    <div className="flex justify-center">
                      <button
                        onClick={() => {
                          if (status !== "kitchen_confirmed" && status !== "driver_confirmed") return;
                          updateItemMutation.mutate({ id: item.id, driverChecked: !item.driverChecked });
                        }}
                        disabled={status !== "kitchen_confirmed" && status !== "driver_confirmed"}
                        className={`w-7 h-7 rounded border-2 flex items-center justify-center transition-colors ${
                          item.driverChecked
                            ? "bg-blue-500 border-blue-500 text-white"
                            : "border-border hover:border-blue-400"
                        } disabled:opacity-40 disabled:cursor-not-allowed`}
                      >
                        {item.driverChecked && <Check className="w-4 h-4" />}
                      </button>
                    </div>
                    {/* Delete */}
                    <button
                      onClick={() => deleteItemMutation.mutate({ id: item.id })}
                      disabled={status !== "pending"}
                      className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-border">
          {status === "pending" && (
            <Button
              onClick={() => kitchenConfirmMutation.mutate({ eventId: event.id, confirmedBy: userName })}
              disabled={kitchenConfirmMutation.isPending || packingItems.length === 0}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Package className="w-4 h-4 mr-1.5" />
              {kitchenConfirmMutation.isPending ? "Confirming..." : "Kitchen: All Packed ✓"}
            </Button>
          )}
          {status === "kitchen_confirmed" && (
            <Button
              onClick={() => driverConfirmMutation.mutate({ eventId: event.id, confirmedBy: userName })}
              disabled={driverConfirmMutation.isPending || !allDriverChecked}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Truck className="w-4 h-4 mr-1.5" />
              {driverConfirmMutation.isPending ? "Confirming..." : "Driver: Order Received ✓"}
            </Button>
          )}
          {status === "driver_confirmed" && event.deliveryType === "delivery" && (
            <Button
              onClick={() => markDeliveredMutation.mutate({ eventId: event.id, driverName: userName })}
              disabled={markDeliveredMutation.isPending}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              {markDeliveredMutation.isPending ? "Marking..." : "Mark as Delivered ✓"}
            </Button>
          )}
          {status === "driver_confirmed" && event.deliveryType === "pickup" && (
            <Button
              onClick={() => markDeliveredMutation.mutate({ eventId: event.id, driverName: userName })}
              disabled={markDeliveredMutation.isPending}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              {markDeliveredMutation.isPending ? "Marking..." : "Mark as Picked Up ✓"}
            </Button>
          )}
          <Button variant="outline" onClick={onClose} className="ml-auto">Close</Button>
        </div>

        {/* Confirmation timestamps */}
        {(event.kitchenConfirmedBy || event.driverConfirmedBy) && (
          <div className="mt-2 text-xs text-muted-foreground space-y-0.5">
            {event.kitchenConfirmedBy && (
              <p>Kitchen confirmed by <span className="font-medium">{event.kitchenConfirmedBy}</span>
                {event.kitchenConfirmedAt && ` at ${new Date(event.kitchenConfirmedAt).toLocaleString()}`}</p>
            )}
            {event.driverConfirmedBy && (
              <p>Driver confirmed by <span className="font-medium">{event.driverConfirmedBy}</span>
                {event.driverConfirmedAt && ` at ${new Date(event.driverConfirmedAt).toLocaleString()}`}</p>
            )}
          </div>
        )}
      </DialogContent>

      {showAddItem && (
        <AddItemDialog
          eventId={event.id}
          open={showAddItem}
          onClose={() => setShowAddItem(false)}
          onAdded={() => refetch()}
        />
      )}
    </Dialog>
  );
}

export default function PackingListsPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CateringEvent | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: events = [], refetch } = trpc.catering.listEvents.useQuery({ restaurantSlug: "sangrias" });

  const filtered = (events as CateringEvent[]).filter(e =>
    statusFilter === "all" || e.packingStatus === statusFilter
  );

  const counts = {
    all: (events as CateringEvent[]).length,
    pending: (events as CateringEvent[]).filter(e => e.packingStatus === "pending").length,
    kitchen_confirmed: (events as CateringEvent[]).filter(e => e.packingStatus === "kitchen_confirmed").length,
    driver_confirmed: (events as CateringEvent[]).filter(e => e.packingStatus === "driver_confirmed").length,
    delivered: (events as CateringEvent[]).filter(e => e.packingStatus === "delivered").length,
  };

  return (
    <div className="p-4 md:p-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <ClipboardList className="w-7 h-7 text-amber-600 shrink-0" />
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-foreground">Packing Lists</h1>
            <p className="text-muted-foreground text-sm">Sangrias — Two-step catering order verification</p>
          </div>
        </div>
        <Button onClick={() => setShowCreate(true)} className="shrink-0">
          <Plus className="w-4 h-4 mr-1.5" /> New Event
        </Button>
      </div>

      {/* Status filter tabs */}
      <div className="flex gap-1.5 flex-wrap mb-4">
        {[
          { key: "all", label: "All" },
          { key: "pending", label: "Pending" },
          { key: "kitchen_confirmed", label: "Kitchen ✓" },
          { key: "driver_confirmed", label: "Driver ✓" },
          { key: "delivered", label: "Delivered" },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              statusFilter === tab.key
                ? "bg-amber-600 text-white border-amber-600"
                : "bg-background text-muted-foreground border-border hover:border-amber-400 hover:text-foreground"
            }`}
          >
            {tab.label} {counts[tab.key as keyof typeof counts] > 0 && (
              <span className={`ml-1 ${statusFilter === tab.key ? "opacity-80" : "opacity-60"}`}>
                ({counts[tab.key as keyof typeof counts]})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Event list */}
      {filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground border border-dashed border-border rounded-lg">
          <ClipboardList className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No events{statusFilter !== "all" ? ` with status "${STATUS_CONFIG[statusFilter]?.label}"` : ""}.</p>
          <p className="text-xs mt-1">Click "New Event" to create a catering event and packing list.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(event => {
            const e = event as CateringEvent;
            return (
              <Card key={e.id} className="border-border hover:border-amber-300 transition-colors cursor-pointer" onClick={() => setSelectedEvent(e)}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground">{e.eventName}</span>
                        <StatusBadge status={e.packingStatus} />
                        {e.deliveryType === "delivery" && (
                          <span className="inline-flex items-center gap-1 text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5">
                            <Truck className="w-3 h-3" /> Delivery
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {e.clientName}</span>
                        <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {e.eventDate}{e.eventTime ? ` @ ${e.eventTime}` : ""}</span>
                        {e.guestCount && <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {e.guestCount} guests</span>}
                        {e.assignedDriverName && <span className="flex items-center gap-1"><Truck className="w-3.5 h-3.5" /> {e.assignedDriverName}</span>}
                      </div>
                      {e.deliveryAddress && (
                        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" /> {e.deliveryAddress}
                        </p>
                      )}
                    </div>
                    <Edit2 className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {showCreate && (
        <CreateEventDialog
          open={showCreate}
          onClose={() => setShowCreate(false)}
          onCreated={() => refetch()}
        />
      )}

      {selectedEvent && (
        <PackingListDetail
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onRefresh={() => refetch()}
        />
      )}
    </div>
  );
}
