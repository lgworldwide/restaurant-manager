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
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  Ticket, Plus, ArrowLeft, Send, Lock, Eye, EyeOff,
  Clock, User, MessageSquare, AlertTriangle, Shield,
} from "lucide-react";

const TICKET_CATEGORIES = [
  { value: "workplace_concern", label: "Workplace Concern" },
  { value: "equipment_problem", label: "Equipment Problem" },
  { value: "schedule_conflict", label: "Schedule Conflict" },
  { value: "interpersonal", label: "Interpersonal Issue" },
  { value: "suggestion", label: "Suggestion" },
  { value: "meeting_request", label: "Meeting Request" },
];

const TICKET_STATUSES = [
  { value: "submitted", label: "Submitted", color: "bg-blue-100 text-blue-700" },
  { value: "acknowledged", label: "Acknowledged", color: "bg-purple-100 text-purple-700" },
  { value: "in_progress", label: "In Progress", color: "bg-amber-100 text-amber-700" },
  { value: "resolved", label: "Resolved", color: "bg-green-100 text-green-700" },
];

const PRIORITIES = [
  { value: "low", label: "Low", color: "bg-gray-100 text-gray-700" },
  { value: "medium", label: "Medium", color: "bg-blue-100 text-blue-700" },
  { value: "high", label: "High", color: "bg-orange-100 text-orange-700" },
  { value: "urgent", label: "Urgent", color: "bg-red-100 text-red-700" },
];

