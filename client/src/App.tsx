import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, Redirect } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import AppLayout from "./components/AppLayout";
import LoginPage from "./pages/LoginPage";
import Dashboard from "./pages/Dashboard";
import ItemsPage from "./pages/ItemsPage";
import PriceEntryPage from "./pages/PriceEntryPage";
import PriceComparisonPage from "./pages/PriceComparisonPage";
import OrderEntryPage from "./pages/OrderEntryPage";
import OptimizationPage from "./pages/OptimizationPage";
import ApprovalPage from "./pages/ApprovalPage";
import PriceHistoryPage from "./pages/PriceHistoryPage";
import DeliverySchedulePage from "./pages/DeliverySchedulePage";
import VendorSettingsPage from "./pages/VendorSettingsPage";
import OrdersListPage from "./pages/OrdersListPage";
import BarCatalogPage from "./pages/BarCatalogPage";
import BarDashboardPage from "./pages/BarDashboardPage";
import BarRecipesPage from "./pages/BarRecipesPage";
import TequilaProfilesPage from "./pages/TequilaProfilesPage";
import AlcoholSafetyPage from "./pages/AlcoholSafetyPage";
import CateringInventoryPage from "./pages/CateringInventoryPage";
import PackingListsPage from "./pages/PackingListsPage";
import DriverPortalPage from "./pages/DriverPortalPage";
import OperationsMapPage from "./pages/OperationsMapPage";
import EmployeeListPage from "./pages/EmployeeListPage";
import TimeCardsPage from "./pages/TimeCardsPage";
import PerformanceChecklistPage from "./pages/PerformanceChecklistPage";
import SalesMetricsPage from "./pages/SalesMetricsPage";
import ShiftSchedulePage from "./pages/ShiftSchedulePage";
import AccountManagementPage from "./pages/AccountManagementPage";
import MyProfilePage from "./pages/MyProfilePage";
import InventoryPage from "./pages/InventoryPage";
import SmartOrderPage from "./pages/SmartOrderPage";
import VendorProgramsPage from "./pages/VendorProgramsPage";
import COGSPage from "./pages/COGSPage";
import VendorSpendDashboard from "./pages/VendorSpendDashboard";
import VendorContactsPage from "./pages/VendorContactsPage";
import DeliveryReceivingPage from "./pages/DeliveryReceivingPage";
import FullVendorListPage from "./pages/FullVendorListPage";
import InventoryCountPage from "./pages/InventoryCountPage";
import ChecklistsPage from "./pages/ChecklistsPage";
import WeddingHubPage from "./pages/WeddingHubPage";
import TaskTrackerPage from "./pages/TaskTrackerPage";
import EmployeeTicketsPage from "./pages/EmployeeTicketsPage";
import MasterItemListPage from "./pages/MasterItemListPage";
import { trpc } from "@/lib/trpc";
import { Loader2 } from "lucide-react";

function FullPageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
    </div>
  );
}

