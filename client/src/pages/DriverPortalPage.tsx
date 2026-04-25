import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Truck, MapPin, Users, Calendar, Phone, Mail,
  Package, CheckCircle2, Clock, Check, ClipboardList,
  ChevronRight, AlertCircle,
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

function StatusPill({ status }: { status: string }) {
  const cfg: Record<string, { label: string; cls: string }> = {
    pending:           { label: "Pending",           cls: "bg-gray-100 text-gray-700 border-gray-200" },
    kitchen_confirmed: { label: "Ready for Pickup",  cls: "bg-amber-100 text-amber-800 border-amber-200" },
    driver_confirmed:  { label: "In Transit",        cls: "bg-blue-100 text-blue-800 border-blue-200" },
    delivered:         { label: "Delivered",          cls: "bg-green-100 text-green-800 border-green-200" },
  };
  const c = cfg[status] ?? cfg.pending;
  return (
    <span className={`inline-flex items-center text-xs font-medium border rounded-full px-2 py-0.5 ${c.cls}`}>
      {c.label}
    </span>
  );
}

function DeliveryCard({ event, onOpen }: { event: CateringEvent; onOpen: () => void }) {
  const isReady = event.packingStatus === "kitchen_confirmed";
  const isInTransit = event.packingStatus === "driver_confirmed";
  const isDelivered = event.packingStatus === "delivered";

  return (
    <Card
      className={`border cursor-pointer transition-all hover:shadow-md ${
        isReady ? "border-amber-300 bg-amber-50/30" :
        isInTransit ? "border-blue-300 bg-blue-50/30" :
        isDelivered ? "border-green-300 bg-green-50/20 opacity-70" :
        "border-border"
      }`}
      onClick={onOpen}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="font-semibold text-foreground">{event.eventName}</span>
              <StatusPill status={event.packingStatus} />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {event.clientName}</span>
              <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {event.eventDate}{event.eventTime ? ` @ ${event.eventTime}` : ""}</span>
              {event.guestCount && <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {event.guestCount} guests</span>}
            </div>
            {event.deliveryAddress && (
              <p className="text-sm text-foreground mt-1.5 flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>{event.deliveryAddress}</span>
              </p>
            )}
            {event.assignedDriverName && (
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                <Truck className="w-3 h-3" /> Assigned to: <span className="font-medium">{event.assignedDriverName}</span>
              </p>
            )}
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 mt-1" />
        </div>
      </CardContent>
    </Card>
  );
}

