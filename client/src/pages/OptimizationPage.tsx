import { useParams, useLocation } from "wouter";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Zap, ArrowRight, AlertTriangle, Package } from "lucide-react";
import { RESTAURANTS, formatCurrency, getWeekLabel } from "@/lib/constants";
import { toast } from "sonner";

export default function OptimizationPage() {
  const params = useParams<{ slug: string; sessionId: string }>();
  const [, navigate] = useLocation();
  const slug = params.slug ?? "sangrias";
  const sessionId = parseInt(params.sessionId ?? "0");
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [optimizing, setOptimizing] = useState(false);
  const { data: session } = trpc.orders.get.useQuery({ sessionId });
  const { data: lineItems, isLoading: lineItemsLoading, refetch } = trpc.orders.getLineItems.useQuery({ sessionId });
  const { data: vendors } = trpc.vendors.list.useQuery();
  const optimize = trpc.orders.optimize.useMutation({
    onSuccess: (data) => {
      toast.success(`Optimized! Total: ${formatCurrency(data.result.totalCost)}, Savings: ${formatCurrency(data.result.totalSavings)}`);
      refetch();
      setOptimizing(false);
    },
    onError: (e) => { toast.error(e.message); setOptimizing(false); },
  });

  const handleOptimize = () => { setOptimizing(true); optimize.mutate({ sessionId }); };

  const vendorGroups = (lineItems ?? []).reduce((acc, li) => {
    const vid = li.assignedVendorId;
    if (!acc[vid]) acc[vid] = [];
    acc[vid]!.push(li);
    return acc;
  }, {} as Record<number, typeof lineItems>);

  const totalCost = (lineItems ?? []).reduce((s, li) => s + parseFloat(String(li.lineTotal)), 0);
  const totalSavings = session?.totalSavings ? parseFloat(String(session.totalSavings)) : 0;
  const isOptimized = ["optimized","approved","finalized"].includes(session?.status ?? "");

  return (
    <div className="p-3 md:p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{restaurant.name} — Order Optimization</h1>
          {session && <p className="text-sm text-muted-foreground mt-0.5">{getWeekLabel(session.weekOf)}</p>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleOptimize} disabled={optimizing}>
            <Zap className="w-4 h-4 mr-1.5" />{optimizing ? "Optimizing..." : isOptimized ? "Re-Optimize" : "Optimize Now"}
          </Button>
          {isOptimized && (
            <Button size="sm" onClick={() => navigate(`/restaurant/${slug}/orders/${sessionId}/approve`)}>
              Review & Approve <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          )}
        </div>
      </div>
      {!isOptimized && !(lineItems?.length) && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardContent className="pt-4 flex items-center gap-3">
            <Zap className="w-8 h-8 text-amber-600 flex-shrink-0" />
            <div>
              <p className="font-semibold text-amber-900">Ready to Optimize</p>
              <p className="text-sm text-amber-700 mt-0.5">Click "Optimize Now" to find the best vendor split. Make sure prices are entered for this week first.</p>
            </div>
          </CardContent>
        </Card>
      )}
      {(totalCost > 0 || totalSavings > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground font-medium">Total Order Cost</p><p className="text-2xl font-bold mt-1">{formatCurrency(totalCost)}</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground font-medium">Savings vs. Single Vendor</p><p className="text-2xl font-bold mt-1 text-green-700">{formatCurrency(totalSavings)}</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground font-medium">Vendors Used</p><p className="text-2xl font-bold mt-1">{Object.keys(vendorGroups).length}</p></CardContent></Card>
        </div>
      )}
      {lineItemsLoading ? (
        <div className="space-y-3">{[1,2,3].map(i=><Skeleton key={i} className="h-32 w-full"/>)}</div>
      ) : Object.entries(vendorGroups).length > 0 ? (
        <div className="space-y-4">
          {Object.entries(vendorGroups).map(([vendorId, items]) => {
            const vendor = vendors?.find((v) => v.id === parseInt(vendorId));
            const subtotal = (items ?? []).reduce((s, li) => s + parseFloat(String(li.lineTotal)), 0);
            const minOrder = parseFloat(String(vendor?.minOrderAmount ?? 0));
            const belowMin = minOrder > 0 && subtotal < minOrder;
            return (
              <Card key={vendorId} className={belowMin ? "border-amber-300" : ""}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center px-2 py-1 rounded text-sm font-bold vendor-badge-${vendor?.code}`}>{vendor?.code}</span>
                      <CardTitle className="text-sm font-semibold">{vendor?.name}</CardTitle>
                      {belowMin && <span className="text-xs text-amber-700 bg-amber-100 px-2 py-0.5 rounded flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Below minimum</span>}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold">{formatCurrency(subtotal)}</p>
                      {minOrder > 0 && <p className="text-xs text-muted-foreground">Min: {formatCurrency(minOrder)}</p>}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y divide-border">
                    {(items ?? []).map((li) => (
                      <div key={li.id} className="flex items-center justify-between px-4 py-2">
                        <div className="flex items-center gap-2">
                          <Package className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                          <span className="text-sm">{li.item?.name ?? `Item ${li.itemId}`}</span>
                          {li.assignedVendorId !== li.suggestedVendorId && <span className="text-xs text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">overridden</span>}
                        </div>
                        <div className="flex items-center gap-4 text-sm">
                          <span className="text-muted-foreground">x{parseFloat(String(li.quantity))}</span>
                          <span className="text-muted-foreground">{formatCurrency(li.unitPrice)}/ea</span>
                          <span className="font-medium">{formatCurrency(li.lineTotal)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
