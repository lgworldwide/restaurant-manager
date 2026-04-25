import { useRef, useState, useEffect, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { MapView } from "@/components/Map";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Truck, MapPin, Users, Calendar, Clock, DollarSign,
  Car, Building2, Navigation, CheckCircle2, Package, AlertCircle,
  RefreshCw, Eye, EyeOff, Layers,
} from "lucide-react";

// ── Types ───────────────────────────────────────────────────────────────────
interface CateringEvent {
  id: number;
  eventName: string;
  clientName: string;
  clientPhone: string | null;
  eventDate: string;
  eventTime: string | null;
  guestCount: number | null;
  eventType: string | null;
  orderTotal: string | null;
  deliveryType: string;
  deliveryAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  packingStatus: string;
  vehicleId: number | null;
  vehicleNote: string | null;
  isPersonalCar: number | null;
  assignedDriverName: string | null;
  menuSummary: string | null;
}

interface Vehicle {
  id: number;
  name: string;
  type: string;
  licensePlate: string | null;
  capacity: number | null;
  notes: string | null;
}

interface DriverLocation {
  userId: string;
  userName: string;
  eventId: number | null;
  latitude: number;
  longitude: number;
  heading: number | null;
  speed: number | null;
  updatedAt: string;
}

// ── Status config ────────────────────────────────────────────────────────────
const STATUS = {
  pending:           { label: "Packing",     color: "#6b7280", bg: "bg-gray-100 text-gray-700" },
  kitchen_confirmed: { label: "Ready",       color: "#d97706", bg: "bg-amber-100 text-amber-700" },
  driver_confirmed:  { label: "In Transit",  color: "#2563eb", bg: "bg-blue-100 text-blue-700" },
  delivered:         { label: "Delivered",   color: "#16a34a", bg: "bg-green-100 text-green-700" },
} as const;

function formatDate(d: string) {
  const [y, m, day] = d.split("-");
  return new Date(parseInt(y), parseInt(m) - 1, parseInt(day)).toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric",
  });
}