function DeliveryDetail({ event, onClose, onRefresh }: { event: CateringEvent; onClose: () => void; onRefresh: () => void }) {
  const { user } = useAuth();
  const [driverName, setDriverName] = useState(event.assignedDriverName ?? user?.name ?? "");
  const [deliveryNotes, setDeliveryNotes] = useState("");

  const { data, refetch } = trpc.catering.getEvent.useQuery({ id: event.id });
  const packingItems = (data?.packingItems ?? []) as PackingItem[];
  const liveEvent = (data?.event ?? event) as CateringEvent;

  const claimMutation = trpc.catering.claimDelivery.useMutation({
    onSuccess: () => { toast.success("Delivery claimed!"); refetch(); onRefresh(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const updateItemMutation = trpc.catering.updatePackingItem.useMutation({
    onSuccess: () => refetch(),
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const driverConfirmMutation = trpc.catering.driverConfirm.useMutation({
    onSuccess: () => { toast.success("Order received — ready to go!"); refetch(); onRefresh(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const markDeliveredMutation = trpc.catering.markDelivered.useMutation({
    onSuccess: () => { toast.success("Delivery complete!"); refetch(); onRefresh(); onClose(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const status = liveEvent.packingStatus;
  const allDriverChecked = packingItems.length > 0 && packingItems.every(i => i.driverChecked);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-amber-600" />
            <span className="truncate">{liveEvent.eventName}</span>
          </DialogTitle>
        </DialogHeader>

        {/* Status banner */}
        {status === "pending" && (
          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm text-gray-700">
            <Clock className="w-4 h-4 shrink-0" />
            <span>This order is still being packed by the kitchen. Check back when it's ready.</span>
          </div>
        )}
        {status === "kitchen_confirmed" && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
            <Package className="w-4 h-4 shrink-0" />
            <span>Order is packed and ready for pickup! Verify all items below, then confirm receipt.</span>
          </div>
        )}
        {status === "driver_confirmed" && (
          <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
            <Truck className="w-4 h-4 shrink-0" />
            <span>Order is in transit. Mark as delivered when you arrive.</span>
          </div>
        )}
        {status === "delivered" && (
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Delivery complete! {liveEvent.deliveredAt && `Delivered at ${new Date(liveEvent.deliveredAt).toLocaleString()}`}</span>
          </div>
        )}

        {/* Event info */}
        <div className="space-y-2 text-sm mt-1">
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Users className="w-3.5 h-3.5" /> <span className="font-medium text-foreground">{liveEvent.clientName}</span>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Calendar className="w-3.5 h-3.5" /> {liveEvent.eventDate}{liveEvent.eventTime ? ` @ ${liveEvent.eventTime}` : ""}
            </div>
            {liveEvent.clientPhone && (
              <a href={`tel:${liveEvent.clientPhone}`} className="flex items-center gap-1.5 text-blue-600 hover:underline">
                <Phone className="w-3.5 h-3.5" /> {liveEvent.clientPhone}
              </a>
            )}
            {liveEvent.clientEmail && (
              <a href={`mailto:${liveEvent.clientEmail}`} className="flex items-center gap-1.5 text-blue-600 hover:underline truncate">
                <Mail className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{liveEvent.clientEmail}</span>
              </a>
            )}
          </div>

          {liveEvent.deliveryAddress && (
            <div className="bg-muted/40 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Delivery Address</p>
                  <p className="text-muted-foreground">{liveEvent.deliveryAddress}</p>
                  <a
                    href={`https://maps.google.com/?q=${encodeURIComponent(liveEvent.deliveryAddress)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-600 hover:underline mt-0.5 inline-block"
                    onClick={e => e.stopPropagation()}
                  >
                    Open in Maps →
                  </a>
                </div>
              </div>
            </div>
          )}

          {liveEvent.deliveryNotes && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <p className="text-xs font-medium text-amber-800 mb-0.5">Special Instructions</p>
              <p className="text-sm text-amber-900">{liveEvent.deliveryNotes}</p>
            </div>
          )}

          {liveEvent.menuSummary && (
            <div className="text-xs text-muted-foreground italic border-t border-border pt-2">
              {liveEvent.menuSummary}
            </div>
          )}
        </div>

        {/* Packing list */}
        {packingItems.length > 0 && (
          <div className="mt-3">
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 text-amber-600" />
              Packing List ({packingItems.length} items)
            </h3>
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="grid grid-cols-[1fr_80px] gap-2 px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wide bg-muted/20 border-b border-border">
                <div>Item</div>
                <div className="text-center">Verify ✓</div>
              </div>
              <div className="divide-y divide-border">
                {packingItems.map(item => (
                  <div key={item.id} className="grid grid-cols-[1fr_80px] items-center gap-2 px-3 py-2.5 hover:bg-muted/10">
                    <div>
                      <span className={`text-sm ${item.driverChecked ? "line-through text-muted-foreground" : "text-foreground"}`}>
                        {item.itemName}
                      </span>
                      <span className="text-xs text-muted-foreground ml-2">
                        {parseFloat(item.quantity) % 1 === 0 ? parseInt(item.quantity) : parseFloat(item.quantity)} {item.unit}
                      </span>
                      {item.notes && <p className="text-xs text-muted-foreground italic mt-0.5">{item.notes}</p>}
                    </div>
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
                  </div>
                ))}
              </div>
            </div>
            {status === "kitchen_confirmed" && !allDriverChecked && (
              <p className="text-xs text-amber-700 mt-1.5 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> Check off each item to confirm you received it before confirming.
              </p>
            )}
          </div>
        )}

        {/* Driver name input */}
        {(status === "kitchen_confirmed" || status === "driver_confirmed") && (
          <div className="mt-3">
            <label className="text-sm font-medium">Your Name (Driver)</label>
            <Input
              value={driverName}
              onChange={e => setDriverName(e.target.value)}
              placeholder="Enter your name"
              className="mt-1"
            />
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-col gap-2 mt-4 pt-3 border-t border-border">
          {status === "kitchen_confirmed" && !liveEvent.assignedDriverName && (
            <Button
              variant="outline"
              onClick={() => claimMutation.mutate({ eventId: liveEvent.id, driverName: driverName || "Driver" })}
              disabled={claimMutation.isPending || !driverName}
            >
              <Truck className="w-4 h-4 mr-1.5" />
              {claimMutation.isPending ? "Claiming..." : "Claim This Delivery"}
            </Button>
          )}
          {status === "kitchen_confirmed" && (
            <Button
              onClick={() => driverConfirmMutation.mutate({ eventId: liveEvent.id, confirmedBy: driverName || "Driver" })}
              disabled={driverConfirmMutation.isPending || !driverName}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Package className="w-4 h-4 mr-1.5" />
              {driverConfirmMutation.isPending ? "Confirming..." : "Confirm Order Received ✓"}
            </Button>
          )}
          {status === "driver_confirmed" && liveEvent.deliveryType === "delivery" && (
            <Button
              onClick={() => markDeliveredMutation.mutate({ eventId: liveEvent.id, driverName: driverName || "Driver", notes: deliveryNotes || undefined })}
              disabled={markDeliveredMutation.isPending || !driverName}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              {markDeliveredMutation.isPending ? "Marking..." : "Mark as Delivered ✓"}
            </Button>
          )}
          {status === "driver_confirmed" && liveEvent.deliveryType === "pickup" && (
            <Button
              onClick={() => markDeliveredMutation.mutate({ eventId: liveEvent.id, driverName: driverName || "Driver" })}
              disabled={markDeliveredMutation.isPending || !driverName}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              {markDeliveredMutation.isPending ? "Marking..." : "Mark as Picked Up ✓"}
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function DriverPortalPage() {
  const [selectedEvent, setSelectedEvent] = useState<CateringEvent | null>(null);
  const [activeTab, setActiveTab] = useState<"available" | "mine" | "all">("available");
  const { user } = useAuth();

  const { data: events = [], refetch } = trpc.catering.listEvents.useQuery({ restaurantSlug: "sangrias" });
  const allEvents = events as CateringEvent[];

  const myName = user?.name ?? user?.email ?? "";

  const available = allEvents.filter(e =>
    (e.packingStatus === "kitchen_confirmed" || e.packingStatus === "driver_confirmed") &&
    e.deliveryType === "delivery"
  );

  const mine = allEvents.filter(e =>
    e.assignedDriverName && myName && e.assignedDriverName.toLowerCase().includes(myName.toLowerCase())
  );

  const displayEvents = activeTab === "available" ? available : activeTab === "mine" ? mine : allEvents;

  const tabs = [
    { key: "available" as const, label: "Available", count: available.length },
    { key: "mine" as const, label: "My Deliveries", count: mine.length },
    { key: "all" as const, label: "All Events", count: allEvents.length },
  ];

  return (
    <div className="p-4 md:p-6 max-w-2xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <Truck className="w-7 h-7 text-amber-600 shrink-0" />
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground">Driver Portal</h1>
          <p className="text-muted-foreground text-sm">Sangrias — Catering delivery management</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <Card className="border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <Package className="w-4 h-4 text-amber-600" />
              <span className="text-xs text-muted-foreground">Ready</span>
            </div>
            <div className="text-2xl font-bold text-amber-700">
              {allEvents.filter(e => e.packingStatus === "kitchen_confirmed").length}
            </div>
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <Truck className="w-4 h-4 text-blue-600" />
              <span className="text-xs text-muted-foreground">In Transit</span>
            </div>
            <div className="text-2xl font-bold text-blue-700">
              {allEvents.filter(e => e.packingStatus === "driver_confirmed").length}
            </div>
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <span className="text-xs text-muted-foreground">Delivered</span>
            </div>
            <div className="text-2xl font-bold text-green-700">
              {allEvents.filter(e => e.packingStatus === "delivered").length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 mb-4">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              activeTab === tab.key
                ? "bg-amber-600 text-white border-amber-600"
                : "bg-background text-muted-foreground border-border hover:border-amber-400 hover:text-foreground"
            }`}
          >
            {tab.label}
            {tab.count > 0 && (
              <span className={`ml-1 ${activeTab === tab.key ? "opacity-80" : "opacity-60"}`}>
                ({tab.count})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Event list */}
      {displayEvents.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground border border-dashed border-border rounded-lg">
          <Truck className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">
            {activeTab === "available" ? "No deliveries available right now." :
             activeTab === "mine" ? "No deliveries assigned to you yet." :
             "No catering events found."}
          </p>
          {activeTab === "available" && (
            <p className="text-xs mt-1">Events will appear here once the kitchen confirms packing.</p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {displayEvents.map(event => (
            <DeliveryCard
              key={event.id}
              event={event as CateringEvent}
              onOpen={() => setSelectedEvent(event as CateringEvent)}
            />
          ))}
        </div>
      )}

      {selectedEvent && (
        <DeliveryDetail
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onRefresh={() => refetch()}
        />
      )}
    </div>
  );
}
