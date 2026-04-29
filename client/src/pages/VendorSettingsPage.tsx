import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Save } from "lucide-react";
import { toast } from "sonner";

export default function VendorSettingsPage() {
  const { data: vendors, refetch } = trpc.vendors.list.useQuery();
  const updateMin = trpc.vendors.updateMinimum.useMutation({
    onSuccess: () => { toast.success("Minimum updated"); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const [editing, setEditing] = useState<Record<number, string>>({});

  const handleSave = (vendorId: number) => {
    const val = editing[vendorId];
    if (!val) return;
    updateMin.mutate({ vendorId, minOrderAmount: val });
    setEditing((prev) => { const n = {...prev}; delete n[vendorId]; return n; });
  };

  return (
    <div className="p-3 md:p-6 max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold">Vendor Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Configure minimum order thresholds per vendor</p>
      </div>
      <div className="grid gap-4">
        {(vendors ?? []).map((vendor) => {
          const isEditing = vendor.id in editing;
          const currentVal = isEditing ? editing[vendor.id] : String(vendor.minOrderAmount);
          return (
            <Card key={vendor.id}>
              <CardContent className="pt-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded text-sm font-bold vendor-badge-${vendor.code}`}>{vendor.code}</span>
                    <div>
                      <p className="font-semibold text-sm">{vendor.name}</p>
                      <p className="text-xs text-muted-foreground">{vendor.shortName}</p>
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Min. Order Amount</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-sm text-muted-foreground">$</span>
                      <Input type="number" min="0" step="10" value={currentVal ?? ""}
                        onChange={(e) => setEditing((prev) => ({...prev, [vendor.id]: e.target.value}))}
                        className="w-32 h-8 text-sm"
                      />
                      {isEditing && (
                        <Button size="sm" className="h-8" onClick={() => handleSave(vendor.id)} disabled={updateMin.isPending}>
                          <Save className="w-3.5 h-3.5 mr-1" />Save
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <Card className="bg-muted/30 border-dashed">
        <CardContent className="pt-4">
          <p className="text-xs text-muted-foreground">
            <strong>Minimum order thresholds</strong> are enforced by the optimization engine. If a vendor order falls below the minimum, the engine will attempt to pull additional items from other vendors to meet the threshold.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
