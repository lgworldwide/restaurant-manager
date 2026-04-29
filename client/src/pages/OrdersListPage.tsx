import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ShoppingCart, Plus, ArrowRight, Zap, CheckSquare } from "lucide-react";
import { Link } from "wouter";
import { RESTAURANTS, ORDER_STATUS_LABELS, formatCurrency, getWeekLabel } from "@/lib/constants";

export default function OrdersListPage() {
  const params = useParams<{ slug: string }>();
  const [, navigate] = useLocation();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const { data: orders, isLoading } = trpc.orders.list.useQuery({ restaurantSlug: slug });
  return (
    <div className="p-3 md:p-6 max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{restaurant.name} — Orders</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{orders?.length ?? 0} total orders</p>
        </div>
        <Button size="sm" onClick={() => navigate(`/restaurant/${slug}/orders/new`)}>
          <Plus className="w-4 h-4 mr-1.5" />New Order
        </Button>
      </div>
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : !orders?.length ? (
            <div className="text-center py-16 text-muted-foreground">
              <ShoppingCart className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">No orders yet</p>
              <Button size="sm" className="mt-4" onClick={() => navigate(`/restaurant/${slug}/orders/new`)}>
                <Plus className="w-4 h-4 mr-1.5" />New Order
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {orders.map((order) => (
                <div key={order.id} className="flex items-center justify-between px-4 py-3 hover:bg-muted/20">
                  <div>
                    <p className="text-sm font-semibold">{getWeekLabel(order.weekOf)}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium status-${order.status}`}>{ORDER_STATUS_LABELS[order.status]}</span>
                      {order.totalEstimatedCost && <span className="text-xs text-muted-foreground">Est. {formatCurrency(order.totalEstimatedCost)}</span>}
                      {order.totalSavings && parseFloat(String(order.totalSavings)) > 0 && <span className="text-xs text-green-700 font-medium">Saved {formatCurrency(order.totalSavings)}</span>}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {order.status === "draft" && <Link href={`/restaurant/${slug}/orders/${order.id}/quantities`}><Button size="sm" variant="outline" className="h-7 text-xs">Enter Quantities <ArrowRight className="w-3 h-3 ml-1" /></Button></Link>}
                    {order.status === "quantities_entered" && <Link href={`/restaurant/${slug}/orders/${order.id}/optimize`}><Button size="sm" className="h-7 text-xs"><Zap className="w-3 h-3 mr-1" />Optimize</Button></Link>}
                    {order.status === "optimized" && <Link href={`/restaurant/${slug}/orders/${order.id}/approve`}><Button size="sm" className="h-7 text-xs"><CheckSquare className="w-3 h-3 mr-1" />Approve</Button></Link>}
                    {["approved","finalized"].includes(order.status) && <Link href={`/restaurant/${slug}/orders/${order.id}/approve`}><Button size="sm" variant="ghost" className="h-7 text-xs">View <ArrowRight className="w-3 h-3 ml-1" /></Button></Link>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
