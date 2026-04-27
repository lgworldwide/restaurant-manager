import { useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, Phone, Mail, Globe, Hash, Truck, Search, Building2 } from "lucide-react";

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function VendorContactsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "sangrias";
  const utils = trpc.useUtils();

  const { data: contacts = [], isLoading } = trpc.vendorContacts.list.useQuery({});
  const createMut = trpc.vendorContacts.create.useMutation({
    onSuccess: () => { utils.vendorContacts.list.invalidate(); toast.success("Vendor contact added"); setDialogOpen(false); resetForm(); },
    onError: (e) => toast.error(e.message),
  });
  const updateMut = trpc.vendorContacts.update.useMutation({
    onSuccess: () => { utils.vendorContacts.list.invalidate(); toast.success("Vendor contact updated"); setDialogOpen(false); resetForm(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteMut = trpc.vendorContacts.delete.useMutation({
    onSuccess: () => { utils.vendorContacts.list.invalidate(); toast.success("Vendor contact deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    vendorName: "", repName: "", repPhone: "", repEmail: "",
    companyWebsite: "", accountNumber: "", deliveryDays: [] as string[], notes: "",
  });

  const resetForm = () => {
    setForm({ vendorName: "", repName: "", repPhone: "", repEmail: "", companyWebsite: "", accountNumber: "", deliveryDays: [], notes: "" });
    setEditingId(null);
  };

  const openEdit = (c: any) => {
    setEditingId(c.id);
    setForm({
      vendorName: c.vendorName || "",
      repName: c.repName || "",
      repPhone: c.repPhone || "",
      repEmail: c.repEmail || "",
      companyWebsite: c.companyWebsite || "",
      accountNumber: c.accountNumber || "",
      deliveryDays: c.deliveryDays || [],
      notes: c.notes || "",
    });
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!form.vendorName.trim()) { toast.error("Vendor name is required"); return; }
    if (editingId) {
      updateMut.mutate({ id: editingId, ...form });
    } else {
      createMut.mutate(form);
    }
  };

  const toggleDay = (day: string) => {
    setForm(f => ({
      ...f,
      deliveryDays: f.deliveryDays.includes(day)
        ? f.deliveryDays.filter(d => d !== day)
        : [...f.deliveryDays, day],
    }));
  };

  const filtered = contacts.filter(c => {
    if (!search) return true;
    const s = search.toLowerCase();
    return c.vendorName.toLowerCase().includes(s) ||
      (c.repName && c.repName.toLowerCase().includes(s)) ||
      (c.notes && c.notes.toLowerCase().includes(s));
  });

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Building2 className="w-6 h-6 text-primary" /> Vendor Contacts
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage vendor rep info, account numbers, delivery days, and notes
          </p>
        </div>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-1" /> Add Vendor
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search vendors..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading vendor contacts...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          {search ? "No vendors match your search." : "No vendor contacts yet. Add one to get started."}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map(c => (
            <Card key={c.id} className="relative group">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-lg">{c.vendorName}</CardTitle>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(c)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => {
                      if (confirm(`Delete ${c.vendorName}?`)) deleteMut.mutate({ id: c.id });
                    }}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {c.repName && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <span className="font-medium text-foreground">{c.repName}</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {c.repPhone && (
                    <a href={`tel:${c.repPhone}`} className="flex items-center gap-1.5 text-blue-600 hover:underline">
                      <Phone className="w-3.5 h-3.5" /> {c.repPhone}
                    </a>
                  )}
                  {c.repEmail && (
                    <a href={`mailto:${c.repEmail}`} className="flex items-center gap-1.5 text-blue-600 hover:underline">
                      <Mail className="w-3.5 h-3.5" /> {c.repEmail}
                    </a>
                  )}
                </div>
                {c.companyWebsite && (
                  <a href={c.companyWebsite.startsWith("http") ? c.companyWebsite : `https://${c.companyWebsite}`}
                    target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-blue-600 hover:underline">
                    <Globe className="w-3.5 h-3.5" /> {c.companyWebsite}
                  </a>
                )}
                {c.accountNumber && (
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Hash className="w-3.5 h-3.5" /> Acct: <span className="font-mono text-foreground">{c.accountNumber}</span>
                  </div>
                )}
                {c.deliveryDays && (c.deliveryDays as string[]).length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Truck className="w-3.5 h-3.5 text-muted-foreground" />
                    {(c.deliveryDays as string[]).map(d => (
                      <Badge key={d} variant="secondary" className="text-xs">{d}</Badge>
                    ))}
                  </div>
                )}
                {c.notes && (
                  <p className="text-muted-foreground text-xs mt-1 italic">{c.notes}</p>
                )}
                {!c.repName && !c.repPhone && !c.repEmail && !c.accountNumber && (
                  <p className="text-muted-foreground italic">No contact details yet — click edit to add info</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Vendor Contact" : "Add Vendor Contact"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Vendor Name *</Label>
              <Input value={form.vendorName} onChange={e => setForm(f => ({ ...f, vendorName: e.target.value }))} placeholder="e.g. Sysco" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Rep Name</Label>
                <Input value={form.repName} onChange={e => setForm(f => ({ ...f, repName: e.target.value }))} placeholder="John Smith" />
              </div>
              <div>
                <Label>Rep Phone</Label>
                <Input value={form.repPhone} onChange={e => setForm(f => ({ ...f, repPhone: e.target.value }))} placeholder="(920) 555-1234" />
              </div>
            </div>
            <div>
              <Label>Rep Email</Label>
              <Input value={form.repEmail} onChange={e => setForm(f => ({ ...f, repEmail: e.target.value }))} placeholder="rep@vendor.com" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Company Website</Label>
                <Input value={form.companyWebsite} onChange={e => setForm(f => ({ ...f, companyWebsite: e.target.value }))} placeholder="www.vendor.com" />
              </div>
              <div>
                <Label>Account Number</Label>
                <Input value={form.accountNumber} onChange={e => setForm(f => ({ ...f, accountNumber: e.target.value }))} placeholder="ACC-12345" />
              </div>
            </div>
            <div>
              <Label>Delivery Days</Label>
              <div className="flex flex-wrap gap-2 mt-1">
                {DAYS_OF_WEEK.map(day => (
                  <Badge
                    key={day}
                    variant={form.deliveryDays.includes(day) ? "default" : "outline"}
                    className="cursor-pointer select-none"
                    onClick={() => toggleDay(day)}
                  >
                    {day.slice(0, 3)}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Special terms, delivery instructions, etc." rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDialogOpen(false); resetForm(); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={createMut.isPending || updateMut.isPending}>
              {createMut.isPending || updateMut.isPending ? "Saving..." : editingId ? "Update" : "Add Vendor"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