/** Owner/Manager routes — full access to restaurant management */
function OwnerManagerRoutes() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/restaurant/:slug" component={Dashboard} />
        <Route path="/restaurant/:slug/items" component={ItemsPage} />
        <Route path="/restaurant/:slug/master-items" component={MasterItemListPage} />
        <Route path="/restaurant/:slug/orders" component={OrdersListPage} />
        <Route path="/restaurant/:slug/orders/new" component={OrderEntryPage} />
        <Route path="/restaurant/:slug/orders/:sessionId/quantities" component={OrderEntryPage} />
        <Route path="/restaurant/:slug/orders/:sessionId/optimize" component={OptimizationPage} />
        <Route path="/restaurant/:slug/orders/:sessionId/approve" component={ApprovalPage} />
        <Route path="/restaurant/:slug/prices" component={PriceEntryPage} />
        <Route path="/restaurant/:slug/comparison" component={PriceComparisonPage} />
        <Route path="/restaurant/:slug/history" component={PriceHistoryPage} />
        <Route path="/restaurant/:slug/schedule" component={DeliverySchedulePage} />
        <Route path="/restaurant/:restaurant/bar" component={BarDashboardPage} />
        <Route path="/restaurant/:restaurant/bar/catalog" component={BarCatalogPage} />
        <Route path="/restaurant/:restaurant/bar/recipes" component={BarRecipesPage} />
        <Route path="/restaurant/:restaurant/bar/tequila-profiles" component={TequilaProfilesPage} />
        <Route path="/restaurant/:restaurant/bar/alcohol-safety" component={AlcoholSafetyPage} />
        <Route path="/restaurant/:slug/catering/inventory" component={CateringInventoryPage} />
        <Route path="/restaurant/:slug/catering/packing-lists" component={PackingListsPage} />
        <Route path="/restaurant/:slug/catering/driver-portal" component={DriverPortalPage} />
        <Route path="/restaurant/:slug/catering/operations-map" component={OperationsMapPage} />
        <Route path="/restaurant/:slug/inventory" component={InventoryPage} />
        <Route path="/restaurant/:slug/inventory/smart-orders" component={SmartOrderPage} />
        <Route path="/restaurant/:slug/inventory/vendor-programs" component={VendorProgramsPage} />
        <Route path="/restaurant/:slug/inventory/cogs" component={COGSPage} />
        <Route path="/restaurant/:slug/inventory/vendor-spend" component={VendorSpendDashboard} />
        <Route path="/restaurant/:slug/inventory/delivery-receiving" component={DeliveryReceivingPage} />
        <Route path="/restaurant/:slug/inventory/count" component={InventoryCountPage} />
        <Route path="/restaurant/:slug/vendors" component={FullVendorListPage} />
        <Route path="/restaurant/:slug/vendor-contacts" component={VendorContactsPage} />
        <Route path="/restaurant/:slug/checklists" component={ChecklistsPage} />
        <Route path="/restaurant/:slug/wedding-hub" component={WeddingHubPage} />
        <Route path="/restaurant/:slug/tasks" component={TaskTrackerPage} />
        <Route path="/restaurant/:slug/tickets" component={EmployeeTicketsPage} />
        <Route path="/restaurant/:restaurant/employees" component={EmployeeListPage} />
        <Route path="/restaurant/:restaurant/employees/performance" component={PerformanceChecklistPage} />
        <Route path="/restaurant/:restaurant/employees/sales" component={SalesMetricsPage} />
        <Route path="/restaurant/:restaurant/employees/schedule" component={ShiftSchedulePage} />
        <Route path="/restaurant/:restaurant/employees/timecards" component={TimeCardsPage} />
        <Route path="/settings/vendors" component={VendorSettingsPage} />
        <Route path="/settings/accounts" component={AccountManagementPage} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

/** Employee routes — limited to own profile, schedule, and evaluations */
function EmployeeRoutes() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/" component={MyProfilePage} />
        <Route path="/my-profile" component={MyProfilePage} />
        <Route path="/restaurant/:restaurant/employees/schedule" component={ShiftSchedulePage} />
        <Route path="/restaurant/:restaurant/employees/performance" component={PerformanceChecklistPage} />
        <Route path="/restaurant/:slug/checklists" component={ChecklistsPage} />
        <Route path="/restaurant/:slug/tickets" component={EmployeeTicketsPage} />
        <Route path="/404" component={NotFound} />
        <Route>{() => <Redirect to="/" />}</Route>
      </Switch>
    </AppLayout>
  );
}

function AuthenticatedApp() {
  const { data: user, isLoading } = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });

  if (isLoading) return <FullPageLoader />;
  if (!user) return <LoginPage />;

  const role = user.role;

  // Owner, admin, and manager get full access
  if (role === "owner" || role === "admin" || role === "manager") {
    return <OwnerManagerRoutes />;
  }

  // Employee gets limited access
  if (role === "employee") {
    return <EmployeeRoutes />;
  }

  // Default: treat as owner (for users logged in via Manus OAuth with "user" role)
  return <OwnerManagerRoutes />;
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster richColors position="top-right" />
          <AuthenticatedApp />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
