import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard, Package, DollarSign, BarChart3, ShoppingCart,
  Zap, CheckSquare, History, Calendar, Settings, ChevronRight,
  UtensilsCrossed, Menu, X, TrendingUp, ListOrdered, Wine, BookOpen, GraduationCap,
  Truck, ClipboardList, Navigation, Users, ClipboardCheck, Trophy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { RESTAURANTS, type RestaurantSlug } from "@/lib/constants";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  section?: string;
}

function getNavItems(slug: string): NavItem[] {
  const items: NavItem[] = [
    { label: "Dashboard", href: `/restaurant/${slug}`, icon: LayoutDashboard },
    { label: "Item List", href: `/restaurant/${slug}/items`, icon: Package },
    { label: "Orders", href: `/restaurant/${slug}/orders`, icon: ListOrdered },
    { label: "Enter Prices", href: `/restaurant/${slug}/prices`, icon: DollarSign },
    { label: "Price Comparison", href: `/restaurant/${slug}/comparison`, icon: BarChart3 },
    { label: "Price History", href: `/restaurant/${slug}/history`, icon: TrendingUp },
    { label: "Delivery Schedule", href: `/restaurant/${slug}/schedule`, icon: Calendar },
  ];
  if (slug === "tipsy-taco") {
    items.push({ label: "Bar Dashboard", href: `/restaurant/${slug}/bar`, icon: Wine, section: "Bar" });
    items.push({ label: "Catalog", href: `/restaurant/${slug}/bar/catalog`, icon: Package });
    items.push({ label: "Recipes", href: `/restaurant/${slug}/bar/recipes`, icon: BookOpen });
    items.push({ label: "Tequila Profiles", href: `/restaurant/${slug}/bar/tequila-profiles`, icon: GraduationCap });
  }
  if (slug === "sangrias") {
    items.push({ label: "Inventory", href: `/restaurant/${slug}/catering/inventory`, icon: Package, section: "Catering" });
    items.push({ label: "Packing Lists", href: `/restaurant/${slug}/catering/packing-lists`, icon: ClipboardList });
    items.push({ label: "Driver Portal", href: `/restaurant/${slug}/catering/driver-portal`, icon: Truck });
    items.push({ label: "Operations Map", href: `/restaurant/${slug}/catering/operations-map`, icon: Navigation });
  }
  // Employees section — available for both restaurants
  items.push({ label: "Team", href: `/restaurant/${slug}/employees`, icon: Users, section: "Employees" });
  items.push({ label: "Performance", href: `/restaurant/${slug}/employees/performance`, icon: ClipboardCheck });
  items.push({ label: "Sales & Rankings", href: `/restaurant/${slug}/employees/sales`, icon: Trophy });
  items.push({ label: "Schedule", href: `/restaurant/${slug}/employees/schedule`, icon: Calendar });
  return items;
}

const globalNavItems: NavItem[] = [
  { label: "Vendor Settings", href: "/settings/vendors", icon: Settings },
];

interface Props {
  children: React.ReactNode;
}

export default function AppLayout({ children }: Props) {
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Determine active restaurant from URL
  const match = location.match(/^\/restaurant\/([^/]+)/);
  const activeSlug: RestaurantSlug = (match?.[1] as RestaurantSlug) ?? "sangrias";

  const navItems = getNavItems(activeSlug);

  const isActive = (href: string) => {
    // Exact match for restaurant root and bar root to avoid over-matching
    if (href === `/restaurant/${activeSlug}`) return location === href;
    if (href === `/restaurant/${activeSlug}/bar`) return location === href;
    if (href === `/restaurant/${activeSlug}/employees`) return location === href;
    return location.startsWith(href);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 py-5 border-b border-sidebar-border">
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
          <UtensilsCrossed className="w-4 h-4 text-primary-foreground" />
        </div>
        <div>
          <div className="text-sm font-bold text-sidebar-foreground leading-tight">Order Manager</div>
          <div className="text-xs text-sidebar-foreground/50">Appleton, WI</div>
        </div>
      </div>

      {/* Restaurant Switcher */}
      <div className="px-3 py-3 border-b border-sidebar-border">
        <div className="text-xs font-semibold text-sidebar-foreground/40 uppercase tracking-wider mb-2 px-1">Restaurant</div>
        <div className="space-y-1">
          {RESTAURANTS.map((r) => (
            <Link
              key={r.slug}
              href={`/restaurant/${r.slug}`}
              onClick={() => setSidebarOpen(false)}
            >
              <div
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer",
                  activeSlug === r.slug
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                <div
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ background: r.color }}
                />
                {r.name}
                {activeSlug === r.slug && (
                  <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-60" />
                )}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3 py-3">
        <div className="space-y-0.5">
          {navItems.map((item) => (
            <div key={item.href}>
              {item.section && (
                <div className="text-xs font-semibold text-sidebar-foreground/40 uppercase tracking-wider px-1 pt-3 pb-1">
                  {item.section}
                </div>
              )}
              <Link
                href={item.href}
                onClick={() => setSidebarOpen(false)}
              >
                <div
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer",
                    isActive(item.href)
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                  )}
                >
                  <item.icon className="w-4 h-4 flex-shrink-0" />
                  {item.label}
                </div>
              </Link>
            </div>
          ))}
        </div>

        <Separator className="my-3 bg-sidebar-border" />

        <div className="space-y-0.5">
          {globalNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
            >
              <div
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer",
                  isActive(item.href)
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                )}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </div>
            </Link>
          ))}
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-sidebar-border">
        <div className="text-xs text-sidebar-foreground/30">Sangrias & Tipsy Taco</div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-56 flex-col bg-sidebar flex-shrink-0 border-r border-sidebar-border">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 bg-sidebar flex flex-col z-10">
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-3 right-3 text-sidebar-foreground/60 hover:text-sidebar-foreground"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="w-4 h-4" />
            </Button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile Header */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
          <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </Button>
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">Order Manager</span>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