// ── Vehicle Assignment Dialog ────────────────────────────────────────────────
function VehicleAssignDialog({ event, vehicles, open, onClose, onSaved }: {
  event: CateringEvent;
  vehicles: Vehicle[];
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [vehicleId, setVehicleId] = useState<number | null>(event.vehicleId);
  const [vehicleNote, setVehicleNote] = useState(event.vehicleNote ?? "");
  const [isPersonalCar, setIsPersonalCar] = useState(!!event.isPersonalCar);

  const assignMutation = trpc.catering.assignVehicle.useMutation({
    onSuccess: () => { toast.success("Vehicle assigned!"); onSaved(); onClose(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Assign Vehicle — {event.eventName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          {/* Company vehicles */}
          {vehicles.length > 0 && (
            <div>
              <label className="text-xs font-medium text-gray-500 mb-2 block">Company Vehicle</label>
              <div className="space-y-2">
                {vehicles.map(v => (
                  <button key={v.id} onClick={() => { setVehicleId(v.id); setIsPersonalCar(false); }}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${
                      vehicleId === v.id && !isPersonalCar ? "border-amber-400 bg-amber-50" : "border-gray-200 hover:border-gray-300"
                    }`}>
                    <Building2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{v.name}</p>
                      <p className="text-xs text-gray-500">{v.type}{v.licensePlate ? ` · ${v.licensePlate}` : ""}{v.capacity ? ` · ${v.capacity} cap` : ""}</p>
                    </div>
                    {vehicleId === v.id && !isPersonalCar && <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Personal car option */}
          <button onClick={() => { setIsPersonalCar(true); setVehicleId(null); }}
            className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${
              isPersonalCar ? "border-amber-400 bg-amber-50" : "border-gray-200 hover:border-gray-300"
            }`}>
            <Car className="w-4 h-4 text-amber-500 shrink-0" />
            <div className="flex-1">
              <p className="font-medium text-sm">Driver's Personal Car</p>
              <p className="text-xs text-gray-500">For smaller orders</p>
            </div>
            {isPersonalCar && <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0" />}
          </button>

          {/* Notes */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">Notes (optional)</label>
            <input value={vehicleNote} onChange={e => setVehicleNote(e.target.value)}
              placeholder="e.g., Load from back entrance, refrigerated items..."
              className="w-full px-3 py-2 rounded-md border border-input bg-background text-sm" />
          </div>

          <div className="flex gap-2 pt-1">
            <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
            <Button
              onClick={() => assignMutation.mutate({ eventId: event.id, vehicleId, vehicleNote: vehicleNote || undefined, isPersonalCar })}
              disabled={assignMutation.isPending || (!vehicleId && !isPersonalCar)}
              className="flex-1 bg-amber-500 hover:bg-amber-600 text-white">
              {assignMutation.isPending ? "Saving..." : "Assign"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Event Sidebar Card ───────────────────────────────────────────────────────
function EventSidebarCard({ event, vehicles, selected, onClick, onRefresh }: {
  event: CateringEvent;
  vehicles: Vehicle[];
  selected: boolean;
  onClick: () => void;
  onRefresh: () => void;
}) {
  const [showVehicle, setShowVehicle] = useState(false);
  const s = STATUS[event.packingStatus as keyof typeof STATUS] ?? STATUS.pending;
  const assignedVehicle = vehicles.find(v => v.id === event.vehicleId);

  return (
    <div onClick={onClick}
      className={`p-3 rounded-lg border cursor-pointer transition-all ${selected ? "border-amber-400 bg-amber-50/50" : "border-border hover:border-gray-300"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap mb-1">
            <span className="font-semibold text-sm truncate">{event.eventName}</span>
            <span className={`text-xs rounded-full px-1.5 py-0.5 ${s.bg}`}>{s.label}</span>
          </div>
          <p className="text-xs text-gray-500">{event.clientName}</p>
          <div className="flex items-center gap-2 text-xs text-gray-400 mt-0.5 flex-wrap">
            <span className="flex items-center gap-0.5"><Calendar className="w-3 h-3" />{formatDate(event.eventDate)}</span>
            {event.guestCount && <span className="flex items-center gap-0.5"><Users className="w-3 h-3" />{event.guestCount}</span>}
            {event.orderTotal && <span className="flex items-center gap-0.5 text-green-600 font-medium"><DollarSign className="w-3 h-3" />{parseFloat(event.orderTotal).toFixed(0)}</span>}
          </div>
          {event.deliveryAddress && (
            <p className="text-xs text-gray-400 mt-0.5 truncate flex items-center gap-0.5">
              <MapPin className="w-3 h-3 shrink-0" />{event.deliveryAddress}
            </p>
          )}
          {/* Vehicle badge */}
          {(assignedVehicle || event.isPersonalCar) && (
            <div className="flex items-center gap-1 mt-1">
              {event.isPersonalCar
                ? <span className="text-xs bg-amber-100 text-amber-700 rounded px-1.5 py-0.5 flex items-center gap-0.5"><Car className="w-3 h-3" />Personal</span>
                : assignedVehicle && <span className="text-xs bg-blue-100 text-blue-700 rounded px-1.5 py-0.5 flex items-center gap-0.5"><Building2 className="w-3 h-3" />{assignedVehicle.name}</span>
              }
            </div>
          )}
        </div>
        <button onClick={e => { e.stopPropagation(); setShowVehicle(true); }}
          className="text-gray-400 hover:text-amber-600 transition-colors shrink-0 mt-0.5"
          title="Assign vehicle">
          <Truck className="w-4 h-4" />
        </button>
      </div>
      {showVehicle && (
        <VehicleAssignDialog
          event={event} vehicles={vehicles}
          open={showVehicle} onClose={() => setShowVehicle(false)} onSaved={onRefresh}
        />
      )}
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function OperationsMapPage() {
  const { user } = useAuth();
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Map<number, google.maps.marker.AdvancedMarkerElement>>(new Map());
  const driverMarkersRef = useRef<Map<string, google.maps.marker.AdvancedMarkerElement>>(new Map());
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);

  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [showDelivered, setShowDelivered] = useState(false);
  const [showDrivers, setShowDrivers] = useState(true);
  const [shareLocation, setShareLocation] = useState(false);
  const [locationInterval, setLocationIntervalState] = useState<ReturnType<typeof setInterval> | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const { data: events = [], refetch: refetchEvents } = trpc.catering.listEvents.useQuery({ restaurantSlug: "sangrias" });
  const { data: vehicles = [] } = trpc.catering.listVehicles.useQuery({ restaurantSlug: "sangrias" });
  const { data: driverLocations = [] } = trpc.catering.listDriverLocations.useQuery(
    undefined,
    { refetchInterval: 15000 }
  );

  const updateLocationMutation = trpc.catering.updateDriverLocation.useMutation();

  const typedEvents = events as unknown as CateringEvent[];
  const typedVehicles = vehicles as unknown as Vehicle[];
  const typedDriverLocations = driverLocations as unknown as DriverLocation[];

  const displayEvents = typedEvents.filter(e => showDelivered || e.packingStatus !== "delivered");

  // ── Geocode & place markers ────────────────────────────────────────────────
  const placeEventMarkers = useCallback((map: google.maps.Map) => {
    displayEvents.forEach(event => {
      const existing = markersRef.current.get(event.id);
      const s = STATUS[event.packingStatus as keyof typeof STATUS] ?? STATUS.pending;

      const markerContent = document.createElement("div");
      markerContent.style.cssText = `
        width: 36px; height: 36px; border-radius: 50%;
        background: ${s.color}; border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        display: flex; align-items: center; justify-content: center;
        cursor: pointer; transition: transform 0.2s;
        font-size: 16px;
      `;
      markerContent.innerHTML = event.packingStatus === "delivered" ? "✓" :
        event.packingStatus === "driver_confirmed" ? "🚚" :
        event.packingStatus === "kitchen_confirmed" ? "📦" : "📋";
      markerContent.title = `${event.eventName} — ${s.label}`;

      if (event.latitude && event.longitude) {
        if (existing) {
          existing.position = { lat: event.latitude, lng: event.longitude };
          existing.content = markerContent;
        } else {
          const marker = new google.maps.marker.AdvancedMarkerElement({
            map,
            position: { lat: event.latitude, lng: event.longitude },
            content: markerContent,
            title: event.eventName,
          });
          marker.addListener("click", () => {
            setSelectedEventId(event.id);
            setSidebarOpen(true);
          });
          markersRef.current.set(event.id, marker);
        }
      } else if (event.deliveryAddress && geocoderRef.current) {
        // Geocode the address if no lat/lng stored
        geocoderRef.current.geocode({ address: event.deliveryAddress }, (results, status) => {
          if (status === "OK" && results?.[0]) {
            const loc = results[0].geometry.location;
            const marker = new google.maps.marker.AdvancedMarkerElement({
              map,
              position: loc,
              content: markerContent,
              title: event.eventName,
            });
            marker.addListener("click", () => {
              setSelectedEventId(event.id);
              setSidebarOpen(true);
            });
            markersRef.current.set(event.id, marker);
          }
        });
      }
    });

    // Remove markers for events no longer displayed
    markersRef.current.forEach((marker, id) => {
      if (!displayEvents.find(e => e.id === id)) {
        marker.map = null;
        markersRef.current.delete(id);
      }
    });
  }, [displayEvents]);

  // ── Driver location markers ────────────────────────────────────────────────
  const placeDriverMarkers = useCallback((map: google.maps.Map) => {
    if (!showDrivers) {
      driverMarkersRef.current.forEach(m => { m.map = null; });
      driverMarkersRef.current.clear();
      return;
    }

    typedDriverLocations.forEach(dl => {
      const content = document.createElement("div");
      content.style.cssText = `
        width: 28px; height: 28px; border-radius: 50%;
        background: #7c3aed; border: 2px solid white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        display: flex; align-items: center; justify-content: center;
        font-size: 14px; cursor: default;
      `;
      content.innerHTML = "👤";
      content.title = dl.userName;

      const existing = driverMarkersRef.current.get(dl.userId);
      if (existing) {
        existing.position = { lat: dl.latitude, lng: dl.longitude };
        existing.content = content;
      } else {
        const marker = new google.maps.marker.AdvancedMarkerElement({
          map,
          position: { lat: dl.latitude, lng: dl.longitude },
          content,
          title: dl.userName,
        });
        driverMarkersRef.current.set(dl.userId, marker);
      }
    });

    // Remove stale driver markers
    driverMarkersRef.current.forEach((marker, uid) => {
      if (!typedDriverLocations.find(d => d.userId === uid)) {
        marker.map = null;
        driverMarkersRef.current.delete(uid);
      }
    });
  }, [typedDriverLocations, showDrivers]);

  const handleMapReady = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    geocoderRef.current = new google.maps.Geocoder();
    placeEventMarkers(map);
    placeDriverMarkers(map);
  }, [placeEventMarkers, placeDriverMarkers]);

  // Re-place markers when data changes
  useEffect(() => {
    if (mapRef.current) {
      placeEventMarkers(mapRef.current);
    }
  }, [placeEventMarkers]);

  useEffect(() => {
    if (mapRef.current) {
      placeDriverMarkers(mapRef.current);
    }
  }, [placeDriverMarkers]);

  // ── Location sharing ────────────────────────────────────────────────────────
  const startSharingLocation = () => {
    if (!navigator.geolocation) { toast.error("Geolocation not supported"); return; }
    setShareLocation(true);
    const interval = setInterval(() => {
      navigator.geolocation.getCurrentPosition(pos => {
        updateLocationMutation.mutate({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          heading: pos.coords.heading ?? undefined,
          speed: pos.coords.speed ?? undefined,
        });
      });
    }, 10000);
    setLocationIntervalState(interval);
    toast.success("Location sharing started");
  };

  const stopSharingLocation = () => {
    if (locationInterval) clearInterval(locationInterval);
    setLocationIntervalState(null);
    setShareLocation(false);
    toast.info("Location sharing stopped");
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (locationInterval) clearInterval(locationInterval);
    };
  }, [locationInterval]);

  const selectedEvent = typedEvents.find(e => e.id === selectedEventId) ?? null;

  // Stats
  const stats = {
    total: typedEvents.length,
    pending: typedEvents.filter(e => e.packingStatus === "pending").length,
    ready: typedEvents.filter(e => e.packingStatus === "kitchen_confirmed").length,
    inTransit: typedEvents.filter(e => e.packingStatus === "driver_confirmed").length,
    delivered: typedEvents.filter(e => e.packingStatus === "delivered").length,
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b bg-background shrink-0 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Navigation className="w-5 h-5 text-amber-500" />
          <h1 className="font-bold text-base">Operations Map</h1>
          <span className="text-xs text-gray-400">Sangrias Catering</span>
        </div>

        {/* Stats pills */}
        <div className="flex gap-1.5 flex-wrap">
          {[
            { label: "Packing", count: stats.pending, color: "bg-gray-100 text-gray-600" },
            { label: "Ready", count: stats.ready, color: "bg-amber-100 text-amber-700" },
            { label: "Transit", count: stats.inTransit, color: "bg-blue-100 text-blue-700" },
            { label: "Done", count: stats.delivered, color: "bg-green-100 text-green-700" },
          ].map(({ label, count, color }) => (
            <span key={label} className={`text-xs rounded-full px-2 py-0.5 font-medium ${color}`}>
              {count} {label}
            </span>
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <button onClick={() => setShowDelivered(!showDelivered)}
            className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${showDelivered ? "border-green-400 bg-green-50 text-green-700" : "border-border text-gray-500 hover:border-gray-400"}`}>
            {showDelivered ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Delivered
          </button>
          <button onClick={() => setShowDrivers(!showDrivers)}
            className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${showDrivers ? "border-purple-400 bg-purple-50 text-purple-700" : "border-border text-gray-500 hover:border-gray-400"}`}>
            <Users className="w-3.5 h-3.5" />
            Drivers ({typedDriverLocations.length})
          </button>
          {user && (
            <button onClick={shareLocation ? stopSharingLocation : startSharingLocation}
              className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${shareLocation ? "border-red-400 bg-red-50 text-red-700" : "border-border text-gray-500 hover:border-gray-400"}`}>
              <MapPin className="w-3.5 h-3.5" />
              {shareLocation ? "Stop Sharing" : "Share Location"}
            </button>
          )}
          <button onClick={() => { refetchEvents(); }} className="text-gray-400 hover:text-gray-600 transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-400 hover:text-gray-600 transition-colors">
            <Layers className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Map + Sidebar */}
      <div className="flex flex-1 overflow-hidden">
        {/* Map */}
        <div className="flex-1 relative">
          <MapView
            initialCenter={{ lat: 29.7604, lng: -95.3698 }} // Houston, TX
            initialZoom={10}
            onMapReady={handleMapReady}
          />

          {/* Legend overlay */}
          <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm rounded-lg shadow-md p-3 text-xs space-y-1.5">
            {Object.entries(STATUS).map(([key, cfg]) => (
              <div key={key} className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full border-2 border-white shadow-sm" style={{ background: cfg.color }} />
                <span className="text-gray-700">{cfg.label}</span>
              </div>
            ))}
            <div className="flex items-center gap-2 border-t pt-1.5 mt-1">
              <div className="w-4 h-4 rounded-full bg-purple-600 border-2 border-white shadow-sm" />
              <span className="text-gray-700">Driver</span>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        {sidebarOpen && (
          <div className="w-80 border-l bg-background overflow-y-auto shrink-0">
            <div className="p-3 border-b">
              <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-amber-500" />
                Events ({displayEvents.length})
              </h2>
            </div>

            {/* Driver locations */}
            {typedDriverLocations.length > 0 && (
              <div className="p-3 border-b bg-purple-50/50">
                <h3 className="text-xs font-semibold text-purple-700 mb-2 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> Active Drivers
                </h3>
                <div className="space-y-1">
                  {typedDriverLocations.map(dl => (
                    <div key={dl.userId} className="flex items-center gap-2 text-xs text-purple-700">
                      <div className="w-2 h-2 rounded-full bg-purple-500" />
                      <span className="font-medium">{dl.userName}</span>
                      {dl.speed !== null && dl.speed > 0 && <span className="text-purple-400">{Math.round(dl.speed * 2.237)} mph</span>}
                      <span className="text-purple-300 ml-auto">{new Date(dl.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Event list */}
            <div className="p-3 space-y-2">
              {displayEvents.length === 0 ? (
                <div className="text-center py-8 text-gray-400 text-sm">
                  <MapPin className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No events to display
                </div>
              ) : (
                displayEvents
                  .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
                  .map(event => (
                    <EventSidebarCard
                      key={event.id}
                      event={event}
                      vehicles={typedVehicles}
                      selected={selectedEventId === event.id}
                      onClick={() => {
                        setSelectedEventId(event.id);
                        // Pan map to event if it has coordinates
                        const marker = markersRef.current.get(event.id);
                        if (marker?.position && mapRef.current) {
                          const pos = marker.position as google.maps.LatLng;
                          mapRef.current.panTo(pos);
                          mapRef.current.setZoom(14);
                        }
                      }}
                      onRefresh={refetchEvents}
                    />
                  ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
