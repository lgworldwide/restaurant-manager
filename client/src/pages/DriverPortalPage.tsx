import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Truck, MapPin, Users, Calendar, Phone, Mail, Clock, CheckCircle2,
  Package, ChevronDown, ChevronRight, UserCheck, UserX, DollarSign,
  Navigation, Star, AlertCircle, Check, Car, Building2,
} from "lucide-react";
import { getLoginUrl } from "@/const";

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
  driverConfirmedAt: Date | null;
  deliveredAt: Date | null;
  assignedDriverName: string | null;
  vehicleNote: string | null;
  isPersonalCar: number | null;
}

interface StaffClaim {
  id: number;
  eventId: number;
  userId: string;
  userName: string;
  role: string;
  notes: string | null;
  claimedAt: string;
}

interface PackingItem {
  id: number;
  itemName: string;
  quantity: string;
  unit: string;
  notes: string | null;
  kitchenChecked: boolean;
  driverChecked: boolean;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  pending:           { label: "Packing Pending",  color: "text-gray-600",  bg: "bg-gray-100 border-gray-200" },
  kitchen_confirmed: { label: "Ready for Pickup", color: "text-amber-700", bg: "bg-amber-100 border-amber-200" },
  driver_confirmed:  { label: "In Transit",       color: "text-blue-700",  bg: "bg-blue-100 border-blue-200" },
  delivered:         { label: "Delivered",        color: "text-green-700", bg: "bg-green-100 border-green-200" },
};

const ROLE_OPTIONS = ["driver", "server", "setup crew", "bartender", "coordinator"];

function EventTypeTag({ type }: { type: string | null }) {
  if (!type || type === "general") return null;
  const colors: Record<string, string> = {
    wedding:       "bg-pink-100 text-pink-700 border-pink-200",
    corporate:     "bg-blue-100 text-blue-700 border-blue-200",
    birthday:      "bg-purple-100 text-purple-700 border-purple-200",
    "quinceañera": "bg-rose-100 text-rose-700 border-rose-200",
    graduation:    "bg-indigo-100 text-indigo-700 border-indigo-200",
    holiday:       "bg-red-100 text-red-700 border-red-200",
  };
  return (
    <span className={`text-xs font-medium border rounded-full px-2 py-0.5 capitalize ${colors[type] ?? "bg-gray-100 text-gray-600 border-gray-200"}`}>
      {type}
    </span>
  );
}

function formatDate(d: string) {
  const [y, m, day] = d.split("-");
  return new Date(parseInt(y), parseInt(m) - 1, parseInt(day)).toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric", year: "numeric",
  });
}

function daysUntil(d: string) {
  const [y, m, day] = d.split("-");
  const eventDate = new Date(parseInt(y), parseInt(m) - 1, parseInt(day));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff < 0) return `${Math.abs(diff)}d ago`;
  return `In ${diff} days`;
}

