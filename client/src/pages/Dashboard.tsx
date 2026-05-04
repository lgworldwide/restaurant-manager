import { useParams, useLocation, Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users, Clock, ArrowRight, AlertTriangle, Truck,
  ClipboardCheck, ShieldAlert, Package, Calendar,
  MessageSquare, Activity, ChevronRight, Timer,
  Phone, UserCheck, UserX, Bell, CheckCircle2,
  XCircle, CircleDot, FileText,
} from "lucide-react";
import { RESTAURANTS, formatDate } from "@/lib/constants";
import { useState, useMemo } from "react";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function StatusDot({ color }: { color: string }) {
  return <span className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${color}`} />;
}

function SectionCard({ icon: Icon, title, badge, children, link }: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  badge?: { text: string; variant: "default" | "destructive" | "secondary" | "outline" };
  children: React.ReactNode;
  link?: string;
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm font-semibold">{title}</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            {badge && <Badge variant={badge.variant} className="text-xs">{badge.text}</Badge>}
            {link && (
              <Link href={link}>
                <ChevronRight className="w-4 h-4 text-muted-foreground hover:text-foreground cursor-pointer" />
              </Link>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-1">{children}</CardContent>
    </Card>
  );
}

function EmptyState({ text }: { text: string }) {
  return <p className="text-xs text-muted-foreground italic py-2">{text}</p>;
}

function LoadingSkeleton() {
  return <div className="space-y-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /></div>;
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function Dashboard() {
  const params = useParams<{ slug?: string }>();
  const [, navigate] = useLocation();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;

  // Today's date range for shift queries
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString().split("T")[0]!;
  }, []);
  const todayEnd = useMemo(() => {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.toISOString().split("T")[0]!;
  }, []);

  // ─── Data Queries ─────────────────────────────────────────────────────────
  const { data: shifts, isLoading: shiftsLoading } = trpc.employees.listShifts.useQuery({
    restaurantSlug: slug,
    weekStart: today,
    weekEnd: todayEnd,
  });

  const { data: tickets, isLoading: ticketsLoading } = trpc.employeeTickets.list.useQuery({
    restaurantSlug: slug,
  });

  const { data: tasks, isLoading: tasksLoading } = trpc.taskRequests.list.useQuery({
    restaurantSlug: slug,
  });

  const { data: cateringEvents, isLoading: cateringLoading } = trpc.catering.listEvents.useQuery({
    restaurantSlug: slug,
  });

  const { data: weddings, isLoading: weddingsLoading } = trpc.weddings.list.useQuery({
    restaurantSlug: slug,
  });

  const { data: deliverySchedules, isLoading: deliveriesLoading } = trpc.deliverySchedules.today.useQuery({
    restaurantSlug: slug,
  });

  const { data: recentDeliveries } = trpc.deliveryReceiving.list.useQuery({
    restaurantSlug: slug,
    limit: 10,
  });

  const { data: checklists, isLoading: checklistsLoading } = trpc.checklists.getDashboard.useQuery({
    restaurantSlug: slug,
  });

  const { data: certifications } = trpc.alcoholSafety.getCertifications.useQuery({
    restaurantSlug: slug,
  });

  const { data: incidents } = trpc.alcoholSafety.getIncidents.useQuery({
    restaurantSlug: slug,
  });

  const { data: inventoryItems } = trpc.inventory.list.useQuery({
    restaurantSlug: slug,
  });

  const { data: employees } = trpc.employees.list.useQuery({
    restaurantSlug: slug,
  });

  // ─── Computed Values ──────────────────────────────────────────────────────

  // Staffing: who is working now based on today's shifts
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTimeMinutes = currentHour * 60 + currentMinute;

  const todayShifts = shifts ?? [];
  const workingNow = todayShifts.filter((s: any) => {
    const [startH, startM] = (s.startTime || "0:0").split(":").map(Number);
    const [endH, endM] = (s.endTime || "0:0").split(":").map(Number);
    const startMin = (startH ?? 0) * 60 + (startM ?? 0);
    const endMin = (endH ?? 0) * 60 + (endM ?? 0);
    return currentTimeMinutes >= startMin && currentTimeMinutes <= endMin;
  });

  const comingIn = todayShifts.filter((s: any) => {
    const [startH, startM] = (s.startTime || "0:0").split(":").map(Number);
    const startMin = (startH ?? 0) * 60 + (startM ?? 0);
    return startMin > currentTimeMinutes;
  });

  // Tickets: open/unresolved
  const openTickets = (tickets ?? []).filter((t: any) => t.status !== "resolved");
  const urgentTickets = openTickets.filter((t: any) => t.priority === "urgent" || t.priority === "high");

  // Tasks: active (not resolved)
  const activeTasks = (tasks ?? []).filter((t: any) => t.status !== "resolved");
  const overdueTasks = activeTasks.filter((t: any) => t.dueDate && new Date(t.dueDate) < now);
  const dueTodayTasks = activeTasks.filter((t: any) => {
    if (!t.dueDate) return false;
    const d = new Date(t.dueDate);
    return d.toDateString() === now.toDateString();
  });

  // Catering today
  const todayCatering = (cateringEvents ?? []).filter((e: any) => e.eventDate === today);

  // Weddings today
  const todayWeddings = (weddings ?? []).filter((w: any) => {
    if (!w.weddingDate) return false;
    return new Date(w.weddingDate).toDateString() === now.toDateString();
  });

  const allCateringToday = [...todayCatering.map((e: any) => ({ type: "catering", ...e })), ...todayWeddings.map((w: any) => ({ type: "wedding", ...w }))];

  // Deliveries today
  const todayDeliverySchedule = deliverySchedules ?? [];
  const todayReceivedDeliveries = (recentDeliveries ?? []).filter((d: any) => {
    return new Date(d.deliveryDate).toDateString() === now.toDateString();
  });

  // Checklists
  const checklistData = checklists ?? [];
  const completedChecklists = checklistData.filter((c: any) => c.isCompletedToday);
  const totalChecklists = checklistData.length;

  // Alcohol safety alerts
  const expiredCerts = (certifications ?? []).filter((c: any) => c.status === "expired");
  const expiringCerts = (certifications ?? []).filter((c: any) => c.status === "expiring_soon");

  // Inventory alerts
  const belowPar = (inventoryItems ?? []).filter((i: any) => Number(i.currentStock) < Number(i.parLevel));
  const belowReorder = (inventoryItems ?? []).filter((i: any) => Number(i.currentStock) <= Number(i.reorderPoint));

  // Recent incidents (last 7 days)
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const recentIncidents = (incidents ?? []).filter((i: any) => new Date(i.createdAt) > sevenDaysAgo);

  return (
    <div className="p-3 md:p-6 max-w-5xl mx-auto space-y-4">
      {/* ─── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Live Control Center
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
            {" · "}
            {now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
          </p>
        </div>
        <div className="flex gap-2">
          {RESTAURANTS.map((r) => (
            <Button
              key={r.slug}
              variant={slug === r.slug ? "default" : "outline"}
              size="sm"
              onClick={() => navigate(slug === r.slug ? "/" : `/restaurant/${r.slug}`)}
              className="text-xs"
            >
              {r.name}
            </Button>
          ))}
        </div>
      </div>

      {/* ─── SECTION 1: STAFFING RIGHT NOW ──────────────────────────────── */}
      <SectionCard
        icon={Users}
        title="Staffing Right Now"
        badge={workingNow.length > 0 ? { text: `${workingNow.reduce((sum: number, s: any) => sum + (s.assignments?.length || 0), 0)} on floor`, variant: "default" } : undefined}
        link={`/restaurant/${slug}/employees/schedule`}
      >
        {shiftsLoading ? <LoadingSkeleton /> : (
          <div className="space-y-3">
            {/* Working Now */}
            {workingNow.length > 0 ? (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1">
                  <StatusDot color="bg-green-500 animate-pulse" /> Working Now
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {workingNow.flatMap((s: any) =>
                    (s.assignments || []).map((a: any, i: number) => {
                      const [startH] = (s.startTime || "0:0").split(":").map(Number);
                      const hoursIn = Math.max(0, Math.round((currentTimeMinutes - ((startH ?? 0) * 60)) / 60 * 10) / 10);
                      return (
                        <div key={`${s.id}-${i}`} className="flex items-center justify-between bg-muted/50 rounded px-2.5 py-1.5">
                          <div className="flex items-center gap-2">
                            <UserCheck className="w-3.5 h-3.5 text-green-600" />
                            <span className="text-xs font-medium">{a.employeeName}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">{s.roleNeeded}</Badge>
                            <span className="text-[10px] text-muted-foreground">{hoursIn}h in</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <StatusDot color="bg-gray-400" />
                <span>No one currently on shift</span>
              </div>
            )}

            {/* Coming In */}
            {comingIn.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1">
                  <StatusDot color="bg-blue-500" /> Coming In Today
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {comingIn.slice(0, 6).flatMap((s: any) =>
                    (s.assignments || []).map((a: any, i: number) => (
                      <div key={`coming-${s.id}-${i}`} className="flex items-center justify-between bg-blue-50 dark:bg-blue-950/30 rounded px-2.5 py-1.5">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-blue-600" />
                          <span className="text-xs font-medium">{a.employeeName}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">{s.roleNeeded}</Badge>
                          <span className="text-[10px] text-muted-foreground">{s.startTime}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Open shifts (unfilled) */}
            {todayShifts.filter((s: any) => s.isOpen).length > 0 && (
              <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-950/30 rounded px-2.5 py-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                  {todayShifts.filter((s: any) => s.isOpen).length} open shift(s) need coverage
                </span>
              </div>
            )}
          </div>
        )}
      </SectionCard>

      {/* ─── SECTION 2 & 3: TICKETS + TASKS (side by side on desktop) ──── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Employee Tickets */}
        <SectionCard
          icon={MessageSquare}
          title="Employee Tickets"
          badge={openTickets.length > 0 ? { text: `${openTickets.length} open`, variant: urgentTickets.length > 0 ? "destructive" : "secondary" } : { text: "All clear", variant: "outline" }}
          link={`/restaurant/${slug}/employees/tickets`}
        >
          {ticketsLoading ? <LoadingSkeleton /> : openTickets.length === 0 ? (
            <EmptyState text="No open tickets" />
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {openTickets.slice(0, 5).map((t: any) => (
                <div key={t.id} className="flex items-center justify-between bg-muted/50 rounded px-2.5 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <CircleDot className={`w-3 h-3 flex-shrink-0 ${
                      t.priority === "urgent" ? "text-red-500" :
                      t.priority === "high" ? "text-orange-500" :
                      t.priority === "medium" ? "text-yellow-500" : "text-gray-400"
                    }`} />
                    <span className="text-xs truncate">{t.subject}</span>
                  </div>
                  <Badge variant="outline" className={`text-[10px] px-1.5 py-0 flex-shrink-0 ml-2 ${
                    t.priority === "urgent" ? "border-red-300 text-red-700" :
                    t.priority === "high" ? "border-orange-300 text-orange-700" : ""
                  }`}>
                    {t.priority}
                  </Badge>
                </div>
              ))}
              {openTickets.length > 5 && (
                <p className="text-[10px] text-muted-foreground text-center">+{openTickets.length - 5} more</p>
              )}
            </div>
          )}
        </SectionCard>

        {/* Tasks */}
        <SectionCard
          icon={ClipboardCheck}
          title="Tasks & Requests"
          badge={overdueTasks.length > 0 ? { text: `${overdueTasks.length} overdue`, variant: "destructive" } :
                 dueTodayTasks.length > 0 ? { text: `${dueTodayTasks.length} due today`, variant: "secondary" } :
                 activeTasks.length > 0 ? { text: `${activeTasks.length} active`, variant: "outline" } : undefined}
          link={`/restaurant/${slug}/employees/tasks`}
        >
          {tasksLoading ? <LoadingSkeleton /> : activeTasks.length === 0 ? (
            <EmptyState text="No active tasks" />
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {/* Show overdue first, then due today, then rest */}
              {[...overdueTasks, ...dueTodayTasks.filter((t: any) => !overdueTasks.includes(t)), ...activeTasks.filter((t: any) => !overdueTasks.includes(t) && !dueTodayTasks.includes(t))].slice(0, 5).map((t: any) => {
                const isOverdue = overdueTasks.includes(t);
                const isDueToday = dueTodayTasks.includes(t);
                return (
                  <div key={t.id} className={`flex items-center justify-between rounded px-2.5 py-1.5 ${
                    isOverdue ? "bg-red-50 dark:bg-red-950/30" : isDueToday ? "bg-amber-50 dark:bg-amber-950/30" : "bg-muted/50"
                  }`}>
                    <div className="flex items-center gap-2 min-w-0">
                      <CircleDot className={`w-3 h-3 flex-shrink-0 ${
                        isOverdue ? "text-red-500" : isDueToday ? "text-amber-500" : "text-blue-500"
                      }`} />
                      <span className="text-xs truncate">{t.description?.slice(0, 40) || t.category}</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
                      {t.assignedTo && <span className="text-[10px] text-muted-foreground">{t.assignedTo.split(" ")[0]}</span>}
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${
                        isOverdue ? "border-red-300 text-red-700" : isDueToday ? "border-amber-300 text-amber-700" : ""
                      }`}>
                        {isOverdue ? "overdue" : isDueToday ? "today" : t.status}
                      </Badge>
                    </div>
                  </div>
                );
              })}
              {activeTasks.length > 5 && (
                <p className="text-[10px] text-muted-foreground text-center">+{activeTasks.length - 5} more</p>
              )}
            </div>
          )}
        </SectionCard>
      </div>

      {/* ─── SECTION 4: CATERING TODAY ──────────────────────────────────── */}
      <SectionCard
        icon={Calendar}
        title="Catering & Weddings Today"
        badge={allCateringToday.length > 0 ? { text: `${allCateringToday.length} event(s)`, variant: "default" } : undefined}
        link={`/restaurant/${slug}/catering`}
      >
        {(cateringLoading || weddingsLoading) ? <LoadingSkeleton /> : allCateringToday.length === 0 ? (
          <EmptyState text="No catering events scheduled for today" />
        ) : (
          <div className="space-y-2">
            {allCateringToday.map((event: any, idx: number) => {
              const isCatering = event.type === "catering";
              const name = isCatering ? event.eventName : `${event.brideName || ""} & ${event.groomName || ""} Wedding`;
              const time = isCatering ? event.eventTime : event.weddingTime;
              const venue = isCatering ? event.deliveryAddress : event.venueName;
              const status = isCatering ? event.packingStatus : event.pipelineStage;
              const guests = isCatering ? event.guestCount : event.guestCount;
              const statusColor = status === "delivered" || status === "follow_up" ? "bg-green-500" :
                                  status === "driver_confirmed" || status === "event_day" ? "bg-blue-500" :
                                  status === "kitchen_confirmed" || status === "planning" ? "bg-amber-500" : "bg-gray-400";
              return (
                <div key={`${event.type}-${event.id}-${idx}`} className="flex items-start justify-between bg-muted/50 rounded px-3 py-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <StatusDot color={statusColor} />
                      <span className="text-xs font-medium truncate">{name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground ml-4">
                      {time && <span>{time}</span>}
                      {venue && <span className="truncate max-w-[150px]">{venue}</span>}
                      {guests && <span>{guests} guests</span>}
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 flex-shrink-0 ml-2">
                    {(status || "pending").replace(/_/g, " ")}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* ─── SECTION 5: DELIVERY SCHEDULE ───────────────────────────────── */}
      <SectionCard
        icon={Truck}
        title="Deliveries Today"
        badge={todayDeliverySchedule.length > 0 ? { text: `${todayDeliverySchedule.length} expected`, variant: "secondary" } : undefined}
        link={`/restaurant/${slug}/deliveries`}
      >
        {deliveriesLoading ? <LoadingSkeleton /> : todayDeliverySchedule.length === 0 ? (
          <EmptyState text="No deliveries scheduled for today" />
        ) : (
          <div className="space-y-1.5">
            {todayDeliverySchedule.map((d: any, idx: number) => {
              const vendorName = d.vendor?.name || "Unknown Vendor";
              const received = todayReceivedDeliveries.find((r: any) =>
                r.vendorName?.toLowerCase().includes(vendorName.toLowerCase().split(" ")[0])
              );
              const status = received ? received.status : "pending";
              const statusColor = status === "complete" ? "text-green-600" : status === "partial" ? "text-amber-600" : "text-gray-400";
              const statusIcon = status === "complete" ? CheckCircle2 : status === "partial" ? AlertTriangle : Clock;
              const StatusIcon = statusIcon;
              return (
                <div key={`del-${idx}`} className="flex items-center justify-between bg-muted/50 rounded px-2.5 py-1.5">
                  <div className="flex items-center gap-2">
                    <StatusIcon className={`w-3.5 h-3.5 ${statusColor}`} />
                    <span className="text-xs font-medium">{vendorName}</span>
                  </div>
                  <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${
                    status === "complete" ? "border-green-300 text-green-700" :
                    status === "partial" ? "border-amber-300 text-amber-700" : ""
                  }`}>
                    {status === "complete" ? "received" : status === "partial" ? "partial" : "expected"}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* ─── SECTION 6: ADDITIONAL OVERSIGHT (grid) ─────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Checklists */}
        <SectionCard
          icon={ClipboardCheck}
          title="Checklists Today"
          badge={totalChecklists > 0 ? { text: `${completedChecklists.length}/${totalChecklists}`, variant: completedChecklists.length === totalChecklists ? "default" : "secondary" } : undefined}
          link={`/restaurant/${slug}/checklists`}
        >
          {checklistsLoading ? <LoadingSkeleton /> : totalChecklists === 0 ? (
            <EmptyState text="No checklists configured" />
          ) : (
            <div className="space-y-1">
              {checklistData.slice(0, 4).map((c: any) => (
                <div key={c.template.id} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    {c.isCompletedToday ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-muted-foreground" />
                    )}
                    <span className={c.isCompletedToday ? "text-muted-foreground line-through" : ""}>{c.template.name}</span>
                  </div>
                  {c.latestCompletion && (
                    <span className="text-[10px] text-muted-foreground">{c.latestCompletion.completionPercentage}%</span>
                  )}
                </div>
              ))}
              {checklistData.length > 4 && (
                <p className="text-[10px] text-muted-foreground">+{checklistData.length - 4} more</p>
              )}
            </div>
          )}
        </SectionCard>

        {/* Alcohol Safety Alerts */}
        <SectionCard
          icon={ShieldAlert}
          title="Safety Alerts"
          badge={expiredCerts.length > 0 ? { text: `${expiredCerts.length} expired`, variant: "destructive" } :
                 expiringCerts.length > 0 ? { text: `${expiringCerts.length} expiring`, variant: "secondary" } :
                 { text: "All clear", variant: "outline" }}
          link={`/restaurant/${slug}/bar/alcohol-safety`}
        >
          {expiredCerts.length === 0 && expiringCerts.length === 0 && recentIncidents.length === 0 ? (
            <EmptyState text="No safety alerts" />
          ) : (
            <div className="space-y-1.5">
              {expiredCerts.length > 0 && (
                <div className="flex items-center gap-2 bg-red-50 dark:bg-red-950/30 rounded px-2 py-1">
                  <XCircle className="w-3.5 h-3.5 text-red-500" />
                  <span className="text-xs text-red-700 dark:text-red-400">{expiredCerts.length} expired cert(s)</span>
                </div>
              )}
              {expiringCerts.length > 0 && (
                <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-950/30 rounded px-2 py-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                  <span className="text-xs text-amber-700 dark:text-amber-400">{expiringCerts.length} expiring soon</span>
                </div>
              )}
              {recentIncidents.length > 0 && (
                <div className="flex items-center gap-2 bg-muted/50 rounded px-2 py-1">
                  <Bell className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs">{recentIncidents.length} incident(s) this week</span>
                </div>
              )}
            </div>
          )}
        </SectionCard>

        {/* Inventory Alerts */}
        <SectionCard
          icon={Package}
          title="Inventory Alerts"
          badge={belowReorder.length > 0 ? { text: `${belowReorder.length} critical`, variant: "destructive" } :
                 belowPar.length > 0 ? { text: `${belowPar.length} low`, variant: "secondary" } :
                 { text: "Stocked", variant: "outline" }}
          link={`/restaurant/${slug}/inventory`}
        >
          {belowPar.length === 0 ? (
            <EmptyState text="All items above par level" />
          ) : (
            <div className="space-y-1">
              {belowReorder.slice(0, 3).map((item: any) => (
                <div key={item.id} className="flex items-center justify-between text-xs bg-red-50 dark:bg-red-950/30 rounded px-2 py-1">
                  <span className="truncate">{item.name}</span>
                  <span className="text-red-600 font-medium flex-shrink-0 ml-2">{Number(item.currentStock)}/{Number(item.parLevel)} {item.unitOfMeasure}</span>
                </div>
              ))}
              {belowPar.filter((i: any) => !belowReorder.includes(i)).slice(0, 2).map((item: any) => (
                <div key={item.id} className="flex items-center justify-between text-xs bg-amber-50 dark:bg-amber-950/30 rounded px-2 py-1">
                  <span className="truncate">{item.name}</span>
                  <span className="text-amber-600 font-medium flex-shrink-0 ml-2">{Number(item.currentStock)}/{Number(item.parLevel)} {item.unitOfMeasure}</span>
                </div>
              ))}
              {belowPar.length > 5 && (
                <p className="text-[10px] text-muted-foreground">+{belowPar.length - 5} more items low</p>
              )}
            </div>
          )}
        </SectionCard>
      </div>

      {/* ─── Quick Stats Footer ─────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-muted/50 rounded-lg p-3 text-center">
          <p className="text-lg font-bold text-foreground">{(employees ?? []).length}</p>
          <p className="text-[10px] text-muted-foreground">Total Staff</p>
        </div>
        <div className="bg-muted/50 rounded-lg p-3 text-center">
          <p className="text-lg font-bold text-foreground">{todayShifts.length}</p>
          <p className="text-[10px] text-muted-foreground">Shifts Today</p>
        </div>
        <div className="bg-muted/50 rounded-lg p-3 text-center">
          <p className="text-lg font-bold text-foreground">{allCateringToday.length}</p>
          <p className="text-[10px] text-muted-foreground">Events Today</p>
        </div>
        <div className="bg-muted/50 rounded-lg p-3 text-center">
          <p className="text-lg font-bold text-foreground">{todayDeliverySchedule.length}</p>
          <p className="text-[10px] text-muted-foreground">Deliveries</p>
        </div>
      </div>
    </div>
  );
}
