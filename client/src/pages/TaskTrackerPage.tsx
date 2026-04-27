import { useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  ClipboardList, Plus, ArrowLeft, Trash2, MessageSquare,
  Clock, User, Calendar, Send, Filter,
} from "lucide-react";

const CATEGORIES = [
  { value: "customer_complaint", label: "Customer Complaint", color: "bg-red-100 text-red-700" },
  { value: "donation_request", label: "Donation Request", color: "bg-pink-100 text-pink-700" },
  { value: "vendor_request", label: "Vendor Request", color: "bg-cyan-100 text-cyan-700" },
  { value: "partnership", label: "Partnership", color: "bg-indigo-100 text-indigo-700" },
  { value: "general", label: "General", color: "bg-gray-100 text-gray-700" },
];

const STATUSES = [
  { value: "new", label: "New", color: "bg-blue-100 text-blue-700" },
  { value: "in_progress", label: "In Progress", color: "bg-amber-100 text-amber-700" },
  { value: "waiting", label: "Waiting", color: "bg-purple-100 text-purple-700" },
  { value: "resolved", label: "Resolved", color: "bg-green-100 text-green-700" },
];

const PRIORITIES = [
  { value: "low", label: "Low", color: "bg-gray-100 text-gray-700" },
  { value: "medium", label: "Medium", color: "bg-blue-100 text-blue-700" },
  { value: "high", label: "High", color: "bg-orange-100 text-orange-700" },
  { value: "urgent", label: "Urgent", color: "bg-red-100 text-red-700" },
];

const ROLES = [
  { value: "all", label: "All Roles" },
  { value: "owner", label: "Owner" },
  { value: "manager", label: "Manager" },
  { value: "employee", label: "Employee" },
  { value: "bartender", label: "Bartender" },
  { value: "server", label: "Server" },
  { value: "host", label: "Host" },
  { value: "kitchen", label: "Kitchen" },
];

