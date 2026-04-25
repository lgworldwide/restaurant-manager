import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import {
  ClipboardCheck, ChevronDown, ChevronRight, CheckCircle2, XCircle,
  Plus, Pencil, Trash2, Save, RotateCcw
} from "lucide-react";
import { toast } from "sonner";

const CATEGORIES = [
  "Punctuality & Attendance",
  "Customer Service",
  "Cleanliness & Hygiene",
  "Sales Performance",
  "Product Knowledge",
  "Professionalism",
  "Teamwork & Communication",
];

export default function PerformanceChecklistPage() {
  const params = useParams<{ restaurant: string }>();
  const restaurantSlug = params.restaurant ?? "tipsy-taco";

  const { data: employees = [] } = trpc.employees.list.useQuery({ restaurantSlug });
  const { data: criteria = [], refetch: refetchCriteria } = trpc.employees.listCriteria.useQuery({ restaurantSlug });
  const createEvalMut = trpc.employees.createEvaluation.useMutation();
  const createCritMut = trpc.employees.createCriteria.useMutation({ onSuccess: () => refetchCriteria() });
  const updateCritMut = trpc.employees.updateCriteria.useMutation({ onSuccess: () => refetchCriteria() });

  const [tab, setTab] = useState<"evaluate" | "criteria" | "history">("evaluate");
  const [selectedEmpId, setSelectedEmpId] = useState<number | null>(null);
  const [evaluatorName, setEvaluatorName] = useState("");
  const [notes, setNotes] = useState("");
  const [scores, setScores] = useState<Record<number, boolean>>({});
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set(CATEGORIES));
  const [showResult, setShowResult] = useState(false);
  const [lastResult, setLastResult] = useState<{ total: number } | null>(null);

  // History
  const [historyEmpId, setHistoryEmpId] = useState<number | null>(null);
  const { data: evalHistory = [] } = trpc.employees.listEvaluations.useQuery(
    { employeeId: historyEmpId! },
    { enabled: !!historyEmpId }
  );
  const [expandedEvalId, setExpandedEvalId] = useState<number | null>(null);
  const { data: evalDetail } = trpc.employees.getEvaluation.useQuery(
    { id: expandedEvalId! },
    { enabled: !!expandedEvalId }
  );

  // Criteria editing
  const [editingCrit, setEditingCrit] = useState<{ id: number; name: string } | null>(null);
  const [newCritName, setNewCritName] = useState("");
  const [newCritCategory, setNewCritCategory] = useState(CATEGORIES[0]);

  const grouped = useMemo(() => {
    const map: Record<string, typeof criteria> = {};
    for (const c of criteria as any[]) {
      if (!map[c.category]) map[c.category] = [];
      map[c.category].push(c);
    }
    return map;
  }, [criteria]);

  const totalChecked = Object.values(scores).filter(Boolean).length;
  const totalCriteria = (criteria as any[]).length;

  const toggleCat = (cat: string) => {
    const next = new Set(expandedCats);
    next.has(cat) ? next.delete(cat) : next.add(cat);
    setExpandedCats(next);
  };

  const toggleAll = (val: boolean) => {
    const next: Record<number, boolean> = {};
    for (const c of criteria as any[]) next[c.id] = val;
    setScores(next);
  };

  const submitEvaluation = async () => {
    if (!selectedEmpId || !evaluatorName) {
      toast.error("Select an employee and enter evaluator name");
      return;
    }
    const scoreArr = (criteria as any[]).map((c: any) => ({ criteriaId: c.id, passed: !!scores[c.id] }));
    const result = await createEvalMut.mutateAsync({
      employeeId: selectedEmpId,
      evaluatorName,
      evaluationDate: new Date().toISOString(),
      notes: notes || undefined,
      scores: scoreArr,
    });
    setLastResult({ total: result.totalScore });
    setShowResult(true);
    toast.success(`Evaluation saved: ${result.totalScore}/${totalCriteria}`);
    setScores({});
    setNotes("");
  };

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardCheck className="h-6 w-6 text-amber-600" /> Performance Checklist
          </h1>
          <p className="text-muted-foreground text-sm mt-1">{totalCriteria}-point evaluation system</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-muted p-1 rounded-lg w-fit">
        {(["evaluate", "history", "criteria"] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              tab === t ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "evaluate" ? "New Evaluation" : t === "history" ? "History" : "Manage Criteria"}
          </button>
        ))}
      </div>

      {/* ─── Evaluate Tab ─── */}
      {tab === "evaluate" && (
        <div>
          {/* Employee & Evaluator Selection */}
          <div className="bg-card border rounded-lg p-4 mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Employee</label>
                <Select value={selectedEmpId ? String(selectedEmpId) : "none"} onValueChange={v => setSelectedEmpId(v === "none" ? null : Number(v))}>
                  <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select employee...</SelectItem>
                    {(employees as any[]).map((e: any) => (
                      <SelectItem key={e.id} value={String(e.id)}>{e.firstName} {e.lastName} — {e.role}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Evaluator Name</label>
                <Input placeholder="Your name" value={evaluatorName} onChange={e => setEvaluatorName(e.target.value)} />
              </div>
            </div>
          </div>

          {/* Score Summary Bar */}
          <div className="bg-card border rounded-lg p-4 mb-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`text-3xl font-bold ${totalChecked >= 80 ? "text-green-600" : totalChecked >= 60 ? "text-yellow-600" : "text-red-600"}`}>
                {totalChecked}
              </div>
              <div className="text-sm text-muted-foreground">
                out of {totalCriteria} points
              </div>
              <div className="w-48 h-3 bg-muted rounded-full overflow-hidden hidden sm:block">
                <div
                  className={`h-full rounded-full transition-all ${totalChecked >= 80 ? "bg-green-500" : totalChecked >= 60 ? "bg-yellow-500" : "bg-red-500"}`}
                  style={{ width: `${totalCriteria > 0 ? (totalChecked / totalCriteria) * 100 : 0}%` }}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => toggleAll(true)}>Check All</Button>
              <Button size="sm" variant="outline" onClick={() => toggleAll(false)}><RotateCcw className="h-3 w-3 mr-1" />Reset</Button>
            </div>
          </div>

          {/* Criteria by Category */}
          {totalCriteria === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ClipboardCheck className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-lg font-medium">No evaluation criteria yet</p>
              <p className="text-sm">Go to "Manage Criteria" tab to add criteria</p>
            </div>
          ) : (
            <div className="space-y-2">
              {CATEGORIES.filter(cat => grouped[cat]?.length).map(cat => {
                const items = grouped[cat] || [];
                const catChecked = items.filter((c: any) => scores[c.id]).length;
                const expanded = expandedCats.has(cat);
                return (
                  <div key={cat} className="bg-card border rounded-lg overflow-hidden">
                    <button
                      onClick={() => toggleCat(cat)}
                      className="w-full flex items-center justify-between p-4 hover:bg-accent/30 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        <span className="font-semibold">{cat}</span>
                        <Badge variant="outline" className="text-xs">{catChecked}/{items.length}</Badge>
                      </div>
                      <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${catChecked === items.length ? "bg-green-500" : catChecked > 0 ? "bg-amber-500" : "bg-muted"}`}
                          style={{ width: `${items.length > 0 ? (catChecked / items.length) * 100 : 0}%` }}
                        />
                      </div>
                    </button>
                    {expanded && (
                      <div className="border-t divide-y">
                        {items.map((c: any) => (
                          <button
                            key={c.id}
                            onClick={() => setScores(s => ({ ...s, [c.id]: !s[c.id] }))}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-accent/20 transition-colors text-left"
                          >
                            {scores[c.id] ? (
                              <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
                            ) : (
                              <div className="h-5 w-5 rounded-full border-2 border-muted-foreground/30 shrink-0" />
                            )}
                            <span className={`text-sm ${scores[c.id] ? "text-foreground" : "text-muted-foreground"}`}>
                              {c.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Notes & Submit */}
          <div className="mt-4 space-y-3">
            <Textarea placeholder="Additional notes (optional)..." value={notes} onChange={e => setNotes(e.target.value)} rows={3} />
            <Button
              className="w-full bg-amber-600 hover:bg-amber-700"
              disabled={!selectedEmpId || !evaluatorName || createEvalMut.isPending}
              onClick={submitEvaluation}
            >
              <Save className="h-4 w-4 mr-2" />
              {createEvalMut.isPending ? "Saving..." : `Submit Evaluation (${totalChecked}/${totalCriteria})`}
            </Button>
          </div>
        </div>
      )}

      {/* ─── History Tab ─── */}
      {tab === "history" && (
        <div>
          <div className="bg-card border rounded-lg p-4 mb-4">
            <label className="text-sm font-medium mb-1 block">Select Employee</label>
            <Select value={historyEmpId ? String(historyEmpId) : "none"} onValueChange={v => { setHistoryEmpId(v === "none" ? null : Number(v)); setExpandedEvalId(null); }}>
              <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select employee...</SelectItem>
                {(employees as any[]).map((e: any) => (
                  <SelectItem key={e.id} value={String(e.id)}>{e.firstName} {e.lastName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {historyEmpId && (evalHistory as any[]).length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <p>No evaluations yet for this employee</p>
            </div>
          )}

          <div className="space-y-2">
            {(evalHistory as any[]).map((ev: any) => (
              <div key={ev.id} className="bg-card border rounded-lg overflow-hidden">
                <button
                  onClick={() => setExpandedEvalId(expandedEvalId === ev.id ? null : ev.id)}
                  className="w-full flex items-center justify-between p-4 hover:bg-accent/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {expandedEvalId === ev.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <div className="text-left">
                      <p className="font-medium">{new Date(ev.evaluationDate).toLocaleDateString()}</p>
                      <p className="text-xs text-muted-foreground">by {ev.evaluatorName}</p>
                    </div>
                  </div>
                  <div className={`text-xl font-bold ${ev.totalScore >= 80 ? "text-green-600" : ev.totalScore >= 60 ? "text-yellow-600" : "text-red-600"}`}>
                    {ev.totalScore}/{totalCriteria || 100}
                  </div>
                </button>
                {expandedEvalId === ev.id && evalDetail && (
                  <div className="border-t p-4">
                    {ev.notes && <p className="text-sm text-muted-foreground mb-3 italic">"{ev.notes}"</p>}
                    <div className="space-y-1">
                      {(evalDetail.scores as any[]).map((s: any) => {
                        const crit = (criteria as any[]).find((c: any) => c.id === s.criteriaId);
                        return (
                          <div key={s.id} className="flex items-center gap-2 text-sm">
                            {s.passed ? (
                              <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                            ) : (
                              <XCircle className="h-4 w-4 text-red-400 shrink-0" />
                            )}
                            <span className={s.passed ? "text-foreground" : "text-muted-foreground"}>
                              {crit?.name || `Criteria #${s.criteriaId}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── Criteria Management Tab ─── */}
      {tab === "criteria" && (
        <div>
          <div className="bg-card border rounded-lg p-4 mb-4">
            <h3 className="font-semibold mb-3">Add New Criterion</h3>
            <div className="flex flex-col sm:flex-row gap-3">
              <Select value={newCritCategory} onValueChange={setNewCritCategory}>
                <SelectTrigger className="sm:w-64"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input
                placeholder="Criterion name..."
                value={newCritName}
                onChange={e => setNewCritName(e.target.value)}
                className="flex-1"
              />
              <Button
                className="bg-amber-600 hover:bg-amber-700"
                disabled={!newCritName.trim()}
                onClick={() => {
                  const maxSort = Math.max(0, ...(criteria as any[]).filter((c: any) => c.category === newCritCategory).map((c: any) => c.sortOrder));
                  createCritMut.mutate({ restaurantSlug, category: newCritCategory, name: newCritName.trim(), sortOrder: maxSort + 1 });
                  setNewCritName("");
                  toast.success("Criterion added");
                }}
              >
                <Plus className="h-4 w-4 mr-1" /> Add
              </Button>
            </div>
          </div>

          <p className="text-sm text-muted-foreground mb-3">{totalCriteria} criteria total across {Object.keys(grouped).length} categories</p>

          <div className="space-y-2">
            {CATEGORIES.filter(cat => grouped[cat]?.length).map(cat => (
              <div key={cat} className="bg-card border rounded-lg overflow-hidden">
                <div className="px-4 py-3 bg-muted/50 font-semibold text-sm flex items-center justify-between">
                  <span>{cat}</span>
                  <Badge variant="outline" className="text-xs">{grouped[cat]?.length || 0}</Badge>
                </div>
                <div className="divide-y">
                  {(grouped[cat] || []).map((c: any) => (
                    <div key={c.id} className="flex items-center justify-between px-4 py-2.5">
                      {editingCrit?.id === c.id ? (
                        <div className="flex items-center gap-2 flex-1">
                          <Input
                            value={editingCrit?.name ?? ""}
                            onChange={e => { if (editingCrit) setEditingCrit({ id: editingCrit.id, name: e.target.value }); }}
                            className="h-8 text-sm"
                          />
                          <Button size="sm" variant="ghost" className="h-8" onClick={() => {
                            if (editingCrit) updateCritMut.mutate({ id: c.id, name: editingCrit.name });
                            setEditingCrit(null);
                            toast.success("Updated");
                          }}>
                            <Save className="h-3 w-3" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-8" onClick={() => setEditingCrit(null)}>
                            <XCircle className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <>
                          <span className="text-sm">{c.name}</span>
                          <div className="flex gap-1">
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setEditingCrit({ id: c.id, name: c.name })}>
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-red-500" onClick={() => {
                              updateCritMut.mutate({ id: c.id, isActive: false });
                              toast.success("Criterion removed");
                            }}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Result Dialog */}
      <Dialog open={showResult} onOpenChange={setShowResult}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader><DialogTitle>Evaluation Complete</DialogTitle></DialogHeader>
          {lastResult && (
            <div className="py-6">
              <div className={`text-6xl font-bold ${lastResult.total >= 80 ? "text-green-600" : lastResult.total >= 60 ? "text-yellow-600" : "text-red-600"}`}>
                {lastResult.total}
              </div>
              <p className="text-muted-foreground mt-2">out of {totalCriteria} points</p>
              <div className="mt-4">
                {lastResult.total >= 90 && <Badge className="bg-green-100 text-green-700 text-lg px-4 py-1">Excellent</Badge>}
                {lastResult.total >= 80 && lastResult.total < 90 && <Badge className="bg-green-100 text-green-700 text-lg px-4 py-1">Great</Badge>}
                {lastResult.total >= 60 && lastResult.total < 80 && <Badge className="bg-yellow-100 text-yellow-700 text-lg px-4 py-1">Needs Improvement</Badge>}
                {lastResult.total < 60 && <Badge className="bg-red-100 text-red-700 text-lg px-4 py-1">Below Standard</Badge>}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button className="w-full" onClick={() => setShowResult(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
