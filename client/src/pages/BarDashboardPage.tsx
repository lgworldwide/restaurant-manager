import { useMemo } from "react";
import { useParams, Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Wine,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Package,
  BookOpen,
  BarChart3,
  ArrowRight,
  Clock,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface BarItem {
  id: number;
  brand: string;
  name: string;
  spiritType: string;
  category: string | null;
  salePrice: string | null;
  bottleCount: string | null;
  parLevel: string | null;
  reorderPoint: string | null;
  lastCountedAt: Date | null;
  inventoryId: number | null;
}

const CATEGORY_COLORS: Record<string, string> = {
  Blanco:        "bg-sky-100 text-sky-800 border-sky-200",
  Reposado:      "bg-amber-100 text-amber-800 border-amber-200",
  Añejo:         "bg-orange-100 text-orange-800 border-orange-200",
  "Extra Añejo": "bg-red-100 text-red-800 border-red-200",
  Cristalino:    "bg-purple-100 text-purple-800 border-purple-200",
  Mezcal:        "bg-emerald-100 text-emerald-800 border-emerald-200",
  Liqueur:       "bg-pink-100 text-pink-800 border-pink-200",
  Blend:         "bg-indigo-100 text-indigo-800 border-indigo-200",
};

function getInventoryStatus(item: BarItem): "out" | "low" | "ok" {
  const count = parseFloat(item.bottleCount ?? "0");
  const reorder = parseFloat(item.reorderPoint ?? "1");
  if (count === 0) return "out";
  if (count <= reorder) return "low";
  return "ok";
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({
  icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  return (
    <Card className="border-border">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">{label}</p>
            <p className={`text-3xl font-bold ${accent ?? "text-foreground"}`}>{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
          </div>
          <div className="p-2 rounded-lg bg-muted/50">{icon}</div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function BarDashboardPage() {
  const params = useParams<{ restaurant: string }>();
  const restaurantSlug = params.restaurant ?? "tipsy-taco";

  const { data: items = [] } = trpc.bar.list.useQuery(
    { restaurantSlug },
    { enabled: !!restaurantSlug }
  );
  const { data: stats } = trpc.bar.getStats.useQuery(
    { restaurantSlug },
    { enabled: !!restaurantSlug }
  );
  const { data: recipes = [] } = trpc.barRecipes.list.useQuery(
    { restaurantSlug },
    { enabled: !!restaurantSlug }
  );

  const barItems = items as BarItem[];

  // Inventory value (bottles × sale price as rough proxy)
  const inventoryValue = useMemo(() => {
    return barItems.reduce((sum, item) => {
      const count = parseFloat(item.bottleCount ?? "0");
      const price = parseFloat(item.salePrice ?? "0");
      return sum + count * price;
    }, 0);
  }, [barItems]);

  // Items needing attention
  const outItems = useMemo(() => barItems.filter((i) => getInventoryStatus(i) === "out"), [barItems]);
  const lowItems = useMemo(() => barItems.filter((i) => getInventoryStatus(i) === "low"), [barItems]);

  // Category breakdown
  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { total: number; inStock: number; low: number; out: number }> = {};
    for (const item of barItems) {
      const cat = item.category ?? "Other";
      if (!map[cat]) map[cat] = { total: 0, inStock: 0, low: 0, out: 0 };
      map[cat].total++;
      const s = getInventoryStatus(item);
      if (s === "ok") map[cat].inStock++;
      else if (s === "low") map[cat].low++;
      else map[cat].out++;
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [barItems]);

  // Recently counted items
  const recentlyCounted = useMemo(() => {
    return [...barItems]
      .filter((i) => i.lastCountedAt)
      .sort((a, b) => new Date(b.lastCountedAt!).getTime() - new Date(a.lastCountedAt!).getTime())
      .slice(0, 5);
  }, [barItems]);

  if (restaurantSlug !== "tipsy-taco") {
    return (
      <div className="p-8 max-w-lg">
        <div className="flex items-center gap-3 mb-4">
          <Wine className="w-8 h-8 text-muted-foreground" />
          <h1 className="text-xl font-bold text-foreground">Bar Dashboard</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          The bar section is currently set up for Tipsy Taco only.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Wine className="w-7 h-7 text-amber-600 shrink-0" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">Bar Dashboard</h1>
            <p className="text-muted-foreground text-sm">Tipsy Taco — Spirits &amp; Inventory Overview</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/restaurant/${restaurantSlug}/bar`}>
            <Button variant="outline" size="sm">
              <Package className="w-4 h-4 mr-1.5" /> Catalog
            </Button>
          </Link>
          <Link href={`/restaurant/${restaurantSlug}/bar/recipes`}>
            <Button variant="outline" size="sm">
              <BookOpen className="w-4 h-4 mr-1.5" /> Recipes
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          icon={<BarChart3 className="w-5 h-5 text-muted-foreground" />}
          label="Total SKUs"
          value={stats?.total ?? barItems.length}
          sub={`${recipes.length} recipe${recipes.length !== 1 ? "s" : ""} defined`}
        />
        <StatCard
          icon={<CheckCircle2 className="w-5 h-5 text-green-600" />}
          label="In Stock"
          value={stats?.inStock ?? 0}
          sub="above reorder point"
          accent="text-green-700"
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5 text-amber-600" />}
          label="Low / Out"
          value={(stats?.lowStock ?? 0) + (stats?.outOfStock ?? 0)}
          sub={`${stats?.outOfStock ?? 0} out, ${stats?.lowStock ?? 0} low`}
          accent={(stats?.lowStock ?? 0) + (stats?.outOfStock ?? 0) > 0 ? "text-amber-700" : "text-foreground"}
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5 text-blue-600" />}
          label="Est. Inventory Value"
          value={`$${inventoryValue.toFixed(0)}`}
          sub="at pour price × bottle count"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Needs Attention */}
        <div className="lg:col-span-2 space-y-4">
          {outItems.length > 0 && (
            <Card className="border-red-200 bg-red-50/50">
              <CardHeader className="pb-2 pt-4 px-4">
                <CardTitle className="text-sm font-semibold text-red-800 flex items-center gap-2">
                  <XCircle className="w-4 h-4" /> Out of Stock ({outItems.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <div className="space-y-1.5">
                  {outItems.map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`inline-block text-xs border rounded-full px-2 py-0.5 shrink-0 ${
                          CATEGORY_COLORS[item.category ?? "Other"] ?? "bg-gray-100 text-gray-700 border-gray-200"
                        }`}>{item.category ?? "Other"}</span>
                        <span className="font-medium text-foreground truncate">{item.brand}</span>
                        <span className="text-muted-foreground truncate">{item.name}</span>
                      </div>
                      <span className="text-red-700 font-semibold shrink-0 ml-2">0 bottles</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {lowItems.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/50">
              <CardHeader className="pb-2 pt-4 px-4">
                <CardTitle className="text-sm font-semibold text-amber-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Low Stock ({lowItems.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <div className="space-y-1.5">
                  {lowItems.map((item) => {
                    const count = parseFloat(item.bottleCount ?? "0");
                    const par = parseFloat(item.parLevel ?? "2");
                    return (
                      <div key={item.id} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`inline-block text-xs border rounded-full px-2 py-0.5 shrink-0 ${
                            CATEGORY_COLORS[item.category ?? "Other"] ?? "bg-gray-100 text-gray-700 border-gray-200"
                          }`}>{item.category ?? "Other"}</span>
                          <span className="font-medium text-foreground truncate">{item.brand}</span>
                          <span className="text-muted-foreground truncate">{item.name}</span>
                        </div>
                        <span className="text-amber-700 font-semibold shrink-0 ml-2">
                          {count % 1 === 0 ? count.toFixed(0) : count.toFixed(1)} / {par % 1 === 0 ? par.toFixed(0) : par.toFixed(1)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {outItems.length === 0 && lowItems.length === 0 && (
            <Card className="border-green-200 bg-green-50/50">
              <CardContent className="p-5 flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
                <div>
                  <p className="font-semibold text-green-800">All items in stock</p>
                  <p className="text-sm text-green-700">No items are currently below reorder point.</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Category breakdown */}
          <Card className="border-border">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-muted-foreground" /> Inventory by Category
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="space-y-2">
                {categoryBreakdown.map(([cat, data]) => {
                  const pct = data.total > 0 ? Math.round((data.inStock / data.total) * 100) : 0;
                  return (
                    <div key={cat} className="flex items-center gap-3">
                      <span className={`inline-block text-xs border rounded-full px-2 py-0.5 w-28 text-center shrink-0 ${
                        CATEGORY_COLORS[cat] ?? "bg-gray-100 text-gray-700 border-gray-200"
                      }`}>{cat}</span>
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pct === 100 ? "bg-green-500" : pct >= 70 ? "bg-amber-400" : "bg-red-400"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground w-20 text-right shrink-0">
                        {data.inStock}/{data.total} in stock
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {/* Quick links */}
          <Card className="border-border">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-semibold text-foreground">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-2">
              <Link href={`/restaurant/${restaurantSlug}/bar`}>
                <Button variant="outline" className="w-full justify-between" size="sm">
                  <span className="flex items-center gap-2"><Package className="w-4 h-4" /> Update Bottle Counts</span>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                </Button>
              </Link>
              <Link href={`/restaurant/${restaurantSlug}/bar/recipes`}>
                <Button variant="outline" className="w-full justify-between" size="sm">
                  <span className="flex items-center gap-2"><BookOpen className="w-4 h-4" /> Manage Recipes</span>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Recipes summary */}
          <Card className="border-border">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-muted-foreground" /> Recipes
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {(recipes as { id: number; name: string; category: string | null }[]).length === 0 ? (
                <div className="text-center py-4">
                  <BookOpen className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-40" />
                  <p className="text-sm text-muted-foreground">No recipes yet.</p>
                  <Link href={`/restaurant/${restaurantSlug}/bar/recipes`}>
                    <Button size="sm" variant="outline" className="mt-2">Add First Recipe</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {(recipes as { id: number; name: string; category: string | null }[]).slice(0, 8).map((r) => (
                    <div key={r.id} className="flex items-center justify-between text-sm">
                      <span className="text-foreground truncate">{r.name}</span>
                      {r.category && <span className="text-xs text-muted-foreground ml-2 shrink-0">{r.category}</span>}
                    </div>
                  ))}
                  {(recipes as { id: number; name: string; category: string | null }[]).length > 8 && (
                    <Link href={`/restaurant/${restaurantSlug}/bar/recipes`}>
                      <p className="text-xs text-primary mt-2 cursor-pointer hover:underline">
                        +{(recipes as { id: number; name: string; category: string | null }[]).length - 8} more recipes →
                      </p>
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recently counted */}
          {recentlyCounted.length > 0 && (
            <Card className="border-border">
              <CardHeader className="pb-2 pt-4 px-4">
                <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" /> Recently Counted
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <div className="space-y-1.5">
                  {recentlyCounted.map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-sm">
                      <span className="text-foreground truncate">{item.brand} {item.name}</span>
                      <span className="text-xs text-muted-foreground ml-2 shrink-0">
                        {new Date(item.lastCountedAt!).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Toast integration teaser */}
          <Card className="border-dashed border-muted-foreground/30 bg-muted/20">
            <CardContent className="p-4">
              <div className="flex items-start gap-2">
                <TrendingUp className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Toast POS Integration</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Coming soon — upload Toast sales data to compare what was sold vs. what should have been used (based on recipes) vs. actual inventory to identify variance.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
