/**
 * AlcoholSafetyPage.tsx
 * Alcohol Safety & Compliance section — WI-specific training, quiz, certifications, incidents, guidelines
 */
import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Shield, BookOpen, Award, AlertTriangle, CreditCard, Wine,
  CheckCircle2, XCircle, Clock, ChevronRight, FileText, Users,
  Plus, Trash2
} from "lucide-react";

// ─── Training Content ────────────────────────────────────────────────────────
function TrainingTab({ slug }: { slug: string }) {
  const [showQuiz, setShowQuiz] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{
    score: number; totalQuestions: number; passed: boolean;
    passingScore: number; correctAnswers: number[];
  } | null>(null);

  const { data: questions } = trpc.alcoholSafety.getQuizQuestions.useQuery();
  const { data: myCert } = trpc.alcoholSafety.getMyCertification.useQuery({ restaurantSlug: slug });
  const submitQuiz = trpc.alcoholSafety.submitQuiz.useMutation({
    onSuccess: (data) => {
      setResult(data);
      setSubmitted(true);
      if (data.passed) toast.success("Congratulations! You passed the certification quiz!");
      else toast.error(`You scored ${data.score}/${data.totalQuestions}. You need ${data.passingScore} to pass.`);
    },
  });

  const handleSubmit = () => {
    if (!questions || answers.length < questions.length) {
      toast.error("Please answer all questions before submitting.");
      return;
    }
    submitQuiz.mutate({ restaurantSlug: slug, answers });
  };

  const certStatusBadge = myCert ? (
    <Badge variant={myCert.status === "current" ? "default" : myCert.status === "expiring_soon" ? "secondary" : "destructive"}
      className={myCert.status === "current" ? "bg-green-600" : myCert.status === "expiring_soon" ? "bg-amber-500" : ""}>
      {myCert.status === "current" ? "Certified" : myCert.status === "expiring_soon" ? "Expiring Soon" : "Expired"}
    </Badge>
  ) : <Badge variant="outline">Not Certified</Badge>;

  if (showQuiz && questions) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Responsible Beverage Service Quiz</h2>
          <Button variant="outline" size="sm" onClick={() => { setShowQuiz(false); setSubmitted(false); setResult(null); setAnswers([]); }}>
            Back to Training
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Answer at least 16 out of 20 questions correctly (80%) to earn your certification. Certification is valid for 1 year.
        </p>

        <div className="space-y-6">
          {questions.map((q, qi) => (
            <Card key={q.id} className={submitted ? (result?.correctAnswers[qi] === answers[qi] ? "border-green-500/50" : "border-red-500/50") : ""}>
              <CardContent className="pt-4">
                <p className="font-medium mb-1 text-sm text-muted-foreground">{q.category}</p>
                <p className="font-medium mb-3">{qi + 1}. {q.question}</p>
                <div className="space-y-2">
                  {q.options.map((opt, oi) => {
                    const isSelected = answers[qi] === oi;
                    const isCorrect = submitted && result?.correctAnswers[qi] === oi;
                    const isWrong = submitted && isSelected && !isCorrect;
                    return (
                      <button
                        key={oi}
                        disabled={submitted}
                        onClick={() => {
                          const newAnswers = [...answers];
                          newAnswers[qi] = oi;
                          setAnswers(newAnswers);
                        }}
                        className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors ${
                          isCorrect ? "bg-green-100 dark:bg-green-900/30 border-green-500 text-green-800 dark:text-green-200" :
                          isWrong ? "bg-red-100 dark:bg-red-900/30 border-red-500 text-red-800 dark:text-red-200" :
                          isSelected ? "bg-primary/10 border-primary" :
                          "hover:bg-muted/50 border-border"
                        }`}
                      >
                        <span className="font-medium mr-2">{String.fromCharCode(65 + oi)}.</span>
                        {opt}
                        {isCorrect && <CheckCircle2 className="w-4 h-4 inline ml-2 text-green-600" />}
                        {isWrong && <XCircle className="w-4 h-4 inline ml-2 text-red-600" />}
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {!submitted && (
          <div className="sticky bottom-4 bg-background/95 backdrop-blur p-4 rounded-lg border shadow-lg">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{answers.filter(a => a !== undefined).length}/{questions.length} answered</p>
              <Button onClick={handleSubmit} disabled={submitQuiz.isPending}>
                {submitQuiz.isPending ? "Submitting..." : "Submit Quiz"}
              </Button>
            </div>
          </div>
        )}

        {submitted && result && (
          <Card className={result.passed ? "border-green-500 bg-green-50 dark:bg-green-900/10" : "border-red-500 bg-red-50 dark:bg-red-900/10"}>
            <CardContent className="pt-6 text-center">
              {result.passed ? <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto mb-3" /> : <XCircle className="w-12 h-12 text-red-600 mx-auto mb-3" />}
              <h3 className="text-xl font-bold">{result.passed ? "Certification Earned!" : "Not Passed"}</h3>
              <p className="text-lg mt-1">Score: {result.score}/{result.totalQuestions} ({Math.round(result.score / result.totalQuestions * 100)}%)</p>
              <p className="text-sm text-muted-foreground mt-1">Passing score: {result.passingScore}/{result.totalQuestions} (80%)</p>
              {result.passed && <p className="text-sm text-green-700 dark:text-green-300 mt-2">Your certification is valid for 1 year.</p>}
              {!result.passed && <Button className="mt-4" onClick={() => { setSubmitted(false); setResult(null); setAnswers([]); }}>Retake Quiz</Button>}
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Certification Status */}
      <Card>
        <CardContent className="pt-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Award className="w-5 h-5 text-primary" />
            <div>
              <p className="font-medium">Your Certification Status</p>
              {myCert ? (
                <p className="text-sm text-muted-foreground">
                  Score: {myCert.quizScore}/20 · Expires: {new Date(myCert.expiresAt).toLocaleDateString()}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">Complete the quiz below to get certified</p>
              )}
            </div>
          </div>
          {certStatusBadge}
        </CardContent>
      </Card>

      {/* Training Content */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2"><BookOpen className="w-5 h-5" />Wisconsin Responsible Beverage Service Training</h2>
        <p className="text-sm text-muted-foreground">
          This training covers Wisconsin liquor laws specific to the City of Appleton. All employees who serve or sell alcohol must complete this training and pass the quiz.
        </p>

        {/* Module 1 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Module 1: Legal Serving Age & ID Requirements</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-2">
            <p><strong>Legal drinking age in Wisconsin is 21.</strong> There are no exceptions for employees — you must be 18 to serve alcohol.</p>
            <p><strong>Wisconsin Exception:</strong> A person under 21 may be served alcohol if accompanied by their parent, legal guardian, or spouse who is of legal drinking age. The parent/guardian must be present and give consent. You must verify the relationship.</p>
            <p><strong>Acceptable forms of ID:</strong></p>
            <ul className="list-disc ml-5 space-y-1">
              <li>Wisconsin driver's license or state ID</li>
              <li>Valid driver's license from any US state</li>
              <li>US passport or passport card</li>
              <li>US military ID</li>
              <li>Tribal ID with photo</li>
            </ul>
            <p><strong>NOT acceptable:</strong> Student IDs, employee badges, foreign IDs without photo, expired IDs (note: Wisconsin law does allow expired IDs for age verification, but use caution).</p>
            <p><strong>City of Appleton hours:</strong> Alcohol may be sold from 6:00 AM to 2:00 AM.</p>
          </CardContent>
        </Card>

        {/* Module 2 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Module 2: Checking IDs & Detecting Fakes</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-2">
            <p><strong>Always check IDs</strong> for anyone who appears under 30. When in doubt, check.</p>
            <p><strong>Steps to verify an ID:</strong></p>
            <ol className="list-decimal ml-5 space-y-1">
              <li>Feel the card — real IDs have consistent thickness and texture</li>
              <li>Check the photo — does it match the person in front of you?</li>
              <li>Verify the birth date — calculate the age (born on or before today's date minus 21 years)</li>
              <li>Look for security features — holograms, UV markings, microprinting</li>
              <li>Check for tampering — raised edges, peeling laminate, altered text</li>
            </ol>
            <p><strong>Red flags for fake IDs:</strong></p>
            <ul className="list-disc ml-5 space-y-1">
              <li>Card feels too thin, too thick, or has rough edges</li>
              <li>Photo appears glued on or doesn't match the person</li>
              <li>Person cannot verify info on the ID (address, zip code, middle name)</li>
              <li>Hologram is missing, doesn't shift, or is in the wrong position</li>
              <li>Font inconsistencies or spelling errors</li>
              <li>Person is nervous, avoids eye contact, or has a rehearsed answer</li>
            </ul>
          </CardContent>
        </Card>

        {/* Module 3 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Module 3: Signs of Intoxication & Over-Service</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-2">
            <p><strong>You are legally responsible</strong> for not serving visibly intoxicated persons. Wisconsin Statute 125.07(2)(a).</p>
            <p><strong>Physical signs:</strong></p>
            <ul className="list-disc ml-5 space-y-1">
              <li>Slurred or loud speech</li>
              <li>Bloodshot or glassy eyes</li>
              <li>Loss of coordination, stumbling, swaying</li>
              <li>Spilling drinks repeatedly</li>
              <li>Falling asleep at the bar</li>
            </ul>
            <p><strong>Behavioral signs:</strong></p>
            <ul className="list-disc ml-5 space-y-1">
              <li>Becoming overly friendly or aggressive</li>
              <li>Making inappropriate comments</li>
              <li>Ordering doubles or shots rapidly</li>
              <li>Difficulty counting money or signing a tab</li>
              <li>Mood swings or emotional outbursts</li>
            </ul>
            <p><strong>Factors that increase intoxication rate:</strong> empty stomach, medications, fatigue, small body weight, carbonated mixers, drinking speed.</p>
          </CardContent>
        </Card>

        {/* Module 4 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Module 4: Cut-Off Procedures</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-2">
            <p><strong>When to cut off:</strong> As soon as you observe signs of intoxication. Do not wait for a scene.</p>
            <p><strong>How to cut off safely:</strong></p>
            <ol className="list-decimal ml-5 space-y-1">
              <li>Be discreet — speak privately, not in front of their group</li>
              <li>Be firm but respectful — "I'm not able to serve you any more alcohol tonight"</li>
              <li>Offer alternatives — water, coffee, food, non-alcoholic drinks</li>
              <li>Offer transportation — call a cab, Uber, or ask if someone can drive them</li>
              <li>Get a manager if the person becomes confrontational</li>
              <li>Never let a visibly intoxicated person drive — call law enforcement if necessary</li>
            </ol>
            <p><strong>Document the incident</strong> using the Incident Log in this app.</p>
          </CardContent>
        </Card>

        {/* Module 5 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Module 5: Penalties & Wisconsin Dram Shop Liability</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-2">
            <p><strong>Personal penalties for serving a minor (first offense):</strong></p>
            <ul className="list-disc ml-5 space-y-1">
              <li>Fine up to $500</li>
              <li>Possible criminal charges (Class A misdemeanor)</li>
              <li>Termination of employment</li>
            </ul>
            <p><strong>Establishment penalties:</strong></p>
            <ul className="list-disc ml-5 space-y-1">
              <li>Fine up to $10,000</li>
              <li>Liquor license suspension (30-90 days)</li>
              <li>Liquor license revocation on repeat offenses</li>
              <li>Civil liability for damages</li>
            </ul>
            <p><strong>Wisconsin Dram Shop Law (Wis. Stat. § 125.035):</strong></p>
            <p>An establishment that serves alcohol to a minor or a visibly intoxicated person can be held <strong>civilly liable</strong> for any injury, death, or property damage caused by that person. This means the business (and potentially the individual server) can be sued for damages.</p>
            <p><strong>Key point:</strong> Liability attaches when you serve someone you know (or should know) is underage or intoxicated. "I didn't notice" is not a defense.</p>
          </CardContent>
        </Card>
      </div>

      {/* Take Quiz Button */}
      <div className="sticky bottom-4 bg-background/95 backdrop-blur p-4 rounded-lg border shadow-lg text-center">
        <Button size="lg" onClick={() => setShowQuiz(true)} className="w-full sm:w-auto">
          <FileText className="w-4 h-4 mr-2" />
          {myCert ? "Retake Certification Quiz" : "Take Certification Quiz"}
        </Button>
        <p className="text-xs text-muted-foreground mt-2">20 questions · 80% to pass · Certification valid 1 year</p>
      </div>
    </div>
  );
}

// ─── Certifications Tab ──────────────────────────────────────────────────────
function CertificationsTab({ slug }: { slug: string }) {
  const { data: certs, isLoading } = trpc.alcoholSafety.getCertifications.useQuery({ restaurantSlug: slug });

  // Group by employee (latest cert per employee)
  const employeeCerts = useMemo(() => {
    if (!certs) return [];
    const map = new Map<number, typeof certs[0]>();
    for (const cert of certs) {
      if (!map.has(cert.employeeId)) map.set(cert.employeeId, cert);
    }
    return Array.from(map.values());
  }, [certs]);

  const statusColor = (status: string) => {
    if (status === "current") return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200";
    if (status === "expiring_soon") return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200";
    return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200";
  };

  const statusIcon = (status: string) => {
    if (status === "current") return <CheckCircle2 className="w-4 h-4 text-green-600" />;
    if (status === "expiring_soon") return <Clock className="w-4 h-4 text-amber-600" />;
    return <XCircle className="w-4 h-4 text-red-600" />;
  };

  if (isLoading) return <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />)}</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Users className="w-5 h-5" />Employee Certifications</h2>
        <div className="flex gap-2 text-xs">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" />Current</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" />Expiring</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" />Expired</span>
        </div>
      </div>

      {employeeCerts.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground">
          <Award className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p>No certifications yet. Employees need to complete the training quiz.</p>
        </CardContent></Card>
      ) : (
        <div className="space-y-2">
          {employeeCerts.map(cert => (
            <Card key={cert.id}>
              <CardContent className="py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {statusIcon(cert.status)}
                  <div>
                    <p className="font-medium text-sm">Employee #{cert.employeeId}</p>
                    <p className="text-xs text-muted-foreground">
                      Score: {cert.quizScore}/20 · Completed: {new Date(cert.completedAt).toLocaleDateString()} · Expires: {new Date(cert.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <Badge className={statusColor(cert.status)}>
                  {cert.status === "current" ? "Current" : cert.status === "expiring_soon" ? "Expiring Soon" : "Expired"}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Incidents Tab ───────────────────────────────────────────────────────────
function IncidentsTab({ slug }: { slug: string }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    time: "",
    employeeName: "",
    incidentType: "underage_attempt" as const,
    description: "",
    outcome: "",
    idConfiscated: false,
    notes: "",
  });

  const utils = trpc.useUtils();
  const { data: incidents, isLoading } = trpc.alcoholSafety.getIncidents.useQuery({ restaurantSlug: slug });
  const createIncident = trpc.alcoholSafety.createIncident.useMutation({
    onSuccess: () => {
      utils.alcoholSafety.getIncidents.invalidate();
      toast.success("Incident logged successfully");
      setShowForm(false);
      setForm({ date: new Date().toISOString().split("T")[0], time: "", employeeName: "", incidentType: "underage_attempt", description: "", outcome: "", idConfiscated: false, notes: "" });
    },
  });
  const deleteIncident = trpc.alcoholSafety.deleteIncident.useMutation({
    onSuccess: () => { utils.alcoholSafety.getIncidents.invalidate(); toast.success("Incident deleted"); },
  });

  const typeLabels: Record<string, string> = {
    underage_attempt: "Underage Attempt",
    fake_id: "Fake ID",
    over_service: "Over-Service",
    refusal: "Refusal of Service",
    other: "Other",
  };
  const typeColors: Record<string, string> = {
    underage_attempt: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200",
    fake_id: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-200",
    over_service: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200",
    refusal: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200",
    other: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-200",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2"><AlertTriangle className="w-5 h-5" />Incident Log</h2>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          <Plus className="w-4 h-4 mr-1" />{showForm ? "Cancel" : "Log Incident"}
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Date</label>
                <Input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Time</label>
                <Input type="time" value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Employee Who Handled</label>
                <Input placeholder="Name" value={form.employeeName} onChange={e => setForm({ ...form, employeeName: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Incident Type</label>
              <Select value={form.incidentType} onValueChange={v => setForm({ ...form, incidentType: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="underage_attempt">Underage Attempt</SelectItem>
                  <SelectItem value="fake_id">Fake ID Detected</SelectItem>
                  <SelectItem value="over_service">Over-Service Intervention</SelectItem>
                  <SelectItem value="refusal">Refusal of Service</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Description *</label>
              <Textarea placeholder="What happened? Be specific." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Outcome</label>
              <Textarea placeholder="How was it resolved?" value={form.outcome} onChange={e => setForm({ ...form, outcome: e.target.value })} />
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.idConfiscated} onChange={e => setForm({ ...form, idConfiscated: e.target.checked })} className="rounded" />
                ID was confiscated
              </label>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Additional Notes</label>
              <Input placeholder="Any other details" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            </div>
            <Button onClick={() => createIncident.mutate({ ...form, restaurantSlug: slug })} disabled={!form.description || createIncident.isPending}>
              {createIncident.isPending ? "Saving..." : "Save Incident"}
            </Button>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />)}</div>
      ) : incidents && incidents.length > 0 ? (
        <div className="space-y-2">
          {incidents.map(inc => (
            <Card key={inc.id}>
              <CardContent className="py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={typeColors[inc.incidentType]}>{typeLabels[inc.incidentType]}</Badge>
                      <span className="text-xs text-muted-foreground">{inc.date} {inc.time && `at ${inc.time}`}</span>
                      {inc.idConfiscated && <Badge variant="outline" className="text-xs">ID Confiscated</Badge>}
                    </div>
                    <p className="text-sm mt-1">{inc.description}</p>
                    {inc.outcome && <p className="text-xs text-muted-foreground mt-1"><strong>Outcome:</strong> {inc.outcome}</p>}
                    {inc.employeeName && <p className="text-xs text-muted-foreground">Handled by: {inc.employeeName}</p>}
                  </div>
                  <Button variant="ghost" size="icon" className="shrink-0" onClick={() => { if (confirm("Delete this incident?")) deleteIncident.mutate({ id: inc.id }); }}>
                    <Trash2 className="w-4 h-4 text-muted-foreground" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card><CardContent className="py-8 text-center text-muted-foreground">
          <Shield className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p>No incidents logged yet. Use the button above to log an incident.</p>
        </CardContent></Card>
      )}
    </div>
  );
}

// ─── ID Checking Guidelines Tab ──────────────────────────────────────────────
function IDGuidelinesTab() {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold flex items-center gap-2"><CreditCard className="w-5 h-5" />ID Checking Guidelines</h2>
      <p className="text-sm text-muted-foreground">Quick reference for checking IDs at Sangrias and Tipsy Taco. Print this page and keep it near the bar/host stand.</p>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base text-green-700 dark:text-green-400">Acceptable IDs in Wisconsin</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { name: "Wisconsin Driver's License", desc: "Current or expired — check birth date" },
              { name: "Out-of-State Driver's License", desc: "Any valid US state license with photo" },
              { name: "US Passport / Passport Card", desc: "Federal ID — always valid" },
              { name: "US Military ID (CAC)", desc: "Active duty, reserve, or retired" },
              { name: "Wisconsin State ID", desc: "Non-driver identification card" },
              { name: "Tribal ID with Photo", desc: "Federally recognized tribe" },
            ].map(id => (
              <div key={id.name} className="flex items-start gap-2 p-2 rounded-lg bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800">
                <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 shrink-0" />
                <div><p className="font-medium text-sm">{id.name}</p><p className="text-xs text-muted-foreground">{id.desc}</p></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base text-red-700 dark:text-red-400">NOT Acceptable</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              "Student ID cards",
              "Employee badges",
              "Foreign IDs without English text",
              "Photocopies or photos of IDs",
              "Consular ID cards",
              "Birth certificates (no photo)",
            ].map(id => (
              <div key={id} className="flex items-center gap-2 p-2 rounded-lg bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800">
                <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                <p className="text-sm">{id}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">5-Step ID Check Process</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <div className="space-y-3">
            {[
              { step: "1", title: "FEEL", desc: "Run your thumb across the card. Real IDs have consistent thickness, smooth edges, and raised lettering on some features." },
              { step: "2", title: "LOOK", desc: "Compare the photo to the person. Check hair color, eye color, facial structure. People change — but bone structure doesn't." },
              { step: "3", title: "CALCULATE", desc: "Math the birth date. They must be born on or before today's date in 2005 (for 2026). Use a calculator if needed — it's better to be sure." },
              { step: "4", title: "TILT", desc: "Tilt the card under light. Holograms should shift and change color. Wisconsin IDs have specific holographic features that are hard to replicate." },
              { step: "5", title: "ASK", desc: "If suspicious, ask them to verify info: zip code, middle name, address. Nervous hesitation or wrong answers = refuse service." },
            ].map(s => (
              <div key={s.step} className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 font-bold text-primary">{s.step}</div>
                <div><p className="font-medium">{s.title}</p><p className="text-muted-foreground text-xs">{s.desc}</p></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-amber-300 dark:border-amber-700">
        <CardHeader className="pb-2"><CardTitle className="text-base text-amber-700 dark:text-amber-400">🚨 Fake ID Red Flags</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              "Card feels too thin or flexible",
              "Edges are rough or uneven",
              "Photo looks glued on or has a different background",
              "Hologram doesn't shift when tilted",
              "Font size or style inconsistencies",
              "Spelling errors on the card",
              "Person can't verify their own info",
              "Person is visibly nervous or rehearsed",
              "ID from a distant state (common for fakes)",
              "Multiple people with IDs from the same unusual state",
            ].map((flag, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                <span>{flag}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800">
        <CardContent className="pt-4 text-sm">
          <p className="font-medium text-blue-800 dark:text-blue-200">If you suspect a fake ID:</p>
          <ol className="list-decimal ml-5 mt-2 space-y-1 text-blue-700 dark:text-blue-300">
            <li>Politely decline service: "I'm sorry, I can't accept this ID"</li>
            <li>Do NOT accuse them of having a fake — just say you can't verify it</li>
            <li>If they leave the ID, keep it and give it to a manager</li>
            <li>Log the incident in this app immediately</li>
            <li>If they become aggressive, get a manager and call police if needed</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Intoxication Guidelines Tab ─────────────────────────────────────────────
function IntoxicationTab() {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold flex items-center gap-2"><Wine className="w-5 h-5" />Intoxication Assessment & Cut-Off Guidelines</h2>
      <p className="text-sm text-muted-foreground">Use this reference to identify intoxicated patrons and handle cut-off situations safely.</p>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Intoxication Assessment Scale</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800">
              <p className="font-medium text-green-800 dark:text-green-200">Level 1: Sober / Mildly Relaxed</p>
              <p className="text-xs text-green-700 dark:text-green-300 mt-1">Normal behavior, clear speech, good coordination. Continue normal service.</p>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800">
              <p className="font-medium text-amber-800 dark:text-amber-200">Level 2: Buzzed / Approaching Limit</p>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">Louder than normal, slightly slower reactions, more talkative. Slow service, offer food/water.</p>
            </div>
            <div className="p-3 rounded-lg bg-orange-50 dark:bg-orange-900/10 border border-orange-200 dark:border-orange-800">
              <p className="font-medium text-orange-800 dark:text-orange-200">Level 3: Intoxicated — CUT OFF</p>
              <p className="text-xs text-orange-700 dark:text-orange-300 mt-1">Slurred speech, loss of coordination, mood swings, difficulty with motor tasks. STOP SERVICE IMMEDIATELY.</p>
            </div>
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800">
              <p className="font-medium text-red-800 dark:text-red-200">Level 4: Severely Intoxicated — EMERGENCY</p>
              <p className="text-xs text-red-700 dark:text-red-300 mt-1">Unconscious, vomiting, incoherent. Call 911 if needed. Do NOT let them leave alone or drive.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Cut-Off Conversation Scripts</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-3">
          <div className="p-3 rounded-lg bg-muted">
            <p className="font-medium text-xs text-muted-foreground mb-1">STANDARD CUT-OFF</p>
            <p className="italic">"Hey [name], I appreciate you coming in tonight. I'm going to switch you over to water or a soft drink for now. Can I get you some food or call you a ride?"</p>
          </div>
          <div className="p-3 rounded-lg bg-muted">
            <p className="font-medium text-xs text-muted-foreground mb-1">FIRM CUT-OFF (if they push back)</p>
            <p className="italic">"I understand you'd like another drink, but I'm not able to serve you any more alcohol tonight. It's my responsibility and I take it seriously. I'm happy to get you water, food, or help arrange a ride home."</p>
          </div>
          <div className="p-3 rounded-lg bg-muted">
            <p className="font-medium text-xs text-muted-foreground mb-1">MANAGER ESCALATION</p>
            <p className="italic">"Let me get my manager — they can help sort this out." (Then brief the manager privately before they approach.)</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Handling Difficult Situations</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-2">
          <div className="space-y-3">
            {[
              { situation: "Patron says 'I'm fine, I can handle it'", response: "Acknowledge their feelings but stay firm. 'I hear you, but it's my job to make sure everyone's safe. Let me get you some water.'" },
              { situation: "Patron becomes angry or threatening", response: "Do not engage. Step back, get a manager. If they threaten violence, call 911. Your safety comes first." },
              { situation: "Patron's friends say they'll drive them home", response: "Verify the driver is sober. If you're not confident, offer to call a cab/Uber. Never assume someone else will handle it." },
              { situation: "Patron wants to close their tab and leave (appears too intoxicated to drive)", response: "Process the tab but ask how they're getting home. Offer to call a ride. If they insist on driving, note their vehicle and call police non-emergency line." },
              { situation: "Regular customer / VIP asks for 'one more'", response: "Treat everyone equally. 'I value you as a customer, which is exactly why I want to make sure you get home safe tonight.'" },
            ].map((item, i) => (
              <div key={i} className="border rounded-lg p-3">
                <p className="font-medium text-xs flex items-center gap-1"><ChevronRight className="w-3 h-3" />{item.situation}</p>
                <p className="text-xs text-muted-foreground mt-1">{item.response}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-primary/30">
        <CardContent className="pt-4 text-sm">
          <p className="font-medium">Remember:</p>
          <ul className="list-disc ml-5 mt-2 space-y-1 text-muted-foreground">
            <li>You are NEVER wrong to refuse service — it's your legal right and obligation</li>
            <li>Document every cut-off and refusal in the Incident Log</li>
            <li>A patron's anger lasts minutes; a DUI death lasts forever</li>
            <li>Wisconsin law protects servers who refuse service in good faith</li>
            <li>When in doubt, get a manager involved — that's what they're there for</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function AlcoholSafetyPage() {
  const params = useParams<{ restaurant?: string; slug?: string }>();
  const slug = params.restaurant ?? params.slug ?? "sangrias";
  const [activeTab, setActiveTab] = useState("training");

  return (
    <div className="p-3 md:p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Shield className="w-6 h-6 text-primary" />Alcohol Safety & Compliance</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Wisconsin responsible beverage service — City of Appleton</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="training"><BookOpen className="w-4 h-4 mr-1.5" />Training & Quiz</TabsTrigger>
          <TabsTrigger value="certs"><Award className="w-4 h-4 mr-1.5" />Certifications</TabsTrigger>
          <TabsTrigger value="incidents"><AlertTriangle className="w-4 h-4 mr-1.5" />Incidents</TabsTrigger>
          <TabsTrigger value="id-guide"><CreditCard className="w-4 h-4 mr-1.5" />ID Guide</TabsTrigger>
          <TabsTrigger value="intox"><Wine className="w-4 h-4 mr-1.5" />Intoxication</TabsTrigger>
        </TabsList>

        <TabsContent value="training" className="mt-4"><TrainingTab slug={slug} /></TabsContent>
        <TabsContent value="certs" className="mt-4"><CertificationsTab slug={slug} /></TabsContent>
        <TabsContent value="incidents" className="mt-4"><IncidentsTab slug={slug} /></TabsContent>
        <TabsContent value="id-guide" className="mt-4"><IDGuidelinesTab /></TabsContent>
        <TabsContent value="intox" className="mt-4"><IntoxicationTab /></TabsContent>
      </Tabs>
    </div>
  );
}