export default function EmployeeTicketsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "sangrias";
  const { user } = useAuth();
  const isManager = user?.role === "owner" || user?.role === "admin" || user?.role === "manager";
  const [tab, setTab] = useState("all");
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<any>({});
  const [msgText, setMsgText] = useState("");
  const [isInternal, setIsInternal] = useState(false);

  const tickets = trpc.employeeTickets.list.useQuery({
    restaurantSlug: slug,
    status: tab !== "all" && tab !== "mine" ? tab : undefined,
    myOnly: tab === "mine" ? true : undefined,
  });
  const summary = trpc.employeeTickets.getSummary.useQuery({ restaurantSlug: slug });
  const detail = trpc.employeeTickets.getById.useQuery({ id: selectedTicket! }, { enabled: !!selectedTicket });

  const createMut = trpc.employeeTickets.create.useMutation({
    onSuccess: () => { toast.success("Ticket submitted"); setShowCreate(false); setForm({}); tickets.refetch(); summary.refetch(); },
    onError: (e: any) => toast.error(e.message),
  });
  const updateMut = trpc.employeeTickets.update.useMutation({
    onSuccess: () => { toast.success("Updated"); detail.refetch(); tickets.refetch(); summary.refetch(); },
  });
  const addMsgMut = trpc.employeeTickets.addMessage.useMutation({
    onSuccess: () => { toast.success("Message sent"); setMsgText(""); setIsInternal(false); detail.refetch(); },
  });

  // Detail view
  if (selectedTicket && detail.data) {
    const t = detail.data;
    const statusInfo = TICKET_STATUSES.find(s => s.value === t.status);
    const priorityInfo = PRIORITIES.find(p => p.value === t.priority);
    const catInfo = TICKET_CATEGORIES.find(c => c.value === t.category);
    return (
      <div className="container max-w-3xl py-6 space-y-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setSelectedTicket(null)}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
          <h1 className="text-lg font-bold flex-1">Ticket #{t.id}: {t.subject}</h1>
          {t.isSensitive && <Badge variant="destructive" className="text-xs"><Shield className="w-3 h-3 mr-1" /> Sensitive</Badge>}
        </div>

        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{catInfo?.label || t.category}</Badge>
              <Badge className={statusInfo?.color}>{statusInfo?.label}</Badge>
              <Badge className={priorityInfo?.color}>{priorityInfo?.label} priority</Badge>
            </div>
            {t.description && <p className="text-sm">{t.description}</p>}
            <div className="text-xs text-muted-foreground flex items-center gap-3">
              <span><User className="w-3 h-3 inline mr-1" />{t.submittedByName}</span>
              <span><Clock className="w-3 h-3 inline mr-1" />{new Date(t.createdAt).toLocaleString()}</span>
              {t.assignedTo && <span>Assigned to: {t.assignedTo}</span>}
            </div>
          </CardContent>
        </Card>

        {/* Manager controls */}
        {isManager && (
          <div className="grid sm:grid-cols-3 gap-3">
            <Select value={t.status} onValueChange={(v) => updateMut.mutate({ id: t.id, status: v })}>
              <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>{TICKET_STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={t.priority} onValueChange={(v) => updateMut.mutate({ id: t.id, priority: v })}>
              <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
              <SelectContent>{PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
            <Input placeholder="Assign to..." defaultValue={t.assignedTo || ""} onBlur={(e) => { if (e.target.value !== (t.assignedTo || "")) updateMut.mutate({ id: t.id, assignedTo: e.target.value }); }} />
          </div>
        )}

        {/* Messages */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><MessageSquare className="w-4 h-4" /> Messages</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {t.messages.map((m: any) => (
              <div key={m.id} className={`border-l-2 pl-3 py-1 ${m.isInternalNote ? "border-amber-400 bg-amber-50/50 rounded" : m.authorRole === "manager" ? "border-blue-400" : "border-muted"}`}>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <User className="w-3 h-3" /> {m.authorName}
                  <Badge variant="outline" className="text-xs">{m.authorRole}</Badge>
                  {m.isInternalNote && <Badge variant="outline" className="text-xs text-amber-600"><EyeOff className="w-3 h-3 mr-1" />Internal</Badge>}
                  <Clock className="w-3 h-3 ml-1" /> {new Date(m.createdAt).toLocaleString()}
                </div>
                <p className="text-sm mt-1">{m.content}</p>
              </div>
            ))}
            <div className="space-y-2">
              <div className="flex gap-2">
                <Textarea placeholder={isInternal ? "Internal note (management only)..." : "Reply..."} value={msgText} onChange={(e) => setMsgText(e.target.value)} rows={2} className="flex-1" />
                <Button size="sm" onClick={() => { if (msgText.trim()) addMsgMut.mutate({ ticketId: t.id, content: msgText, isInternalNote: isInternal }); }} disabled={!msgText.trim() || addMsgMut.isPending}>
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              {isManager && (
                <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                  <Checkbox checked={isInternal} onCheckedChange={(v) => setIsInternal(!!v)} />
                  <EyeOff className="w-3 h-3" /> Internal note (visible to management only)
                </label>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // List view
  return (
    <div className="container py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Ticket className="w-6 h-6" /> Employee Tickets</h1>
          <p className="text-muted-foreground">{isManager ? "Manage employee concerns and requests" : "Submit and track your concerns"}</p>
        </div>
        <Button onClick={() => { setForm({}); setShowCreate(true); }}><Plus className="w-4 h-4 mr-1" /> New Ticket</Button>
      </div>

      {summary.data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {TICKET_STATUSES.map(s => (
            <Card key={s.value} className="cursor-pointer hover:shadow-md" onClick={() => setTab(s.value)}>
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold">{(summary.data.byStatus as any)[s.value] || 0}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="mine">My Tickets</TabsTrigger>
          {TICKET_STATUSES.map(s => <TabsTrigger key={s.value} value={s.value}>{s.label}</TabsTrigger>)}
        </TabsList>
        <TabsContent value={tab} className="space-y-3 mt-4">
          {tickets.data?.map((t: any) => {
            const statusInfo = TICKET_STATUSES.find(s => s.value === t.status);
            const priorityInfo = PRIORITIES.find(p => p.value === t.priority);
            return (
              <Card key={t.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setSelectedTicket(t.id)}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-sm">{t.subject}</span>
                        {t.isSensitive && <Shield className="w-3 h-3 text-red-500" />}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <User className="w-3 h-3" /> {t.submittedByName}
                        <Clock className="w-3 h-3 ml-1" /> {new Date(t.createdAt).toLocaleDateString()}
                        <Badge className={priorityInfo?.color} variant="outline">{priorityInfo?.label}</Badge>
                        {t.assignedTo && <span>→ {t.assignedTo}</span>}
                      </div>
                    </div>
                    <Badge className={statusInfo?.color}>{statusInfo?.label}</Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {!tickets.data?.length && !tickets.isLoading && (
            <p className="text-center text-muted-foreground py-8">No tickets found.</p>
          )}
        </TabsContent>
      </Tabs>

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Submit a Ticket</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={form.category || ""} onValueChange={(v) => setForm((p: any) => ({ ...p, category: v }))}>
              <SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>{TICKET_CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
            <Input placeholder="Subject" value={form.subject || ""} onChange={e => setForm((p: any) => ({ ...p, subject: e.target.value }))} />
            <Textarea placeholder="Describe your concern..." value={form.description || ""} onChange={e => setForm((p: any) => ({ ...p, description: e.target.value }))} rows={4} />
            <Select value={form.priority || "medium"} onValueChange={(v) => setForm((p: any) => ({ ...p, priority: v }))}>
              <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
              <SelectContent>{PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button onClick={() => createMut.mutate({ ...form, restaurantSlug: slug })} disabled={!form.category || !form.subject || createMut.isPending}>
              {createMut.isPending ? "Submitting..." : "Submit Ticket"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
