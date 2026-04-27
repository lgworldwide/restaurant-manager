import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ShoppingCart, DollarSign, Calendar, ArrowRight,
  Package, Zap, CheckSquare, Plus, BarChart3,
  AlertTriangle, TrendingUp, Users, Clock, PackageCheck,
  Truck, ClipboardCheck, Wine, Brain, Activity,
} from "lucide-react";
import { Link } from "wouter";
import {
  RESTAURANTS, ORDER_STATUS_LABELS, formatCurrency, formatDate, getWeekStart, getWeekLabel
} from "@/lib/constants";
import { toast } from "sonner";
import { useState, useMemo } from "react";

type StatusColor = "green" | "yellow" | "red" | "gray";

function StatusDot({ color }: { color: StatusColor }) {
  const cls = color === "green" ? "bg-green-500" : color === "yellow" ? "bg-yellow-500" : color === "red" ? "bg-red-500" : "bg-gray-400";
  return <span className={`inline-block w-2.5 h-2.5 rounded-full ${cls} flex-shrink-0`} />;
}

function SectionHeader({ icon: Icon, title, badge }: { icon: React.ComponentType<{ className?: string }>; title: string; badge?: { text: string; color: StatusColor } }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon className="w-5 h-5 text-primary" />
      <h2 className="text-lg font-semibold">{title}</h2>
      {badge && (
        <Badge variant="outline" className={`ml-auto text-xs ${
          badge.color === "green" ? "border-green-500 text-green-700" :
          badge.color === "yellow" ? "border-yellow-500 text-yellow-700" :
          badge.color === "red" ? "border-red-500 text-red-700" :
          "border-muted text-muted-foreground"
        }`}>
          {badge.text}
        </Badge>
      )}
    </div>
  );
}

