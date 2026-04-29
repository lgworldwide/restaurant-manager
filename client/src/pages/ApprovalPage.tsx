import { useParams, useLocation } from "wouter";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckSquare, Package, AlertTriangle, ArrowLeft } from "lucide-react";
import { RESTAURANTS, formatCurrency, getWeekLabel } from "@/lib/constants";
import { toast } from "sonner";

export default function ApprovalPage() {
  const params = useParams<{ slug: string; sessionId: string }>();
  const [, navigate] = useLocation();
  const slug = params.slug ?? "sangrias";
  const sessionId = parseInt(params.sessionId ?? "0");
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [approving, setApproving] = useState(false);
  const { data: session } = trpc.orders.get.useQuery({ sessionId });
  const { data: lineItems, isLoading, refetch } = trpc.orders.getLineItems.useQuery({ sessionId });
  const { data: vendors } = trpc.vendors.list.useQuery();
  const overrideVendor = trpc.orders.overrideVendor.useMutation({
    onSuccess: () => { toast.success("Vendor updated"); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const approve = trpc.orders.approve.useMutation({
    onSuccess: () => { toast.success("Order approved!"); navigate(`/restaurant/${slug}/orders`); },
    onError: (e) => { toast.error(e.message); setApproving(false); },
  });
  const finalize = trpc.orders.finalize.useMutation({
    onSuccess: () => { toast.success("Order finalized!"); navigate(`/restaurant/${slug}/orders`); },
    onError: (e) => toast.error(e.message),
  });
  const vendorGroups = (lineItems ?? []).reduce((acc, li) => {
    const vid = li.assignedVendorId;
    if (!acc[vid]) acc[vid] = [];
    acc[vid]!.push(li);
    return acc;
  }, {} as Record<number, typeof lineItems>);
  const totalCost = (lineItems ?? []).reduce((s, li) => s + parseFloat(String(li.lineTotal)), 0);
  const isApproved = session?.status === "approved";
  const isFinalized = session?.status === "finalized";
  const canApprove = session?.status === "optimized";
  const canFinalize = session?.status === "approved";
  return (
    <div className="p-3 md:p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate(`/restaurant/${slug}/orders/${sessionId}/optimize`)} className="h-7 px-2">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <h1 className="text-xl font-bold">{restaurant.name} — Review & Approve</h1>
          </div>
          {session && <p className="text-sm text-muted-foreground mt-0.5 ml-9">{getWeekLabel(session.weekOf)}</p>}
        </div>
        <div className="flex gap-2">
          {canApprove && (
            <Button size="sm" onClick={() => { setApproving(true); approve.mutate({ sessionId }); }} disabled={approving}>
              <CheckSquare className="w-4 h-4 mr-1.5" />{approving ? "Approving..." : "Approve Order"}
            </Button>
          )}
          {canFinalize && (
            <Button size="sm" onClick={() => finalize.mutate({ sessionId })}>Finalize & Submit</Button>
          )}
        </div>
      </div>
      {(isApproved || isFinalized) && (
        <Card className="border-green-200 bg-green-50/50">
          <CardContent className="pt-3 pb-3 flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-green-700" />
            <p className="text-sm text-green-800 font-medium">Order {isFinalized ? "finalized" : "approved"} — Total: {formatCurrency(totalCost)}</p>
          </CardContent>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Total Cost</p><p className="text-2xl font-bold mt-1">{formatCurrency(totalCost)}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Line Items</p><p className="text-2xl font-bold mt-1">{lineItems?.length ?? 0}</p></CardContent></Card>
      </div>
      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i=><Skeleton key={i} className="h-32 w-full"/>)}</div>
      ) : (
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
                      {belowMin && <span className="text-xs text-amber-700 bg-amber-100 px-2 py-0.5 rounded flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Below min ({formatCurrency(minOrder)})</span>}
                    </div>
                    <p className="text-sm font-bold">{formatCurrency(subtotal)}</p>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y divide-border">
                    {(items ?? []).map((li) => (
                      <div key={li.id} className="flex items-center justify-between px-4 py-2.5">
                        <div className="flex items-center gap-2 flex-1">
                          <Package className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                          <span className="text-sm">{li.item?.name ?? `Item ${li.itemId}`}</span>
                          {li.assignedVendorId !== li.suggestedVendorId && (
                            <span className="text-xs text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">manual override</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground hidden sm:inline">x{parseFloat(String(li.quantity))}</span>
                          <span className="text-sm text-muted-foreground hidden sm:inline">{formatCurrency(li.unitPrice)}</span>
                          <span className="text-sm font-medium w-20 text-right">{formatCurrency(li.lineTotal)}</span>
                          {!isApproved && !isFinalized && (
                            <Select value={String(li.assignedVendorId)} onValueChange={(val) => overrideVendor.mutate({ lineItemId: li.id, newVendorId: parseInt(val) })}>
                              <SelectTrigger className="w-24 h-7 text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {(vendors ?? []).map((v) => (
                                  <SelectItem key={v.id} value={String(v.id)} className="text-xs">
                                    <span className={`inline-flex items-center px-1 py-0.5 rounded text-xs font-semibold vendor-badge-${v.code} mr-1`}>{v.code}</span>{v.shortName}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
