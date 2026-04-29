import { useParams } from "wouter";
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, Package, ChevronDown, ChevronRight, Filter } from "lucide-react";
import { RESTAURANTS } from "@/lib/constants";

// Category display config with colors and grouping
const CATEGORY_CONFIG: Record<string, { label: string; color: string; group: string }> = {
  // Food group
  "Produce": { label: "Produce", color: "bg-green-100 text-green-700", group: "Food" },
  "Meats": { label: "Meats", color: "bg-red-100 text-red-700", group: "Food" },
  "Poultry": { label: "Poultry", color: "bg-orange-100 text-orange-700", group: "Food" },
  "Seafood": { label: "Seafood", color: "bg-blue-100 text-blue-700", group: "Food" },
  "Dairy": { label: "Dairy", color: "bg-yellow-100 text-yellow-700", group: "Food" },
  "Frozen": { label: "Frozen", color: "bg-cyan-100 text-cyan-700", group: "Food" },
  "Food": { label: "Food (General)", color: "bg-amber-100 text-amber-700", group: "Food" },
  // Liquor group
  "Liquor": { label: "Liquor", color: "bg-purple-100 text-purple-700", group: "Liquor" },
  "Cocktail Ingredients": { label: "Cocktail Ingredients", color: "bg-pink-100 text-pink-700", group: "Liquor" },
  // Beer group
  "Beer": { label: "Beer", color: "bg-amber-100 text-amber-800", group: "Beer" },
  "Beverages": { label: "Beverages", color: "bg-sky-100 text-sky-700", group: "Beer" },
  // Dry Goods group
  "Dry Goods": { label: "Dry Goods", color: "bg-stone-100 text-stone-700", group: "Dry Goods" },
  // Supplies group
  "Supplies": { label: "Supplies", color: "bg-gray-100 text-gray-700", group: "Supplies" },
  "Cleaning": { label: "Cleaning", color: "bg-teal-100 text-teal-700", group: "Supplies" },
};

const GROUP_ORDER = ["Food", "Liquor", "Beer", "Dry Goods", "Supplies", "Other"];
const GROUP_COLORS: Record<string, string> = {
  "Food": "border-green-400 bg-green-50",
  "Liquor": "border-purple-400 bg-purple-50",
  "Beer": "border-amber-400 bg-amber-50",
  "Dry Goods": "border-stone-400 bg-stone-50",
  "Supplies": "border-gray-400 bg-gray-50",
  "Other": "border-slate-400 bg-slate-50",
};

interface UnifiedItem {
  id: string;
  name: string;
  category: string;
  group: string;
  unit?: string | null;
  source: "items" | "inventory";
  vendorCodes?: string[];
}

