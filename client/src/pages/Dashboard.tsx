import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ShoppingCart, DollarSign, TrendingDown, Calendar, ArrowRight,
  Package, Zap, CheckSquare, AlertCircle, Plus, BarChart3,
} from "lucide-react";
import { Link } from "wouter";
import {
  RESTAURANTS, ORDER_STATUS_LABELS, formatCurrency, formatDate, getWeekStart, getWeekLabel
} from "@/lib/constants";
import { toast } from "sonner";
import { useState } from "react";

export default function Dashboard() {
  const params = useParams<{ slug?: string }>();
  const [, navigate] = useLocation();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [seeding, setSeeding] = useState(false);

  const { data: orders, isLoading: ordersLoading } = trpc.orders.list.useQuery({ restaurantSlug: slug });
  const { data: vendors } = trpc.vendors.list.useQuery();
  const { data: schedules } = trpc.deliverySchedules.today.useQuery({ restaurantSlug: slug });
  const seedMutation = trpc.seed.run.useMutation({
    onSuccess: () => {
      toast.success("Data seeded successfully! Refresh to see items.");
      setSeeding(false);
    },
    onError: (e) => { toast.error(e.message); setSeeding(false); },
  });

  const recentOrders = (orders ?? []).slice(0, 5);
  const activeOrder = (orders ?? []).find((o) => !["finalized"].includes(o.status));
  const weekOf = getWeekStart();

  const statusCounts = (orders ?? []).reduce((acc, o) => {
    acc[o.status] = (acc[o.status] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const handleSeed = () => {
    setSeeding(true);
    seedMutation.mutate();
  };

  const handleNewOrder = async () => {
    navigate(`/restaurant/${slug}/orders/new`);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{restaurant.name}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{getWeekLabel(weekOf)}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleSeed} disabled={seeding}>
            {seeding ? "Seeding..." : "Seed Data"}
          </Button>
          <Button size="sm" onClick={handleNewOrder}>
            <Plus className="w-4 h-4 mr-1.5" />
            New Order
          </Button>
        </div>
      </div>

      {/* Today's Delivery Windows */}
      {schedules && schedules.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2 text-amber-800">
              <Calendar className="w-4 h-4" />
              Order Deadlines Today
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {schedules.map((s) => (
                <div key={s.id} className="flex items-center gap-1.5 bg-white border border-amber-200 rounded-md px-3 py-1.5 text-sm">
                  <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold vendor-badge-${s.vendor?.code}`}>
                    {s.vendor?.code}
                  </span>
                  <span className="text-foreground font-medium">{s.vendor?.shortName}</span>
                  <span className="text-muted-foreground">→ delivers {s.deliveryDay}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Total Orders</p>
                <p className="text-2xl font-bold mt-1">{orders?.length ?? 0}</p>
              </div>
              <ShoppingCart className="w-8 h-8 text-primary/30" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Active Order</p>
                <p className="text-2xl font-bold mt-1">{activeOrder ? "1" : "0"}</p>
              </div>
              <Package className="w-8 h-8 text-blue-400/40" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Optimized</p>
                <p className="text-2xl font-bold mt-1">{statusCounts["optimized"] ?? 0}</p>
              </div>
              <Zap className="w-8 h-8 text-green-400/40" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Vendors Active</p>
                <p className="text-2xl font-bold mt-1">{vendors?.length ?? 0}</p>
              </div>
              <TrendingDown className="w-8 h-8 text-purple-400/40" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Order CTA */}
      {activeOrder && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">Active Order — {getWeekLabel(activeOrder.weekOf)}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Status: <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium status-${activeOrder.status}`}>
                    {ORDER_STATUS_LABELS[activeOrder.status]}
                  </span>
                  {activeOrder.totalEstimatedCost && (
                    <> · Est. cost: <strong>{formatCurrency(activeOrder.totalEstimatedCost)}</strong></>
                  )}
                  {activeOrder.totalSavings && parseFloat(String(activeOrder.totalSavings)) > 0 && (
                    <> · Savings: <strong className="text-green-700">{formatCurrency(activeOrder.totalSavings)}</strong></>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                {activeOrder.status === "quantities_entered" && (
                  <Link href={`/restaurant/${slug}/orders/${activeOrder.id}/optimize`}>
                    <Button size="sm" variant="default">
                      <Zap className="w-3.5 h-3.5 mr-1.5" />
                      Optimize
                    </Button>
                  </Link>
                )}
                {activeOrder.status === "optimized" && (
                  <Link href={`/restaurant/${slug}/orders/${activeOrder.id}/approve`}>
                    <Button size="sm" variant="default">
                      <CheckSquare className="w-3.5 h-3.5 mr-1.5" />
                      Review & Approve
                    </Button>
                  </Link>
                )}
                {activeOrder.status === "draft" && (
                  <Link href={`/restaurant/${slug}/orders/${activeOrder.id}/quantities`}>
                    <Button size="sm" variant="default">
                      Enter Quantities
                      <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Enter Prices", href: `/restaurant/${slug}/prices`, icon: DollarSign, desc: "Update vendor prices" },
          { label: "Compare Prices", href: `/restaurant/${slug}/comparison`, icon: BarChart3, desc: "See best deals" },
          { label: "New Order", href: `/restaurant/${slug}/orders/new`, icon: ShoppingCart, desc: "Start weekly order" },
          { label: "Delivery Schedule", href: `/restaurant/${slug}/schedule`, icon: Calendar, desc: "View order windows" },
        ].map((action) => (
          <Link key={action.href} href={action.href}>
            <Card className="cursor-pointer hover:border-primary/40 hover:bg-accent/50 transition-colors h-full">
              <CardContent className="pt-4">
                <action.icon className="w-5 h-5 text-primary mb-2" />
                <p className="text-sm font-semibold text-foreground">{action.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{action.desc}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Recent Orders */}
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
            <div className="space-y-2">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : recentOrders.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ShoppingCart className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No orders yet. Click "New Order" to get started.</p>
              <p className="text-xs mt-1">Make sure to seed the data first if this is your first time.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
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


