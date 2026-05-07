import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard, Package, DollarSign, BarChart3,
  Calendar, Settings, ChevronRight,
  UtensilsCrossed, Menu, X, TrendingUp, ListOrdered, Wine, BookOpen, GraduationCap,
  Truck, ClipboardList, Navigation, Users, ClipboardCheck, Trophy,
  LogOut, User, KeyRound, Shield, ShoppingCart, Percent,
  Building2, Contact, PackageCheck, CheckSquare, Heart, ListTodo, MessageSquare, Ticket, Clock, Link2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { RESTAURANTS, type RestaurantSlug } from "@/lib/constants";
import { trpc } from "@/lib/trpc";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  section?: string;
}

type UserRole = "owner" | "admin" | "manager" | "employee" | "user";

function getNavItems(slug: string, role: UserRole): NavItem[] {
  // Employee: minimal nav
  if (role === "employee") {
    return [
      { label: "My Profile", href: "/my-profile", icon: User },
      { label: "My Schedule", href: `/restaurant/${slug}/employees/schedule`, icon: Calendar, section: "Employee" },
      { label: "My Evaluations", href: `/restaurant/${slug}/employees/performance`, icon: ClipboardCheck },
      { label: "Checklists", href: `/restaurant/${slug}/checklists`, icon: CheckSquare, section: "Operations" },
      { label: "Submit Ticket", href: `/restaurant/${slug}/tickets`, icon: Ticket },
    ];
  }

  // Owner/Admin/Manager: full nav — reorganized for Chunk 1
  const items: NavItem[] = [
    // Top section (most used)
    { label: "Dashboard", href: `/restaurant/${slug}`, icon: LayoutDashboard },
    { label: "Orders", href: `/restaurant/${slug}/orders`, icon: ListOrdered },

    // Vendors section
    { label: "Item List", href: `/restaurant/${slug}/items`, icon: Package, section: "Vendors" },
    { label: "Master Items", href: `/restaurant/${slug}/master-items`, icon: Link2 },
    { label: "Enter Prices", href: `/restaurant/${slug}/prices`, icon: DollarSign },
    { label: "Price Comparison", href: `/restaurant/${slug}/comparison`, icon: BarChart3 },
    { label: "Price History", href: `/restaurant/${slug}/history`, icon: TrendingUp },
    { label: "Full Vendor List", href: `/restaurant/${slug}/vendors`, icon: Building2 },
    { label: "Vendor Programs", href: `/restaurant/${slug}/inventory/vendor-programs`, icon: Percent },
    { label: "Vendor Contacts", href: `/restaurant/${slug}/vendor-contacts`, icon: Contact },

    // Inventory section
    { label: "Inventory", href: `/restaurant/${slug}/inventory`, icon: Package, section: "Inventory" },
    { label: "Inventory Count", href: `/restaurant/${slug}/inventory/count`, icon: ClipboardCheck },
    { label: "Smart Orders", href: `/restaurant/${slug}/inventory/smart-orders`, icon: ShoppingCart },
    { label: "COGS & Variance", href: `/restaurant/${slug}/inventory/cogs`, icon: TrendingUp },
    { label: "Vendor Spend", href: `/restaurant/${slug}/inventory/vendor-spend`, icon: DollarSign },
    { label: "Delivery Schedule", href: `/restaurant/${slug}/schedule`, icon: Calendar },
    { label: "Delivery Receiving", href: `/restaurant/${slug}/inventory/delivery-receiving`, icon: PackageCheck },
  ];

  // Operations section
  items.push({ label: "Checklists", href: `/restaurant/${slug}/checklists`, icon: CheckSquare, section: "Operations" });
  items.push({ label: "Task Tracker", href: `/restaurant/${slug}/tasks`, icon: ListTodo });
  items.push({ label: "Employee Tickets", href: `/restaurant/${slug}/tickets`, icon: Ticket });

  // Bar section — available for BOTH restaurants
  items.push({ label: "Bar Dashboard", href: `/restaurant/${slug}/bar`, icon: Wine, section: "Bar" });
  items.push({ label: "Catalog", href: `/restaurant/${slug}/bar/catalog`, icon: Package });
  items.push({ label: "Recipes", href: `/restaurant/${slug}/bar/recipes`, icon: BookOpen });
  items.push({ label: "Tequila Profiles", href: `/restaurant/${slug}/bar/tequila-profiles`, icon: GraduationCap });
  items.push({ label: "Alcohol Safety", href: `/restaurant/${slug}/bar/alcohol-safety`, icon: Shield });

  // Catering section — Sangrias only
  if (slug === "sangrias") {
    items.push({ label: "Inventory", href: `/restaurant/${slug}/catering/inventory`, icon: Package, section: "Catering" });
    items.push({ label: "Packing Lists", href: `/restaurant/${slug}/catering/packing-lists`, icon: ClipboardList });
    items.push({ label: "Driver Portal", href: `/restaurant/${slug}/catering/driver-portal`, icon: Truck });
    items.push({ label: "Operations Map", href: `/restaurant/${slug}/catering/operations-map`, icon: Navigation });
    items.push({ label: "Wedding Hub", href: `/restaurant/${slug}/wedding-hub`, icon: Heart });
  }

  // Employees section — available for both restaurants
  items.push({ label: "Team", href: `/restaurant/${slug}/employees`, icon: Users, section: "Employees" });
  items.push({ label: "Performance", href: `/restaurant/${slug}/employees/performance`, icon: ClipboardCheck });
  items.push({ label: "Sales & Rankings", href: `/restaurant/${slug}/employees/sales`, icon: Trophy });
  items.push({ label: "Schedule", href: `/restaurant/${slug}/employees/schedule`, icon: Calendar });
  items.push({ label: "Time Cards", href: `/restaurant/${slug}/employees/timecards`, icon: Clock });
  return items;
}

