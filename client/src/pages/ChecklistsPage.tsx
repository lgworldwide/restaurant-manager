import { useState, useMemo } from "react";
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
  ClipboardCheck, CheckCircle2, Circle, Clock, AlertTriangle,
  Plus, Trash2, Edit, ChevronDown, ChevronRight, Thermometer,
  StickyNote, User, Calendar,
} from "lucide-react";

type Task = { id: string; label: string; requiresTemp?: boolean; requiresNote?: boolean };
type TaskResult = { taskId: string; completed: boolean; tempValue?: string; note?: string };

const CATEGORY_LABELS: Record<string, string> = {
  opening: "Opening Tasks",
  closing: "Closing Tasks",
  foh: "FOH Duties",
  bar: "Bar",
  cleaning: "Deep Cleaning",
  manager: "Manager",
  temperature: "Temperature Log",
  ice_machine: "Ice Machine",
};

const SHIFT_TYPES = [
  { value: "open", label: "Opening Shift" },
  { value: "close", label: "Closing Shift" },
  { value: "mid", label: "Mid Shift" },
  { value: "all_day", label: "All Day" },
];

export default function ChecklistsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "sangrias";
  const { user } = useAuth();
  const isManager = user?.role === "owner" || user?.role === "admin" || user?.role === "manager";
  const [tab, setTab] = useState("checklists");
  const [activeChecklist, setActiveChecklist] = useState<number | null>(null);
  const [shiftType, setShiftType] = useState("mid");
  const [taskResults, setTaskResults] = useState<Record<string, TaskResult>>({});
  const [completionNotes, setCompletionNotes] = useState("");
  const [showManage, setShowManage] = useState(false);
  const [editTemplate, setEditTemplate] = useState<any>(null);
  const [editTasks, setEditTasks] = useState<Task[]>([]);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("opening");
  const [historyTemplateId, setHistoryTemplateId] = useState<number | undefined>();
  const [expandedCompletion, setExpandedCompletion] = useState<number | null>(null);

  const templates = trpc.checklists.listTemplates.useQuery({ restaurantSlug: slug });
  const dashboard = trpc.checklists.getDashboard.useQuery({ restaurantSlug: slug });
  const completions = trpc.checklists.listCompletions.useQuery({ restaurantSlug: slug, templateId: historyTemplateId, limit: 50 });
  const recordMutation = trpc.checklists.recordCompletion.useMutation({
    onSuccess: () => {
      toast.success("Checklist completed!");
      setActiveChecklist(null);
      setTaskResults({});
      setCompletionNotes("");
      dashboard.refetch();
      completions.refetch();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const createMutation = trpc.checklists.createTemplate.useMutation({
    onSuccess: () => { toast.success("Checklist created"); templates.refetch(); dashboard.refetch(); setShowManage(false); },
  });
  const updateMutation = trpc.checklists.updateTemplate.useMutation({
    onSuccess: () => { toast.success("Checklist updated"); templates.refetch(); dashboard.refetch(); setEditTemplate(null); },
  });
  const deleteMutation = trpc.checklists.deleteTemplate.useMutation({
    onSuccess: () => { toast.success("Checklist removed"); templates.refetch(); dashboard.refetch(); },
  });

  const activeTemplate = useMemo(() => {
    if (!activeChecklist || !templates.data) return null;
    return templates.data.find((t: any) => t.id === activeChecklist) || null;
  }, [activeChecklist, templates.data]);

  const groupedTemplates = useMemo(() => {
    if (!dashboard.data) return {};
    const groups: Record<string, typeof dashboard.data> = {};
    for (const item of dashboard.data) {
      const cat = item.template.category;
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(item);
    }
    return groups;
  }, [dashboard.data]);

  function toggleTask(taskId: string, task: Task) {
    setTaskResults(prev => {
      const existing = prev[taskId];
      return { ...prev, [taskId]: { ...existing, taskId, completed: !existing?.completed } };
    });
  }

  function setTempValue(taskId: string, value: string) {
    setTaskResults(prev => ({
      ...prev,
      [taskId]: { ...prev[taskId], taskId, completed: prev[taskId]?.completed ?? false, tempValue: value },
    }));
  }

  function setNoteValue(taskId: string, value: string) {
    setTaskResults(prev => ({
      ...prev,
      [taskId]: { ...prev[taskId], taskId, completed: prev[taskId]?.completed ?? false, note: value },
    }));
  }

  function submitChecklist() {
    if (!activeTemplate) return;
    const tasks = activeTemplate.tasks as Task[];
    const results: TaskResult[] = tasks.map(t => ({
      taskId: t.id,
      completed: taskResults[t.id]?.completed ?? false,
      tempValue: taskResults[t.id]?.tempValue,
      note: taskResults[t.id]?.note,
    }));
    recordMutation.mutate({
      templateId: activeTemplate.id,
      restaurantSlug: slug,
      completedByName: user?.name || "Unknown",
      shiftType,
      taskResults: results,
      notes: completionNotes || undefined,
    });
  }

  function startEdit(template: any) {
    setEditTemplate(template);
    setEditName(template.name);
    setEditCategory(template.category);
    setEditTasks([...(template.tasks as Task[])]);
  }

  function addEditTask() {
    const id = `custom_${Date.now()}`;
    setEditTasks(prev => [...prev, { id, label: "" }]);
  }

  function removeEditTask(id: string) {
    setEditTasks(prev => prev.filter(t => t.id !== id));
  }

  function saveEdit() {
    if (!editTemplate) return;
    updateMutation.mutate({
      id: editTemplate.id,
      name: editName,
      category: editCategory,
      tasks: editTasks.filter(t => t.label.trim()),
    });
  }

  // Active checklist completion view
  if (activeTemplate) {
    const tasks = activeTemplate.tasks as Task[];
    const completedCount = Object.values(taskResults).filter(r => r.completed).length;
    const pct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

    return (
      <div className="container max-w-2xl py-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{activeTemplate.name}</h1>
            <p className="text-sm text-muted-foreground">{CATEGORY_LABELS[activeTemplate.category] || activeTemplate.category}</p>
          </div>
          <Button variant="outline" onClick={() => { setActiveChecklist(null); setTaskResults({}); }}>Cancel</Button>
        </div>

        <div className="flex items-center gap-3">
          <Select value={shiftType} onValueChange={setShiftType}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              {SHIFT_TYPES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex-1">
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-green-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <span className="text-sm font-medium">{completedCount}/{tasks.length}</span>
        </div>

        <div className="space-y-2">
          {tasks.map((task, i) => {
            const result = taskResults[task.id];
            const isChecked = result?.completed ?? false;
            return (
              <Card key={task.id} className={`transition-colors ${isChecked ? "bg-green-50 border-green-200" : ""}`}>
                <CardContent className="p-3">
                  <div className="flex items-start gap-3 cursor-pointer" onClick={() => toggleTask(task.id, task)}>
                    {isChecked ? (
                      <CheckCircle2 className="w-6 h-6 text-green-600 mt-0.5 flex-shrink-0" />
                    ) : (
                      <Circle className="w-6 h-6 text-muted-foreground mt-0.5 flex-shrink-0" />
                    )}
                    <div className="flex-1">
                      <span className={`text-sm ${isChecked ? "line-through text-muted-foreground" : ""}`}>
                        {i + 1}. {task.label}
                      </span>
                    </div>
                  </div>
                  {task.requiresTemp && (
                    <div className="flex items-center gap-2 mt-2 ml-9">
                      <Thermometer className="w-4 h-4 text-orange-500" />
                      <Input
                        placeholder="Temperature (°F)"
                        value={result?.tempValue || ""}
                        onChange={(e) => setTempValue(task.id, e.target.value)}
                        className="w-32 h-8 text-sm"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  )}
                  {task.requiresNote && (
                    <div className="flex items-center gap-2 mt-2 ml-9">
                      <StickyNote className="w-4 h-4 text-blue-500" />
                      <Input
                        placeholder="Notes..."
                        value={result?.note || ""}
                        onChange={(e) => setNoteValue(task.id, e.target.value)}
                        className="h-8 text-sm"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Textarea
          placeholder="Additional notes (optional)..."
          value={completionNotes}
          onChange={(e) => setCompletionNotes(e.target.value)}
          rows={2}
        />

        <Button onClick={submitChecklist} disabled={recordMutation.isPending} className="w-full" size="lg">
          {recordMutation.isPending ? "Submitting..." : `Submit Checklist (${pct}% complete)`}
        </Button>
      </div>
    );
  }

  return (
    <div className="container py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Operations Checklists</h1>
          <p className="text-muted-foreground">Digital checklists for daily operations</p>
        </div>
        {isManager && (
          <Button onClick={() => { setShowManage(true); setEditName(""); setEditCategory("opening"); setEditTasks([{ id: "1", label: "" }]); }}>
            <Plus className="w-4 h-4 mr-1" /> New Checklist
          </Button>
        )}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="checklists">Today's Checklists</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          {isManager && <TabsTrigger value="manage">Manage</TabsTrigger>}
        </TabsList>

        <TabsContent value="checklists" className="space-y-6 mt-4">
          {Object.entries(groupedTemplates).map(([category, items]) => (
            <div key={category}>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                {CATEGORY_LABELS[category] || category}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item: any) => {
                  const tasks = item.template.tasks as Task[];
                  const isCompleted = item.isCompletedToday;
                  const latest = item.latestCompletion;
                  return (
                    <Card
                      key={item.template.id}
                      className={`cursor-pointer hover:shadow-md transition-shadow ${isCompleted ? "border-green-300 bg-green-50/50" : "border-amber-200 bg-amber-50/30"}`}
                      onClick={() => setActiveChecklist(item.template.id)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <h4 className="font-semibold text-sm">{item.template.name}</h4>
                          {isCompleted ? (
                            <Badge variant="outline" className="bg-green-100 text-green-700 border-green-300 text-xs">
                              <CheckCircle2 className="w-3 h-3 mr-1" /> Done
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-300 text-xs">
                              <AlertTriangle className="w-3 h-3 mr-1" /> Pending
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{tasks.length} tasks</p>
                        {latest && (
                          <div className="mt-2 text-xs text-muted-foreground flex items-center gap-1">
                            <User className="w-3 h-3" /> {latest.completedByName}
                            <Clock className="w-3 h-3 ml-2" /> {new Date(latest.completedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            <span className="ml-1">({latest.completionPercentage}%)</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
          {!dashboard.data?.length && !dashboard.isLoading && (
            <p className="text-center text-muted-foreground py-8">No checklists configured for this restaurant.</p>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4 mt-4">
          <div className="flex items-center gap-3">
            <Select value={historyTemplateId?.toString() || "all"} onValueChange={(v) => setHistoryTemplateId(v === "all" ? undefined : Number(v))}>
              <SelectTrigger className="w-64"><SelectValue placeholder="All checklists" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Checklists</SelectItem>
                {templates.data?.map((t: any) => (
                  <SelectItem key={t.id} value={t.id.toString()}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            {completions.data?.map((c: any) => {
              const template = templates.data?.find((t: any) => t.id === c.templateId);
              const isExpanded = expandedCompletion === c.id;
              const results = c.taskResults as TaskResult[];
              const tasks = (template?.tasks || []) as Task[];
              return (
                <Card key={c.id}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between cursor-pointer" onClick={() => setExpandedCompletion(isExpanded ? null : c.id)}>
                      <div className="flex items-center gap-3">
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        <div>
                          <span className="font-medium text-sm">{template?.name || `Template #${c.templateId}`}</span>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <User className="w-3 h-3" /> {c.completedByName}
                            <Calendar className="w-3 h-3 ml-1" /> {new Date(c.completedAt).toLocaleDateString()}
                            <Clock className="w-3 h-3 ml-1" /> {new Date(c.completedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            <Badge variant="outline" className="text-xs">{c.shiftType}</Badge>
                          </div>
                        </div>
                      </div>
                      <Badge variant={c.completionPercentage === 100 ? "default" : "secondary"} className={c.completionPercentage === 100 ? "bg-green-600" : c.completionPercentage >= 80 ? "bg-amber-500" : "bg-red-500"}>
                        {c.completionPercentage}%
                      </Badge>
                    </div>
                    {isExpanded && (
                      <div className="mt-3 ml-7 space-y-1">
                        {results.map((r, i) => {
                          const task = tasks.find(t => t.id === r.taskId);
                          return (
                            <div key={r.taskId} className="flex items-center gap-2 text-sm">
                              {r.completed ? (
                                <CheckCircle2 className="w-4 h-4 text-green-600" />
                              ) : (
                                <Circle className="w-4 h-4 text-red-400" />
                              )}
                              <span className={r.completed ? "text-muted-foreground" : "text-red-600"}>
                                {task?.label || r.taskId}
                              </span>
                              {r.tempValue && <Badge variant="outline" className="text-xs"><Thermometer className="w-3 h-3 mr-1" />{r.tempValue}°F</Badge>}
                              {r.note && <Badge variant="outline" className="text-xs"><StickyNote className="w-3 h-3 mr-1" />{r.note}</Badge>}
                            </div>
                          );
                        })}
                        {c.notes && <p className="text-xs text-muted-foreground mt-2 italic">Notes: {c.notes}</p>}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
            {!completions.data?.length && !completions.isLoading && (
              <p className="text-center text-muted-foreground py-8">No completion history yet.</p>
            )}
          </div>
        </TabsContent>

        {isManager && (
          <TabsContent value="manage" className="space-y-4 mt-4">
            {templates.data?.map((t: any) => {
              const tasks = t.tasks as Task[];
              return (
                <Card key={t.id}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">{t.name}</h4>
                      <p className="text-xs text-muted-foreground">{CATEGORY_LABELS[t.category] || t.category} · {tasks.length} tasks</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => startEdit(t)}><Edit className="w-4 h-4" /></Button>
                      <Button variant="outline" size="sm" onClick={() => { if (confirm("Remove this checklist?")) deleteMutation.mutate({ id: t.id }); }}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>
        )}
      </Tabs>

      {/* Create new checklist dialog */}
      <Dialog open={showManage} onOpenChange={setShowManage}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>New Checklist</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Checklist name" value={editName} onChange={(e) => setEditName(e.target.value)} />
            <Select value={editCategory} onValueChange={setEditCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="space-y-2">
              <label className="text-sm font-medium">Tasks</label>
              {editTasks.map((task, i) => (
                <div key={task.id} className="flex gap-2">
                  <Input
                    placeholder={`Task ${i + 1}`}
                    value={task.label}
                    onChange={(e) => setEditTasks(prev => prev.map(t => t.id === task.id ? { ...t, label: e.target.value } : t))}
                  />
                  <Button variant="ghost" size="sm" onClick={() => removeEditTask(task.id)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={addEditTask}><Plus className="w-4 h-4 mr-1" /> Add Task</Button>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => {
              createMutation.mutate({
                restaurantSlug: slug,
                name: editName,
                category: editCategory,
                tasks: editTasks.filter(t => t.label.trim()),
              });
            }} disabled={!editName.trim() || createMutation.isPending}>
              Create Checklist
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit checklist dialog */}
      <Dialog open={!!editTemplate} onOpenChange={(open) => { if (!open) setEditTemplate(null); }}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit Checklist</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Checklist name" value={editName} onChange={(e) => setEditName(e.target.value)} />
            <Select value={editCategory} onValueChange={setEditCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="space-y-2">
              <label className="text-sm font-medium">Tasks</label>
              {editTasks.map((task, i) => (
                <div key={task.id} className="flex gap-2">
                  <Input
                    placeholder={`Task ${i + 1}`}
                    value={task.label}
                    onChange={(e) => setEditTasks(prev => prev.map(t => t.id === task.id ? { ...t, label: e.target.value } : t))}
                  />
                  <Button variant="ghost" size="sm" onClick={() => removeEditTask(task.id)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={addEditTask}><Plus className="w-4 h-4 mr-1" /> Add Task</Button>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={saveEdit} disabled={!editName.trim() || updateMutation.isPending}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
