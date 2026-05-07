import { useState, useMemo, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  ShoppingCart, AlertTriangle, TrendingUp, Gift, Percent, DollarSign,
  ChevronDown, ChevronUp, Package, Truck, Lightbulb, Check
} from "lucide-react";

export default function SmartOrderPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "";
  const [expandedVendor, setExpandedVendor] = useState<string | null>(null);
  const [adjustedQtys, setAdjustedQtys] = useState<Record<string, number>>({});

  const generateMut = trpc.inventory.generateSuggestedOrder.useMutation();
  const [suggestions, setSuggestions] = useState<any>(null);
  const isLoading = generateMut.isPending;

  // Auto-generate on mount
  const didRun = useRef(false);
  useEffect(() => {
    if (!didRun.current && slug) {
      didRun.current = true;
      generateMut.mutate({ restaurantSlug: slug }, {
        onSuccess: (data) => setSuggestions(data),
      });
    }
  }, [slug]);

  // Group suggestions by vendor
  const vendorGroups = useMemo(() => {
    if (!suggestions?.items) return [];
    const groups: Record<string, { items: typeof suggestions.items; total: number }> = {};
    for (const item of suggestions.items) {
      const vendor = item.preferredVendor || "Unassigned";
      if (!groups[vendor]) groups[vendor] = { items: [], total: 0 };
      groups[vendor].items.push(item);
      const qty = adjustedQtys[`${item.id}`] ?? item.suggestedOrderQty;
      groups[vendor].total += qty * (item.estimatedUnitCost || 0);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [suggestions, adjustedQtys]);

  const totalItems = suggestions?.items?.length ?? 0;
  const totalEstCost = vendorGroups.reduce((sum: number, [, g]: [string, { items: any[]; total: number }]) => sum + g.total, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <ShoppingCart className="h-6 w-6" /> Smart Order Suggestions
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Auto-generated based on current stock vs. par levels, vendor pricing, and delivery schedules
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><Package className="h-4 w-4" /> Items to Order</div>
            <p className="text-2xl font-bold mt-1">{totalItems}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><DollarSign className="h-4 w-4" /> Est. Total</div>
            <p className="text-2xl font-bold mt-1">${totalEstCost.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><Truck className="h-4 w-4" /> Vendors</div>
            <p className="text-2xl font-bold mt-1">{vendorGroups.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><AlertTriangle className="h-4 w-4" /> Critical</div>
            <p className="text-2xl font-bold mt-1 text-red-500">{suggestions?.items?.filter((i: any) => Number(i.currentStock) <= Number(i.reorderPoint)).length ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Optimization Insights */}
      {suggestions?.optimizationInsights && suggestions.optimizationInsights.length > 0 && (
        <Card className="border-blue-500/50 bg-blue-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><Lightbulb className="h-5 w-5 text-blue-500" /> Optimization Insights</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {suggestions.optimizationInsights.map((insight: any, i: number) => (
              <div key={i} className={`p-3 rounded-lg border text-sm ${
                insight.type === "rebate" ? "border-green-500/30 bg-green-500/5" :
                insight.type === "volume" ? "border-purple-500/30 bg-purple-500/5" :
                insight.type === "minimum" ? "border-yellow-500/30 bg-yellow-500/5" :
                "border-border"
              }`}>
                <div className="flex items-start gap-2">
                  {insight.type === "rebate" && <Percent className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />}
                  {insight.type === "volume" && <Gift className="h-4 w-4 text-purple-500 mt-0.5 shrink-0" />}
                  {insight.type === "minimum" && <DollarSign className="h-4 w-4 text-yellow-500 mt-0.5 shrink-0" />}
                  {insight.type === "promo" && <TrendingUp className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />}
                  <div>
                    <p className="font-medium">{insight.title}</p>
                    <p className="text-muted-foreground mt-0.5">{insight.description}</p>
                    {insight.potentialSavings != null && insight.potentialSavings > 0 && (
                      <Badge className="mt-1 bg-green-600">Save ${insight.potentialSavings.toFixed(2)}</Badge>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Vendor Groups */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Generating smart order suggestions...</div>
      ) : totalItems === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Check className="h-12 w-12 mx-auto mb-3 text-green-500" />
            <p className="font-medium text-lg">All stocked up!</p>
            <p className="text-sm mt-1">No items are below their reorder point right now.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {vendorGroups.map(([vendor, group]) => {
            const isExpanded = expandedVendor === vendor;
            return (
              <Card key={vendor}>
                <button
                  className="w-full p-4 flex items-center justify-between text-left"
                  onClick={() => setExpandedVendor(isExpanded ? null : vendor)}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-muted-foreground" />
                      <span className="font-semibold">{vendor}</span>
                      <Badge variant="secondary">{group.items.length} items</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">Est. total: <strong>${group.total.toFixed(2)}</strong></p>
                  </div>
                  {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                </button>
                {isExpanded && (
                  <CardContent className="pt-0 pb-4 space-y-2">
                    {group.items.map((item: any) => {
                      const qty = adjustedQtys[`${item.id}`] ?? item.suggestedOrderQty;
                      const isCritical = Number(item.currentStock) <= Number(item.reorderPoint);
                      return (
                        <div key={item.id} className={`p-3 rounded-lg border ${isCritical ? "border-red-500/30 bg-red-500/5" : "border-border"}`}>
                          <div className="flex items-center justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-sm truncate">{item.name}</span>
                                {isCritical && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">CRITICAL</Badge>}
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5">
                                Stock: {item.currentStock} | Par: {item.parLevel} | Need: {item.suggestedOrderQty} {item.unitOfMeasure}
                              </div>
                              {item.estimatedUnitCost != null && (
                                <div className="text-xs text-muted-foreground">
                                  Unit cost: ${item.estimatedUnitCost.toFixed(2)} | Line total: ${(qty * item.estimatedUnitCost).toFixed(2)}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 ml-2">
                              <Input
                                type="number"
                                className="w-20 h-8 text-center font-mono"
                                value={qty}
                                onChange={e => setAdjustedQtys(prev => ({ ...prev, [`${item.id}`]: Number(e.target.value) }))}
                              />
                              <span className="text-xs text-muted-foreground">{item.unitOfMeasure}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex justify-end pt-2">
                      <Button size="sm" onClick={() => toast.success(`Order suggestion for ${vendor} noted. Use the Orders page to create and submit orders.`)}>
                        <ShoppingCart className="h-4 w-4 mr-1" /> Place Order
                      </Button>
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