// ── Claim Shift Dialog ──────────────────────────────────────────────────────
function ClaimShiftDialog({ event, open, onClose, onClaimed }: {
  event: CateringEvent; open: boolean; onClose: () => void; onClaimed: () => void;
}) {
  const [role, setRole] = useState("driver");
  const [notes, setNotes] = useState("");

  const claimMutation = trpc.catering.claimShift.useMutation({
    onSuccess: () => { toast.success("Shift claimed! You're on the schedule."); onClaimed(); onClose(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Claim Shift</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
            <p className="font-semibold">{event.eventName}</p>
            <p className="text-gray-600">{event.clientName} · {formatDate(event.eventDate)}{event.eventTime && ` at ${event.eventTime}`}</p>
            {event.deliveryAddress && (
              <p className="text-gray-500 flex items-center gap-1"><MapPin className="w-3 h-3" />{event.deliveryAddress}</p>
            )}
            {event.guestCount && <p className="text-gray-500 flex items-center gap-1"><Users className="w-3 h-3" />{event.guestCount} guests</p>}
            {event.orderTotal && <p className="text-green-700 font-semibold">${parseFloat(event.orderTotal).toFixed(2)}</p>}
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1.5 block">Your Role</label>
            <div className="grid grid-cols-2 gap-2">
              {ROLE_OPTIONS.map(r => (
                <button key={r} onClick={() => setRole(r)}
                  className={`px-3 py-2 rounded-lg text-sm border transition-colors capitalize ${
                    role === r ? "bg-amber-500 text-white border-amber-500" : "border-gray-200 hover:border-amber-300 hover:bg-amber-50"
                  }`}>
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Notes (optional)</label>
            <input value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="e.g., I have a large vehicle, can help with setup..."
              className="w-full px-3 py-2 rounded-md border border-input bg-background text-sm" />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
            <Button
              onClick={() => claimMutation.mutate({ eventId: event.id, role, notes: notes || undefined })}
              disabled={claimMutation.isPending}
              className="flex-1 bg-amber-500 hover:bg-amber-600 text-white">
              {claimMutation.isPending ? "Claiming..." : "Claim Shift"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Event Card ──────────────────────────────────────────────────────────────
function EventCard({ event, currentUserId, currentUserName, onRefresh }: {
  event: CateringEvent;
  currentUserId: string | undefined;
  currentUserName: string | undefined;
  onRefresh: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showClaim, setShowClaim] = useState(false);

  const { data: claims = [] } = trpc.catering.listStaffClaims.useQuery({ eventId: event.id });
  const { data: eventData } = trpc.catering.getEvent.useQuery({ id: event.id }, { enabled: expanded });
  const packingItems: PackingItem[] = ((eventData as any)?.packingItems ?? []) as PackingItem[];

  const unclaimMutation = trpc.catering.unclaimShift.useMutation({
    onSuccess: () => { toast.success("Shift unclaimed"); onRefresh(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });
  const markDelivered = trpc.catering.markDelivered.useMutation({
    onSuccess: () => { toast.success("Marked as delivered!"); onRefresh(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const typedClaims = claims as unknown as StaffClaim[];
  const myClaim = typedClaims.find(c => c.userId === currentUserId);
  const statusCfg = STATUS_CONFIG[event.packingStatus] ?? STATUS_CONFIG.pending;
  const urgency = daysUntil(event.eventDate);
  const isUrgent = urgency === "Today" || urgency === "Tomorrow";
  const isPast = urgency.endsWith("d ago");

  return (
    <Card className={`overflow-hidden transition-all ${isUrgent ? "ring-2 ring-amber-400" : ""} ${isPast ? "opacity-60" : ""}`}>
      <CardContent className="p-0">
        {/* Header */}
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              {/* Name + badges */}
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <h3 className="font-bold text-base">{event.eventName}</h3>
                <EventTypeTag type={event.eventType} />
                <span className={`text-xs font-medium border rounded-full px-2 py-0.5 ${statusCfg.bg} ${statusCfg.color}`}>
                  {statusCfg.label}
                </span>
                {isUrgent && (
                  <span className="text-xs font-semibold bg-red-100 text-red-700 border border-red-200 rounded-full px-2 py-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {urgency}
                  </span>
                )}
                {!isUrgent && !isPast && (
                  <span className="text-xs text-gray-400">{urgency}</span>
                )}
              </div>

              {/* Key info grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 text-sm">
                <div className="flex items-center gap-1.5 text-gray-700">
                  <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="font-medium">{formatDate(event.eventDate)}</span>
                </div>
                {event.eventTime && (
                  <div className="flex items-center gap-1.5 text-gray-700">
                    <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{event.eventTime}</span>
                  </div>
                )}
                {event.guestCount && (
                  <div className="flex items-center gap-1.5 text-gray-700">
                    <Users className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{event.guestCount} guests</span>
                  </div>
                )}
                {event.orderTotal && (
                  <div className="flex items-center gap-1.5 text-green-700 font-semibold">
                    <DollarSign className="w-3.5 h-3.5 shrink-0" />
                    <span>${parseFloat(event.orderTotal).toFixed(2)}</span>
                  </div>
                )}
              </div>

              {/* Client + contact */}
              <div className="flex items-center gap-3 mt-1.5 text-sm text-gray-500 flex-wrap">
                <span className="font-medium text-gray-700">{event.clientName}</span>
                {event.clientPhone && (
                  <a href={`tel:${event.clientPhone}`} className="flex items-center gap-1 hover:text-amber-600 transition-colors">
                    <Phone className="w-3 h-3" />{event.clientPhone}
                  </a>
                )}
                {event.clientEmail && (
                  <a href={`mailto:${event.clientEmail}`} className="flex items-center gap-1 hover:text-amber-600 transition-colors truncate max-w-[180px]">
                    <Mail className="w-3 h-3 shrink-0" /><span className="truncate">{event.clientEmail}</span>
                  </a>
                )}
              </div>

              {/* Address */}
              {event.deliveryAddress && (
                <div className="flex items-center gap-1.5 mt-1 text-sm text-gray-500">
                  <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="flex-1 truncate">{event.deliveryAddress}</span>
                  <a href={`https://maps.google.com/?q=${encodeURIComponent(event.deliveryAddress)}`}
                    target="_blank" rel="noopener noreferrer"
                    className="text-xs text-blue-600 hover:underline shrink-0 flex items-center gap-0.5"
                    onClick={e => e.stopPropagation()}>
                    <Navigation className="w-3 h-3" /> Directions
                  </a>
                </div>
              )}

              {/* Staff claimed */}
              {typedClaims.length > 0 && (
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  <UserCheck className="w-3.5 h-3.5 text-green-600 shrink-0" />
                  <span className="text-xs text-gray-500">Staff:</span>
                  {typedClaims.map(c => (
                    <span key={c.id} className={`text-xs rounded-full px-2 py-0.5 border ${
                      c.userId === currentUserId
                        ? "bg-amber-100 text-amber-800 border-amber-300 font-semibold"
                        : "bg-gray-100 text-gray-600 border-gray-200"
                    }`}>
                      {c.userName} ({c.role})
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Right: claim button + expand */}
            <div className="flex flex-col items-end gap-2 shrink-0">
              {!myClaim ? (
                <Button size="sm" onClick={() => setShowClaim(true)}
                  className="bg-amber-500 hover:bg-amber-600 text-white text-xs whitespace-nowrap">
                  <UserCheck className="w-3.5 h-3.5 mr-1" /> Claim Shift
                </Button>
              ) : (
                <div className="flex flex-col items-end gap-1">
                  <span className="text-xs bg-green-100 text-green-700 border border-green-200 rounded-full px-2 py-0.5 flex items-center gap-1 whitespace-nowrap">
                    <Check className="w-3 h-3" /> {myClaim.role}
                  </span>
                  <button
                    onClick={() => unclaimMutation.mutate({ eventId: event.id })}
                    className="text-xs text-gray-400 hover:text-red-500 transition-colors flex items-center gap-0.5">
                    <UserX className="w-3 h-3" /> Unclaim
                  </button>
                </div>
              )}
              <button onClick={() => setExpanded(!expanded)} className="text-gray-400 hover:text-gray-600 mt-1">
                {expanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Expanded details */}
        {expanded && (
          <div className="border-t px-4 pb-4 pt-3 space-y-4">
            {event.menuSummary && (
              <p className="text-sm text-gray-600 bg-amber-50 border border-amber-100 rounded-lg p-3">{event.menuSummary}</p>
            )}
            {event.deliveryNotes && (
              <div className="text-sm bg-blue-50 border border-blue-100 rounded-lg p-3">
                <p className="font-medium text-blue-800 mb-0.5">Delivery Instructions</p>
                <p className="text-blue-700">{event.deliveryNotes}</p>
              </div>
            )}

            {/* Vehicle */}
            {(event.vehicleNote || event.isPersonalCar !== null) && (
              <div className="flex items-center gap-2 text-sm text-gray-600">
                {event.isPersonalCar ? <Car className="w-4 h-4 text-amber-500" /> : <Building2 className="w-4 h-4 text-blue-500" />}
                <span>{event.isPersonalCar ? "Personal vehicle" : "Company vehicle"}{event.vehicleNote ? `: ${event.vehicleNote}` : ""}</span>
              </div>
            )}

            {/* Packing list (read-only for drivers) */}
            {packingItems.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                  <Package className="w-4 h-4" /> Packing List
                  <span className="text-xs font-normal text-gray-400">
                    ({packingItems.filter(i => i.kitchenChecked).length}/{packingItems.length} packed by kitchen)
                  </span>
                </h4>
                <div className="space-y-1">
                  {packingItems.map(item => (
                    <div key={item.id} className={`flex items-center justify-between text-sm rounded-lg px-3 py-2 ${item.kitchenChecked ? "bg-green-50 border border-green-100" : "bg-gray-50"}`}>
                      <div className="flex items-center gap-2">
                        {item.kitchenChecked
                          ? <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                          : <Clock className="w-4 h-4 text-gray-300 shrink-0" />}
                        <span className={item.kitchenChecked ? "text-gray-700" : "text-gray-500"}>{item.itemName}</span>
                        {item.notes && <span className="text-gray-400 text-xs">({item.notes})</span>}
                      </div>
                      <span className="text-gray-500 shrink-0">{item.quantity} {item.unit}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action buttons */}
            {event.packingStatus === "driver_confirmed" && myClaim && (
              <Button
                onClick={() => markDelivered.mutate({ eventId: event.id, driverName: currentUserName ?? myClaim.userName })}
                disabled={markDelivered.isPending}
                className="w-full bg-green-500 hover:bg-green-600 text-white">
                <CheckCircle2 className="w-4 h-4 mr-2" /> Mark as Delivered
              </Button>
            )}
            {event.packingStatus === "delivered" && (
              <div className="flex items-center justify-center gap-2 text-green-600 font-medium py-2">
                <CheckCircle2 className="w-5 h-5" />
                Delivered {event.deliveredAt ? new Date(event.deliveredAt).toLocaleDateString() : ""}
              </div>
            )}
            {event.packingStatus === "kitchen_confirmed" && (
              <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-center gap-2">
                <Package className="w-4 h-4 shrink-0" />
                Order is packed and ready for pickup. Head to Sangrias to collect.
              </div>
            )}
            {event.packingStatus === "pending" && (
              <div className="text-sm text-gray-500 bg-gray-50 rounded-lg p-3 flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0" />
                Kitchen is still packing this order. Check back closer to the event.
              </div>
            )}
          </div>
        )}
      </CardContent>

      <ClaimShiftDialog event={event} open={showClaim} onClose={() => setShowClaim(false)} onClaimed={onRefresh} />
    </Card>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────
export default function DriverPortalPage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState<"upcoming" | "all">("upcoming");

  const { data: events = [], refetch } = trpc.catering.listEvents.useQuery({ restaurantSlug: "sangrias" });
  const typedEvents = events as unknown as CateringEvent[];

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 p-6 text-center">
        <Truck className="w-12 h-12 text-amber-500 opacity-60" />
        <h2 className="text-xl font-bold">Driver Portal</h2>
        <p className="text-gray-500 max-w-sm">Sign in to view available shifts, claim deliveries, and manage your schedule.</p>
        <Button onClick={() => window.location.href = getLoginUrl()} className="bg-amber-500 hover:bg-amber-600 text-white">
          Sign In to Continue
        </Button>
      </div>
    );
  }

  // Sort by date ascending (upcoming first)
  const sortedEvents = [...typedEvents].sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  const upcomingEvents = sortedEvents.filter(e => e.packingStatus !== "delivered");
  const displayEvents = filter === "upcoming" ? upcomingEvents : sortedEvents;

  const counts = {
    upcoming: upcomingEvents.length,
    ready: typedEvents.filter(e => e.packingStatus === "kitchen_confirmed").length,
    inTransit: typedEvents.filter(e => e.packingStatus === "driver_confirmed").length,
    delivered: typedEvents.filter(e => e.packingStatus === "delivered").length,
  };

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <Truck className="w-6 h-6 text-amber-500" />
            <h1 className="text-xl font-bold">Driver Portal</h1>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">Welcome, {user.name} · Claim shifts ahead of time</p>
        </div>
        <div className="flex gap-2 text-center">
          {[
            { label: "Upcoming", value: counts.upcoming, color: "text-amber-700", bg: "bg-amber-50 border-amber-200" },
            { label: "Ready",    value: counts.ready,    color: "text-orange-700", bg: "bg-orange-50 border-orange-200" },
            { label: "Transit",  value: counts.inTransit, color: "text-blue-700", bg: "bg-blue-50 border-blue-200" },
            { label: "Done",     value: counts.delivered, color: "text-green-700", bg: "bg-green-50 border-green-200" },
          ].map(({ label, value, color, bg }) => (
            <div key={label} className={`border rounded-lg px-3 py-2 ${bg}`}>
              <p className={`text-lg font-bold ${color}`}>{value}</p>
              <p className={`text-xs ${color} opacity-80`}>{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Info banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800 flex items-start gap-2">
        <Star className="w-4 h-4 shrink-0 mt-0.5 text-blue-500" />
        <div>
          <span className="font-semibold">Gig-style scheduling:</span> Claim shifts days or weeks in advance. Multiple staff can claim the same event for large orders (weddings, corporate events). Remember — Sangrias is 20+ minutes away, plan accordingly.
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1.5">
        {[
          { key: "upcoming" as const, label: `Upcoming (${counts.upcoming})` },
          { key: "all" as const, label: `All Events (${sortedEvents.length})` },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setFilter(key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              filter === key ? "bg-amber-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* Event list */}
      {displayEvents.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Truck className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No upcoming events</p>
          <p className="text-sm mt-1">Check back later for new catering shifts</p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayEvents.map(event => (
            <EventCard
              key={event.id}
              event={event}
              currentUserId={user.openId}
              currentUserName={user.name ?? undefined}
              onRefresh={refetch}
            />
          ))}
        </div>
      )}
    </div>
  );
}