export default function TaskTrackerPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "sangrias";
  const { user } = useAuth();
  const [tab, setTab] = useState("all");
  const [selectedTask, setSelectedTask] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<any>({});
  const [noteText, setNoteText] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const tasks = trpc.taskRequests.list.useQuery({ restaurantSlug: slug, status: tab !== "all" ? tab : undefined });
  const summary = trpc.taskRequests.getSummary.useQuery({ restaurantSlug: slug });
  const detail = trpc.taskRequests.getById.useQuery({ id: selectedTask! }, { enabled: !!selectedTask });

  const createMut = trpc.taskRequests.create.useMutation({
    onSuccess: () => { toast.success("Task created"); setShowCreate(false); setForm({}); tasks.refetch(); summary.refetch(); },
    onError: (e: any) => toast.error(e.message),
  });
  const updateMut = trpc.taskRequests.update.useMutation({
    onSuccess: () => { toast.success("Updated"); detail.refetch(); tasks.refetch(); summary.refetch(); },
  });
  const deleteMut = trpc.taskRequests.delete.useMutation({
    onSuccess: () => { toast.success("Deleted"); setSelectedTask(null); tasks.refetch(); summary.refetch(); },
  });
  const addNoteMut = trpc.taskRequests.addNote.useMutation({
    onSuccess: () => { toast.success("Note added"); setNoteText(""); detail.refetch(); },
  });

  // Filter tasks by role and category
  const filteredTasks = (tasks.data ?? []).filter((t: any) => {
    if (roleFilter !== "all" && t.assignedTo) {
      const assigned = t.assignedTo.toLowerCase();
      if (!assigned.includes(roleFilter.toLowerCase())) return false;
    } else if (roleFilter !== "all" && !t.assignedTo) {
      return false;
    }
    if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
    return true;
  });

  // Detail view
  if (selectedTask && detail.data) {
    const t = detail.data;
    const statusInfo = STATUSES.find(s => s.value === t.status);
    const priorityInfo = PRIORITIES.find(p => p.value === t.priority);
    const catInfo = CATEGORIES.find(c => c.value === t.category);
    return (
      <div className="container max-w-3xl py-6 space-y-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setSelectedTask(null)}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
          <h1 className="text-lg font-bold flex-1">Task #{t.id}</h1>
          <Button variant="outline" size="sm" className="text-red-600" onClick={() => { if (confirm("Delete?")) deleteMut.mutate({ id: t.id }); }}>
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>

        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge className={catInfo?.color || ""}>{catInfo?.label || t.category}</Badge>
              <Badge className={statusInfo?.color}>{statusInfo?.label}</Badge>
              <Badge className={priorityInfo?.color}>{priorityInfo?.label} priority</Badge>
            </div>
            {t.description && <p className="text-sm">{t.description}</p>}
            <div className="grid grid-cols-2 gap-2 text-sm">
              {t.requesterName && <div><span className="text-muted-foreground">From:</span> {t.requesterName}</div>}
              {t.requesterContact && <div><span className="text-muted-foreground">Contact:</span> {t.requesterContact}</div>}
              {t.assignedTo && <div><span className="text-muted-foreground">Assigned:</span> {t.assignedTo}</div>}
              {t.dueDate && <div><span className="text-muted-foreground">Due:</span> {new Date(t.dueDate).toLocaleDateString()}</div>}
              <div><span className="text-muted-foreground">Received:</span> {new Date(t.dateReceived).toLocaleDateString()}</div>
            </div>
          </CardContent>
        </Card>

        {/* Quick status/priority/assignment updates */}
        <div className="grid sm:grid-cols-3 gap-3">
          <Select value={t.status} onValueChange={(v) => updateMut.mutate({ id: t.id, status: v })}>
            <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>{STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={t.priority} onValueChange={(v) => updateMut.mutate({ id: t.id, priority: v })}>
            <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
            <SelectContent>{PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
          </Select>
          <Input placeholder="Assign to..." defaultValue={t.assignedTo || ""} onBlur={(e) => { if (e.target.value !== (t.assignedTo || "")) updateMut.mutate({ id: t.id, assignedTo: e.target.value }); }} />
        </div>

        {/* Notes */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><MessageSquare className="w-4 h-4" /> Notes ({t.notes.length})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {t.notes.map((n: any) => (
              <div key={n.id} className="border-l-2 border-muted pl-3 py-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <User className="w-3 h-3" /> {n.authorName}
                  <Clock className="w-3 h-3 ml-1" /> {new Date(n.createdAt).toLocaleString()}
                </div>
                <p className="text-sm mt-1">{n.content}</p>
              </div>
            ))}
            <div className="flex gap-2">
              <Textarea placeholder="Add a note..." value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={2} className="flex-1" />
              <Button size="sm" onClick={() => { if (noteText.trim()) addNoteMut.mutate({ taskRequestId: t.id, authorName: user?.name || "Unknown", content: noteText }); }} disabled={!noteText.trim() || addNoteMut.isPending}>
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // List view
  const hasActiveFilters = roleFilter !== "all" || categoryFilter !== "all";

  return (
    <div className="container py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><ClipboardList className="w-6 h-6" /> Task Tracker</h1>
          <p className="text-muted-foreground">Track customer complaints, donation requests, vendor issues, and more</p>
        </div>
        <Button onClick={() => { setForm({}); setShowCreate(true); }}><Plus className="w-4 h-4 mr-1" /> New Task</Button>
      </div>

      {summary.data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STATUSES.map(s => (
            <Card key={s.value} className="cursor-pointer hover:shadow-md" onClick={() => setTab(s.value)}>
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">{(summary.data.byStatus as any)[s.value] || 0}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filters row: role + category */}
      <div className="flex flex-wrap items-center gap-3 p-3 bg-muted/30 rounded-lg">
        <Filter className="w-4 h-4 text-muted-foreground" />
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Filter by role" /></SelectTrigger>
          <SelectContent>
            {ROLES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[180px] h-8 text-xs"><SelectValue placeholder="Filter by category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" className="text-xs h-8" onClick={() => { setRoleFilter("all"); setCategoryFilter("all"); }}>
            Clear Filters
          </Button>
        )}
        {hasActiveFilters && (
          <span className="text-xs text-muted-foreground ml-auto">{filteredTasks.length} tasks shown</span>
        )}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          {STATUSES.map(s => <TabsTrigger key={s.value} value={s.value}>{s.label}</TabsTrigger>)}
        </TabsList>
        <TabsContent value={tab} className="space-y-3 mt-4">
          {filteredTasks.map((t: any) => {
            const statusInfo = STATUSES.find(s => s.value === t.status);
            const priorityInfo = PRIORITIES.find(p => p.value === t.priority);
            const catInfo = CATEGORIES.find(c => c.value === t.category);
            return (
              <Card key={t.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setSelectedTask(t.id)}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge className={catInfo?.color || ""} variant="outline">{catInfo?.label || t.category}</Badge>
                        <Badge className={priorityInfo?.color} variant="outline">{priorityInfo?.label}</Badge>
                        {t.assignedTo && <span className="text-xs text-muted-foreground">→ {t.assignedTo}</span>}
                      </div>
                      <p className="text-sm line-clamp-1">{t.description || "No description"}</p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                        {t.requesterName && <span><User className="w-3 h-3 inline mr-1" />{t.requesterName}</span>}
                        <span><Calendar className="w-3 h-3 inline mr-1" />{new Date(t.dateReceived).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <Badge className={statusInfo?.color}>{statusInfo?.label}</Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {!filteredTasks.length && !tasks.isLoading && (
            <p className="text-center text-muted-foreground py-8">
              {hasActiveFilters ? "No tasks match the current filters." : "No tasks found."}
            </p>
          )}
        </TabsContent>
      </Tabs>

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>New Task / Request</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={form.category || ""} onValueChange={(v) => setForm((p: any) => ({ ...p, category: v }))}>
              <SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>{CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
            <Input placeholder="Title" value={form.title || ""} onChange={e => setForm((p: any) => ({ ...p, title: e.target.value }))} />
            <Textarea placeholder="Description..." value={form.description || ""} onChange={e => setForm((p: any) => ({ ...p, description: e.target.value }))} rows={3} />
            <div className="grid grid-cols-2 gap-3">
              <Input placeholder="Requester name" value={form.requesterName || ""} onChange={e => setForm((p: any) => ({ ...p, requesterName: e.target.value }))} />
              <Input placeholder="Contact info" value={form.requesterContact || ""} onChange={e => setForm((p: any) => ({ ...p, requesterContact: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select value={form.priority || "medium"} onValueChange={(v) => setForm((p: any) => ({ ...p, priority: v }))}>
                <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
                <SelectContent>{PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
              <Input placeholder="Assign to (name or role)..." value={form.assignedTo || ""} onChange={e => setForm((p: any) => ({ ...p, assignedTo: e.target.value }))} />
            </div>
            <Input type="date" value={form.dueDate || ""} onChange={e => setForm((p: any) => ({ ...p, dueDate: e.target.value }))} />
          </div>
          <DialogFooter>
            <Button onClick={() => createMut.mutate({ ...form, restaurantSlug: slug, requestedBy: user?.name || "Unknown" })} disabled={!form.category || createMut.isPending}>
              {createMut.isPending ? "Creating..." : "Create Task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
