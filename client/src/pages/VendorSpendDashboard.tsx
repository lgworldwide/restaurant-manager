import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DollarSign, TrendingUp, Building2, BarChart3, Percent, Gift, ChevronDown, ChevronUp
} from "lucide-react";

export default function VendorSpendDashboard() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "";
  const [expandedVendor, setExpandedVendor] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");

  const { data: spendData, isLoading } = trpc.inventory.getVendorSpendSummary.useQuery(
    { restaurantSlug: slug },
    { staleTime: 60_000 }
  );
  const { data: rebates = [] } = trpc.inventory.listRebatePrograms.useQuery({});
  const { data: incentives = [] } = trpc.inventory.listVolumeIncentives.useQuery({});
  const { data: promos = [] } = trpc.inventory.listPromotionalDeals.useQuery({});

  const totalSpend = spendData?.totalSpend ?? 0;
  const vendorBreakdown = spendData?.vendors ?? [];

  // Calculate potential savings from active programs
  const activeRebates = rebates.filter((r: any) => {
    if (!r.endDate) return true;
    return new Date(r.endDate) >= new Date();
  });
  const activePromos = promos.filter((p: any) => {
    const now = new Date();
    return new Date(p.startDate) <= now && new Date(p.endDate) >= now;
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <BarChart3 className="h-6 w-6" /> Vendor Spend Dashboard
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Track spending, price trends, and savings across all vendors
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><DollarSign className="h-4 w-4" /> Total Spend</div>
            <p className="text-2xl font-bold mt-1">${totalSpend.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><Building2 className="h-4 w-4" /> Vendors</div>
            <p className="text-2xl font-bold mt-1">{vendorBreakdown.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><Percent className="h-4 w-4" /> Active Rebates</div>
            <p className="text-2xl font-bold mt-1">{activeRebates.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><Gift className="h-4 w-4" /> Active Promos</div>
            <p className="text-2xl font-bold mt-1">{activePromos.length}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full grid grid-cols-3">
          <TabsTrigger value="overview">Spend by Vendor</TabsTrigger>
          <TabsTrigger value="programs">Active Programs</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
        </TabsList>

        {/* Vendor Spend Overview */}
        <TabsContent value="overview" className="space-y-3 mt-4">
          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">Loading spend data...</div>
          ) : vendorBreakdown.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">No vendor spend data yet. Add inventory items with vendor assignments and record orders to see spend breakdown.</CardContent></Card>
          ) : (
            vendorBreakdown.map((vendor: any) => {
              const isExpanded = expandedVendor === vendor.vendorName;
              const pct = totalSpend > 0 ? ((vendor.totalSpend / totalSpend) * 100).toFixed(1) : "0";
              return (
                <Card key={vendor.vendorName}>
                  <button
                    className="w-full p-4 flex items-center justify-between text-left"
                    onClick={() => setExpandedVendor(isExpanded ? null : vendor.vendorName)}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        <span className="font-semibold">{vendor.vendorName}</span>
                        <Badge variant="secondary">{pct}%</Badge>
                      </div>
                      <div className="flex gap-4 mt-1 text-sm text-muted-foreground">
                        <span>Total: <strong>${vendor.totalSpend.toFixed(2)}</strong></span>
                        <span>Items: {vendor.itemCount}</span>
                      </div>
                      {/* Spend bar */}
                      <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    {isExpanded ? <ChevronUp className="h-5 w-5 ml-2" /> : <ChevronDown className="h-5 w-5 ml-2" />}
                  </button>
                  {isExpanded && vendor.items && (
                    <CardContent className="pt-0 pb-4">
                      <div className="space-y-1">
                        {vendor.items.map((item: any) => (
                          <div key={item.id} className="flex items-center justify-between p-2 rounded border text-sm">
                            <span className="truncate">{item.name}</span>
                            <div className="text-right text-xs text-muted-foreground">
                              <span>{item.category}</span>
                              {item.vendorItemCode && <span className="ml-2">#{item.vendorItemCode}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  )}
                </Card>
              );
            })
          )}
        </TabsContent>

        {/* Active Programs */}
        <TabsContent value="programs" className="space-y-4 mt-4">
          {/* Rebate Programs */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2"><Percent className="h-4 w-4" /> Rebate Programs</CardTitle>
            </CardHeader>
            <CardContent>
              {activeRebates.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No active rebate programs</p>
              ) : (
                <div className="space-y-2">
                  {activeRebates.map((r: any) => (
                    <div key={r.id} className="p-3 rounded-lg border border-green-500/30 bg-green-500/5">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{r.vendorName || `Vendor #${r.vendorId}`}</span>
                        <Badge className="bg-green-600">{Number(r.rebatePercentage)}% rebate</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Min spend: ${Number(r.qualifyingMinimumSpend).toFixed(2)} | Period: {r.trackingPeriod}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Volume Incentives */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2"><Gift className="h-4 w-4" /> Volume Incentives</CardTitle>
            </CardHeader>
            <CardContent>
              {incentives.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No volume incentives configured</p>
              ) : (
                <div className="space-y-2">
                  {incentives.map((inc: any) => (
                    <div key={inc.id} className="p-3 rounded-lg border border-purple-500/30 bg-purple-500/5">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{inc.productName}</span>
                        <Badge className="bg-purple-600">Buy {inc.requiredQuantity}, get free</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Free: {inc.freeProductReceived}
                        {inc.dealExpirationDate && ` | Expires: ${inc.dealExpirationDate}`}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Active Promos */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2"><TrendingUp className="h-4 w-4" /> Active Promotions</CardTitle>
            </CardHeader>
            <CardContent>
              {activePromos.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No active promotions</p>
              ) : (
                <div className="space-y-2">
                  {activePromos.map((p: any) => (
                    <div key={p.id} className="p-3 rounded-lg border border-blue-500/30 bg-blue-500/5">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{p.dealDescription}</span>
                        {p.discountPercentage && <Badge className="bg-blue-600">{Number(p.discountPercentage)}% off</Badge>}
                        {p.discountAmount && !p.discountPercentage && <Badge className="bg-blue-600">${Number(p.discountAmount)} off</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {p.startDate} — {p.endDate}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Trends */}
        <TabsContent value="trends" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Spending by Vendor</CardTitle>
              <CardDescription>Visual comparison of spend across vendors</CardDescription>
            </CardHeader>
            <CardContent>
              {vendorBreakdown.length > 0 ? (
                <div className="space-y-2">
                  {vendorBreakdown.map((vendor: any) => {
                    const maxSpend = Math.max(...vendorBreakdown.map((v: any) => v.totalSpend));
                    return (
                      <div key={vendor.id} className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground w-28 shrink-0 truncate">{vendor.name}</span>
                        <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full flex items-center justify-end pr-2"
                            style={{ width: `${Math.min(100, (vendor.totalSpend / (maxSpend || 1)) * 100)}%` }}
                          >
                            <span className="text-[10px] text-primary-foreground font-mono">${vendor.totalSpend.toFixed(0)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-center py-8 text-muted-foreground">
                  Not enough data for trend analysis. Spending trends will appear as you record orders and COGS data over time.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Rebate Earnings Summary */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Rebate Earnings</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-green-500">${(spendData?.rebateEarnings ?? 0).toFixed(2)}</p>
              <p className="text-sm text-muted-foreground mt-1">Total estimated rebate earnings from active programs</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