export default function ItemsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  const { data: foodItems, isLoading: loadingItems } = trpc.items.listByRestaurant.useQuery({ restaurantSlug: slug });
  const { data: invItems, isLoading: loadingInv } = trpc.inventory.list.useQuery({ restaurantSlug: slug });
  const { data: vendors } = trpc.vendors.list.useQuery();
  const vendorMap = useMemo(() => new Map((vendors ?? []).map((v) => [v.id, v])), [vendors]);

  const isLoading = loadingItems || loadingInv;

  // Merge both data sources into a unified list, deduplicating by name
  const allItems = useMemo(() => {
    const seen = new Set<string>();
    const result: UnifiedItem[] = [];

    // Add inventory items first (they have better category data)
    for (const item of invItems ?? []) {
      const key = item.name.toLowerCase().trim();
      if (seen.has(key)) continue;
      seen.add(key);
      const cfg = CATEGORY_CONFIG[item.category];
      result.push({
        id: `inv-${item.id}`,
        name: item.name,
        category: item.category,
        group: cfg?.group || "Other",
        unit: item.unitOfMeasure,
        source: "inventory",
      });
    }

    // Add food items (from items table)
    for (const item of foodItems ?? []) {
      const key = item.name.toLowerCase().trim();
      if (seen.has(key)) continue;
      seen.add(key);
      const cat = item.category || "Uncategorized";
      const cfg = CATEGORY_CONFIG[cat];
      const vendorCodes = item.vendorPreferences?.map((p) => {
        const v = vendorMap.get(p.vendorId);
        return v ? v.code : null;
      }).filter(Boolean) as string[];

      result.push({
        id: `item-${item.id}`,
        name: item.name,
        category: cat,
        group: cfg?.group || "Other",
        unit: item.unit,
        source: "items",
        vendorCodes,
      });
    }

    return result;
  }, [foodItems, invItems, vendorMap]);

  // Filter by search, group, and category
  const filtered = useMemo(() => {
    let list = allItems;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((i) => i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q));
    }
    if (activeGroup) {
      list = list.filter((i) => i.group === activeGroup);
    }
    if (activeCategory) {
      list = list.filter((i) => i.category === activeCategory);
    }
    return list;
  }, [allItems, search, activeGroup, activeCategory]);

  // Group items by group → category
  const grouped = useMemo(() => {
    const map = new Map<string, Map<string, UnifiedItem[]>>();
    for (const item of filtered) {
      if (!map.has(item.group)) map.set(item.group, new Map());
      const catMap = map.get(item.group)!;
      if (!catMap.has(item.category)) catMap.set(item.category, []);
      catMap.get(item.category)!.push(item);
    }
    // Sort groups by defined order
    const sorted: { group: string; categories: { category: string; items: UnifiedItem[] }[] }[] = [];
    for (const g of GROUP_ORDER) {
      if (map.has(g)) {
        const catMap = map.get(g)!;
        const categories = Array.from(catMap.entries())
          .map(([category, items]) => ({ category, items: items.sort((a, b) => a.name.localeCompare(b.name)) }))
          .sort((a, b) => a.category.localeCompare(b.category));
        sorted.push({ group: g, categories });
      }
    }
    return sorted;
  }, [filtered]);

  // Category counts for filter chips
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allItems) {
      counts.set(item.category, (counts.get(item.category) || 0) + 1);
    }
    return counts;
  }, [allItems]);

  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allItems) {
      counts.set(item.group, (counts.get(item.group) || 0) + 1);
    }
    return counts;
  }, [allItems]);

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  };

  return (
    <div className="p-3 md:p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold">{restaurant.name} — Full Item List</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {allItems.length} total items across all categories
            {filtered.length !== allItems.length && ` · ${filtered.length} shown`}
          </p>
        </div>
        {(activeGroup || activeCategory) && (
          <Button variant="outline" size="sm" onClick={() => { setActiveGroup(null); setActiveCategory(null); }}>
            <Filter className="w-3 h-3 mr-1" /> Clear Filters
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search items by name or category..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {/* Group filter chips */}
      <div className="flex flex-wrap gap-2">
        {GROUP_ORDER.map((g) => {
          const count = groupCounts.get(g);
          if (!count) return null;
          return (
            <Button
              key={g}
              variant={activeGroup === g ? "default" : "outline"}
              size="sm"
              className="text-xs"
              onClick={() => { setActiveGroup(activeGroup === g ? null : g); setActiveCategory(null); }}
            >
              {g} ({count})
            </Button>
          );
        })}
      </div>

      {/* Category sub-filter when a group is selected */}
      {activeGroup && (
        <div className="flex flex-wrap gap-1.5">
          {Array.from(categoryCounts.entries())
            .filter(([cat]) => CATEGORY_CONFIG[cat]?.group === activeGroup || (activeGroup === "Other" && !CATEGORY_CONFIG[cat]))
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([cat, count]) => {
              const cfg = CATEGORY_CONFIG[cat];
              return (
                <Badge
                  key={cat}
                  className={`cursor-pointer ${activeCategory === cat ? "ring-2 ring-primary" : ""} ${cfg?.color || "bg-slate-100 text-slate-700"}`}
                  onClick={() => setActiveCategory(activeCategory === cat ? null : cat)}
                >
                  {cfg?.label || cat} ({count})
                </Badge>
              );
            })}
        </div>
      )}

      {/* Grouped item list */}
      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">{search ? "No items match your search" : "No items found."}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(({ group, categories }) => {
            const isCollapsed = collapsedGroups.has(group);
            const totalInGroup = categories.reduce((sum, c) => sum + c.items.length, 0);
            const groupColor = GROUP_COLORS[group] || GROUP_COLORS["Other"];
            return (
              <Card key={group} className={`border-l-4 ${groupColor}`}>
                <CardHeader
                  className="pb-2 cursor-pointer select-none"
                  onClick={() => toggleGroup(group)}
                >
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base font-bold flex items-center gap-2">
                      {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      {group}
                      <span className="text-xs font-normal text-muted-foreground">
                        ({totalInGroup} items · {categories.length} {categories.length === 1 ? "category" : "categories"})
                      </span>
                    </CardTitle>
                    <div className="flex gap-1.5">
                      {categories.map((c) => {
                        const cfg = CATEGORY_CONFIG[c.category];
                        return (
                          <Badge key={c.category} variant="outline" className={`text-[10px] ${cfg?.color || ""}`}>
                            {cfg?.label || c.category} ({c.items.length})
                          </Badge>
                        );
                      })}
                    </div>
                  </div>
                </CardHeader>
                {!isCollapsed && (
                  <CardContent className="pt-0 space-y-3">
                    {categories.map(({ category, items: catItems }) => {
                      const cfg = CATEGORY_CONFIG[category];
                      return (
                        <div key={category}>
                          <div className="flex items-center gap-2 mb-1.5 px-1">
                            <Badge className={`text-[10px] ${cfg?.color || "bg-slate-100 text-slate-700"}`}>
                              {cfg?.label || category}
                            </Badge>
                            <span className="text-xs text-muted-foreground">{catItems.length} items</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-0.5 pl-2">
                            {catItems.map((item) => (
                              <div key={item.id} className="flex items-center justify-between py-1 px-2 rounded hover:bg-muted/30 text-sm">
                                <span className="truncate font-medium">{item.name}</span>
                                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                  {item.unit && (
                                    <span className="text-[10px] text-muted-foreground">{item.unit}</span>
                                  )}
                                  {item.vendorCodes?.map((code) => (
                                    <span key={code} className={`inline-flex items-center px-1 py-0.5 rounded text-[10px] font-semibold vendor-badge-${code}`}>
                                      {code}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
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