export default function Dashboard() {
  const params = useParams<{ slug?: string }>();
  const [, navigate] = useLocation();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [seeding, setSeeding] = useState(false);

  // Data queries
  const { data: orders, isLoading: ordersLoading } = trpc.orders.list.useQuery({ restaurantSlug: slug });
  const { data: vendors } = trpc.vendors.list.useQuery();
  const { data: schedules } = trpc.deliverySchedules.today.useQuery({ restaurantSlug: slug });
  const { data: inventorySummary } = trpc.inventory.getSummary.useQuery({ restaurantSlug: slug });
  const { data: inventoryItems = [] } = trpc.inventory.list.useQuery({ restaurantSlug: slug });
  const { data: cogsEntries = [] } = trpc.inventory.listCOGSEntries.useQuery({ restaurantSlug: slug, limit: 4 });
  const { data: varianceReport } = trpc.inventory.getVarianceReport.useQuery({ restaurantSlug: slug });
  const { data: deliveries = [] } = trpc.deliveryReceiving.list.useQuery({ restaurantSlug: slug, limit: 10 });
  const { data: employees = [] } = trpc.employees.list.useQuery({ restaurantSlug: slug });

  const seedMutation = trpc.seed.run.useMutation({
    onSuccess: () => { toast.success("Data seeded successfully!"); setSeeding(false); },
    onError: (e) => { toast.error(e.message); setSeeding(false); },
  });

  const weekOf = getWeekStart();
  const activeOrder = (orders ?? []).find((o) => !["finalized"].includes(o.status));
  const recentOrders = (orders ?? []).slice(0, 5);

  // Inventory status calculations
  const belowPar = inventoryItems.filter((i: any) => Number(i.currentStock) < Number(i.parLevel));
  const belowReorder = inventoryItems.filter((i: any) => Number(i.currentStock) <= Number(i.reorderPoint));
  const inventoryStatus: StatusColor = belowReorder.length > 0 ? "red" : belowPar.length > 0 ? "yellow" : "green";

  // Delivery status
  const recentDeliveries = deliveries.slice(0, 5);
  const pendingDeliveries = deliveries.filter((d: any) => d.status === "pending");
  const partialDeliveries = deliveries.filter((d: any) => d.status === "partial");
  const deliveryStatus: StatusColor = partialDeliveries.length > 0 ? "yellow" : pendingDeliveries.length > 0 ? "gray" : "green";

  // COGS status
  const avgVariance = varianceReport?.averageVariance ?? 0;
  const cogsStatus: StatusColor = avgVariance > 10 ? "red" : avgVariance > 5 ? "yellow" : "green";

  // Employee count
  const employeeCount = employees.length;

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{restaurant.name}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Remote Control Center &middot; {getWeekLabel(weekOf)}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { setSeeding(true); seedMutation.mutate(); }} disabled={seeding}>
            {seeding ? "Seeding..." : "Seed Data"}
          </Button>
          <Button size="sm" onClick={() => navigate(`/restaurant/${slug}/orders/new`)}>
            <Plus className="w-4 h-4 mr-1.5" /> New Order
          </Button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 1: ORDERS & INVENTORY
         ═══════════════════════════════════════════════════════════════════════ */}
      <SectionHeader
        icon={Package}
        title="Orders & Inventory"
        badge={inventoryStatus === "red" ? { text: `${belowReorder.length} urgent`, color: "red" } :
               inventoryStatus === "yellow" ? { text: `${belowPar.length} below par`, color: "yellow" } :
               { text: "All good", color: "green" }}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className={belowReorder.length > 0 ? "border-red-500/40" : ""}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <StatusDot color={belowReorder.length > 0 ? "red" : "green"} />
              Below Reorder
            </div>
            <p className="text-2xl font-bold mt-1">{belowReorder.length}</p>
            {belowReorder.length > 0 && (
              <Link href={`/restaurant/${slug}/inventory`}>
                <span className="text-xs text-red-600 hover:underline cursor-pointer">View items →</span>
              </Link>
            )}
          </CardContent>
        </Card>
        <Card className={belowPar.length > 0 ? "border-yellow-500/40" : ""}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <StatusDot color={belowPar.length > 0 ? "yellow" : "green"} />
              Below Par
            </div>
            <p className="text-2xl font-bold mt-1">{belowPar.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShoppingCart className="w-3.5 h-3.5" /> Active Orders
            </div>
            <p className="text-2xl font-bold mt-1">{activeOrder ? "1" : "0"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Package className="w-3.5 h-3.5" /> Total Inventory
            </div>
            <p className="text-2xl font-bold mt-1">{inventoryItems.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Items below reorder - urgent list */}
      {belowReorder.length > 0 && (
        <Card className="border-red-500/30 bg-red-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-4 h-4" /> Urgent — Below Reorder Point
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {belowReorder.slice(0, 10).map((item: any) => (
                <Badge key={item.id} variant="destructive" className="text-xs">
                  {item.name}: {Number(item.currentStock)} / {Number(item.reorderPoint)} {item.unitOfMeasure}
                </Badge>
              ))}
              {belowReorder.length > 10 && (
                <Badge variant="outline" className="text-xs">+{belowReorder.length - 10} more</Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active Order CTA */}
      {activeOrder && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Active Order — {getWeekLabel(activeOrder.weekOf)}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Status: <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium status-${activeOrder.status}`}>
                    {ORDER_STATUS_LABELS[activeOrder.status]}
                  </span>
                  {activeOrder.totalEstimatedCost && (
                    <> · Est: <strong>{formatCurrency(activeOrder.totalEstimatedCost)}</strong></>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                {activeOrder.status === "quantities_entered" && (
                  <Link href={`/restaurant/${slug}/orders/${activeOrder.id}/optimize`}>
                    <Button size="sm"><Zap className="w-3.5 h-3.5 mr-1" /> Optimize</Button>
                  </Link>
                )}
                {activeOrder.status === "optimized" && (
                  <Link href={`/restaurant/${slug}/orders/${activeOrder.id}/approve`}>
                    <Button size="sm"><CheckSquare className="w-3.5 h-3.5 mr-1" /> Review</Button>
                  </Link>
                )}
                {activeOrder.status === "draft" && (
                  <Link href={`/restaurant/${slug}/orders/${activeOrder.id}/quantities`}>
                    <Button size="sm">Enter Quantities <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                  </Link>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 2: DELIVERIES
         ═══════════════════════════════════════════════════════════════════════ */}
      <SectionHeader
        icon={Truck}
        title="Deliveries"
        badge={deliveryStatus === "yellow" ? { text: `${partialDeliveries.length} partial`, color: "yellow" } :
               deliveryStatus === "gray" ? { text: `${pendingDeliveries.length} pending`, color: "gray" } :
               { text: "All received", color: "green" }}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Today's delivery windows */}
        <Card className="col-span-2">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Today's Order Deadlines</p>
            {schedules && schedules.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {schedules.map((s: any) => (
                  <div key={s.id} className="flex items-center gap-1 bg-muted rounded px-2 py-1 text-xs">
                    <span className="font-semibold">{s.vendor?.code}</span>
                    <span className="text-muted-foreground">{s.vendor?.shortName} → {s.deliveryDay}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No order deadlines today</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <StatusDot color={partialDeliveries.length > 0 ? "yellow" : "green"} />
              Partial Deliveries
            </div>
            <p className="text-2xl font-bold mt-1">{partialDeliveries.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <PackageCheck className="w-3.5 h-3.5" /> Recent Received
            </div>
            <p className="text-2xl font-bold mt-1">{deliveries.filter((d: any) => d.status === "received").length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent deliveries list */}
      {recentDeliveries.length > 0 && (
        <Card>
          <CardContent className="p-3">
            <div className="space-y-1.5">
              {recentDeliveries.map((d: any) => (
                <div key={d.id} className="flex items-center justify-between text-sm py-1.5 border-b last:border-0">
                  <div className="flex items-center gap-2">
                    <StatusDot color={d.status === "received" ? "green" : d.status === "partial" ? "yellow" : "gray"} />
                    <span className="font-medium">{d.vendorName}</span>
                    <span className="text-muted-foreground text-xs">{new Date(d.deliveryDate).toLocaleDateString()}</span>
                  </div>
                  <Badge variant={d.status === "received" ? "secondary" : d.status === "partial" ? "default" : "outline"} className="text-xs">
                    {d.status}
                  </Badge>
                </div>
              ))}
            </div>
            <Link href={`/restaurant/${slug}/inventory/delivery-receiving`}>
              <Button variant="ghost" size="sm" className="w-full mt-2 text-xs h-7">
                View all deliveries <ArrowRight className="w-3 h-3 ml-1" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 3: COST CONTROL
         ═══════════════════════════════════════════════════════════════════════ */}
      <SectionHeader
        icon={TrendingUp}
        title="Cost Control"
        badge={cogsStatus === "red" ? { text: `${avgVariance.toFixed(1)}% avg variance`, color: "red" } :
               cogsStatus === "yellow" ? { text: `${avgVariance.toFixed(1)}% variance`, color: "yellow" } :
               { text: "On track", color: "green" }}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className={cogsStatus === "red" ? "border-red-500/40" : ""}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <StatusDot color={cogsStatus} />
              Avg Variance
            </div>
            <p className="text-2xl font-bold mt-1">{avgVariance.toFixed(1)}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <DollarSign className="w-3.5 h-3.5" /> Latest COGS
            </div>
            <p className="text-2xl font-bold mt-1">
              {cogsEntries.length > 0 ? formatCurrency(cogsEntries[0].totalCost) : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <AlertTriangle className="w-3.5 h-3.5" /> Variance Alerts
            </div>
            <p className="text-2xl font-bold mt-1 text-red-600">{varianceReport?.alerts?.length ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <BarChart3 className="w-3.5 h-3.5" /> Vendors
            </div>
            <p className="text-2xl font-bold mt-1">{vendors?.length ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Variance alerts */}
      {varianceReport && varianceReport.alerts && varianceReport.alerts.length > 0 && (
        <Card className="border-red-500/30 bg-red-500/5">
          <CardContent className="p-4 space-y-1.5">
            {varianceReport.alerts.slice(0, 3).map((alert: any, i: number) => (
              <div key={i} className="text-sm flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                <span>{alert.message}</span>
              </div>
            ))}
            <Link href={`/restaurant/${slug}/inventory/cogs`}>
              <Button variant="ghost" size="sm" className="text-xs h-7 mt-1">
                <Brain className="w-3 h-3 mr-1" /> Run AI Analysis <ArrowRight className="w-3 h-3 ml-1" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 4: STAFFING
         ═══════════════════════════════════════════════════════════════════════ */}
      <SectionHeader
        icon={Users}
        title="Staffing"
        badge={{ text: `${employeeCount} active`, color: "green" }}
      />

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Link href={`/restaurant/${slug}/employees`}>
          <Card className="cursor-pointer hover:border-primary/40 transition-colors h-full">
            <CardContent className="p-4">
              <Users className="w-5 h-5 text-primary mb-2" />
              <p className="text-sm font-semibold">Team</p>
              <p className="text-xs text-muted-foreground">{employeeCount} active employees</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/restaurant/${slug}/employees/schedule`}>
          <Card className="cursor-pointer hover:border-primary/40 transition-colors h-full">
            <CardContent className="p-4">
              <Calendar className="w-5 h-5 text-primary mb-2" />
              <p className="text-sm font-semibold">Schedule</p>
              <p className="text-xs text-muted-foreground">View & manage shifts</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/restaurant/${slug}/employees/performance`}>
          <Card className="cursor-pointer hover:border-primary/40 transition-colors h-full">
            <CardContent className="p-4">
              <ClipboardCheck className="w-5 h-5 text-primary mb-2" />
              <p className="text-sm font-semibold">Performance</p>
              <p className="text-xs text-muted-foreground">Evaluations & checklists</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 5: QUICK ACTIONS
         ═══════════════════════════════════════════════════════════════════════ */}
      <SectionHeader icon={Zap} title="Quick Actions" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Enter Prices", href: `/restaurant/${slug}/prices`, icon: DollarSign, desc: "Update vendor prices" },
          { label: "Smart Orders", href: `/restaurant/${slug}/inventory/smart-orders`, icon: Zap, desc: "AI-optimized ordering" },
          { label: "Inventory Count", href: `/restaurant/${slug}/inventory/count`, icon: ClipboardCheck, desc: "Start a count session" },
          { label: "COGS Analysis", href: `/restaurant/${slug}/inventory/cogs`, icon: Brain, desc: "Upload Toast CSV & analyze" },
          { label: "Vendor Contacts", href: `/restaurant/${slug}/vendor-contacts`, icon: Users, desc: "Rep info & account numbers" },
          { label: "Delivery Receiving", href: `/restaurant/${slug}/inventory/delivery-receiving`, icon: PackageCheck, desc: "Log incoming deliveries" },
          { label: "Bar Dashboard", href: `/restaurant/${slug}/bar`, icon: Wine, desc: "Bar inventory & recipes" },
          { label: "Vendor Spend", href: `/restaurant/${slug}/inventory/vendor-spend`, icon: BarChart3, desc: "Spend analytics" },
        ].map((action) => (
          <Link key={action.href} href={action.href}>
            <Card className="cursor-pointer hover:border-primary/40 hover:bg-accent/50 transition-colors h-full">
              <CardContent className="p-4">
                <action.icon className="w-5 h-5 text-primary mb-2" />
                <p className="text-sm font-semibold">{action.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{action.desc}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 6: RECENT ORDERS
         ═══════════════════════════════════════════════════════════════════════ */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold">Recent Orders</CardTitle>
            <Link href={`/restaurant/${slug}/orders`}>
              <Button variant="ghost" size="sm" className="text-xs h-7">
                View all <ArrowRight className="w-3 h-3 ml-1" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {ordersLoading ? (
            <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : recentOrders.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ShoppingCart className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No orders yet. Click "New Order" to get started.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div>
                    <p className="text-sm font-medium">{getWeekLabel(order.weekOf)}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium status-${order.status}`}>
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      {order.totalEstimatedCost && (
                        <span className="text-xs text-muted-foreground">{formatCurrency(order.totalEstimatedCost)}</span>
                      )}
                    </div>
                  </div>
                  <Link href={`/restaurant/${slug}/orders/${order.id}/quantities`}>
                    <Button variant="ghost" size="sm" className="h-7 text-xs">
                      View <ArrowRight className="w-3 h-3 ml-1" />
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