function getGlobalNavItems(role: UserRole): NavItem[] {
  const items: NavItem[] = [];
  if (role === "owner" || role === "admin") {
    items.push({ label: "Vendor Settings", href: "/settings/vendors", icon: Settings });
    items.push({ label: "User Accounts", href: "/settings/accounts", icon: KeyRound });
  } else if (role === "manager") {
    items.push({ label: "Vendor Settings", href: "/settings/vendors", icon: Settings });
  }
  return items;
}

interface Props {
  children: React.ReactNode;
}

// Shared nav list — used inside both desktop and mobile sidebars
function NavList({
  navItems,
  globalItems,
  isActive,
  onNavigate,
}: {
  navItems: NavItem[];
  globalItems: NavItem[];
  isActive: (href: string) => boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex-1 overflow-y-auto overscroll-contain min-h-0 px-3 py-3">
      <div className="space-y-0.5">
        {navItems.map((item) => (
          <div key={item.href}>
            {item.section && (
              <div className="text-xs font-semibold text-sidebar-foreground/40 uppercase tracking-wider px-1 pt-4 pb-1 select-none">
                {item.section}
              </div>
            )}
            <Link href={item.href} onClick={onNavigate}>
              <div
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors cursor-pointer",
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

      {globalItems.length > 0 && (
        <>
          <Separator className="my-3 bg-sidebar-border" />
          <div className="space-y-0.5">
            {globalItems.map((item) => (
              <Link key={item.href} href={item.href} onClick={onNavigate}>
                <div
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors cursor-pointer",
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
        </>
      )}

      <div className="h-4" />
    </div>
  );
}

const ROLE_COLORS: Record<string, string> = {
  owner: "bg-amber-100 text-amber-800",
  admin: "bg-red-100 text-red-800",
  manager: "bg-blue-100 text-blue-800",
  employee: "bg-green-100 text-green-800",
  user: "bg-gray-100 text-gray-800",
};

export default function AppLayout({ children }: Props) {
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { data: user } = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const utils = trpc.useUtils();

  const userRole: UserRole = (user?.role as UserRole) ?? "user";
  const userName = user?.name || "User";

  const handleLogout = async () => {
    try {
      await fetch("/api/trpc/auth.logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });
    } catch {
      // ignore network errors
    }
    // Hard reload to fully clear React state and show login page
    window.location.href = "/";
  };

  // Auto-close sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [location]);

  // Lock body scroll while mobile sidebar is open
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [sidebarOpen]);

  const match = location.match(/^\/restaurant\/([^/]+)/);
  // For managers assigned to a specific restaurant, default to that restaurant
  const defaultSlug: RestaurantSlug = (user?.restaurantSlug as RestaurantSlug) || "sangrias";
  const activeSlug: RestaurantSlug = (match?.[1] as RestaurantSlug) ?? defaultSlug;
  const navItems = getNavItems(activeSlug, userRole);
  const globalItems = getGlobalNavItems(userRole);

  const isActive = (href: string) => {
    if (href === "/" || href === "/my-profile") return location === href;
    if (href === `/restaurant/${activeSlug}`) return location === href;
    if (href === `/restaurant/${activeSlug}/bar`) return location === href;
    if (href === `/restaurant/${activeSlug}/employees`) return location === href;
    return location.startsWith(href);
  };

  // For managers: only show their assigned restaurant
  const visibleRestaurants = (userRole === "manager" && user?.restaurantSlug)
    ? RESTAURANTS.filter(r => r.slug === user.restaurantSlug)
    : RESTAURANTS;

  // Reusable logo block
  const Logo = () => (
    <div className="flex items-center gap-2.5">
      <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
        <UtensilsCrossed className="w-4 h-4 text-primary-foreground" />
      </div>
      <div>
        <div className="text-sm font-bold text-sidebar-foreground leading-tight">Order Manager</div>
        <div className="text-xs text-sidebar-foreground/50">Appleton, WI</div>
      </div>
    </div>
  );

  // User info block
  const UserInfo = ({ compact }: { compact?: boolean }) => (
    <div className={cn("flex items-center gap-2", compact ? "px-3 py-2" : "px-4 py-3")}>
      <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
        <User className="w-3.5 h-3.5 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold text-sidebar-foreground truncate">{userName}</div>
        <Badge className={cn("text-[10px] px-1.5 py-0 h-4 font-medium capitalize", ROLE_COLORS[userRole] || ROLE_COLORS.user)}>
          {userRole}
        </Badge>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="text-sidebar-foreground/40 hover:text-sidebar-foreground h-7 w-7 flex-shrink-0"
        onClick={handleLogout}
        title="Sign out"
      >
        <LogOut className="w-3.5 h-3.5" />
      </Button>
    </div>
  );

  // Reusable restaurant switcher (hidden for employees)
  const RestaurantSwitcher = ({ onNavigate }: { onNavigate?: () => void }) => {
    if (userRole === "employee") return null;
    return (
      <div className="px-3 py-3 border-b border-sidebar-border flex-shrink-0">
        <div className="text-xs font-semibold text-sidebar-foreground/40 uppercase tracking-wider mb-2 px-1 select-none">
          Restaurant
        </div>
        <div className="space-y-1">
          {visibleRestaurants.map((r) => (
            <Link key={r.slug} href={`/restaurant/${r.slug}`} onClick={onNavigate}>
              <div
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer",
                  activeSlug === r.slug
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: r.color }} />
                {r.name}
                {activeSlug === r.slug && (
                  <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-60" />
                )}
              </div>
            </Link>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">

      {/* ── Desktop Sidebar ─────────────────────────────────────── */}
      <aside className="hidden lg:flex w-56 flex-col bg-sidebar flex-shrink-0 border-r border-sidebar-border">
        {/* Logo */}
        <div className="flex items-center gap-2.5 px-4 py-5 border-b border-sidebar-border flex-shrink-0">
          <Logo />
        </div>
        <RestaurantSwitcher />
        <NavList navItems={navItems} globalItems={globalItems} isActive={isActive} />
        <div className="border-t border-sidebar-border flex-shrink-0">
          <UserInfo />
        </div>
      </aside>

      {/* ── Mobile Sidebar Overlay ──────────────────────────────── */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50"
          aria-modal="true"
          role="dialog"
          aria-label="Navigation menu"
        >
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside
            className="absolute left-0 top-0 w-72 max-w-[85vw] bg-sidebar flex flex-col z-10"
            style={{ height: "100dvh" }}
          >
            <div className="flex items-center justify-between px-4 py-4 border-b border-sidebar-border flex-shrink-0">
              <Logo />
              <Button
                variant="ghost"
                size="icon"
                className="text-sidebar-foreground/60 hover:text-sidebar-foreground ml-2 flex-shrink-0"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            <RestaurantSwitcher onNavigate={() => setSidebarOpen(false)} />

            <NavList
              navItems={navItems}
              globalItems={globalItems}
              isActive={isActive}
              onNavigate={() => setSidebarOpen(false)}
            />

            <div className="border-t border-sidebar-border flex-shrink-0">
              <UserInfo />
            </div>
          </aside>
        </div>
      )}

      {/* ── Main Content ────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile top bar */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-border bg-card flex-shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </Button>
          <div className="flex items-center gap-2 flex-1">
            <UtensilsCrossed className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">Order Manager</span>
          </div>
          <Badge className={cn("text-[10px] px-1.5 py-0 h-4 font-medium capitalize", ROLE_COLORS[userRole] || ROLE_COLORS.user)}>
            {userRole}
          </Badge>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
