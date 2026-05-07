import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Search, Plus, Pencil, Trash2, Package, Link2 } from "lucide-react";
import { VENDOR_LABELS } from "@/lib/constants";

export default function MasterItemListPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "sangrias";

  const [search, setSearch] = useState("");
  const [filterVendor, setFilterVendor] = useState<string>("all");
  const [editingAlias, setEditingAlias] = useState<any>(null);
  const [addingAlias, setAddingAlias] = useState<{ itemId: number; itemName: string } | null>(null);

  const { data: aliases, refetch: refetchAliases } = trpc.aliases.list.useQuery({ restaurantSlug: slug });
  const { data: vendors } = trpc.vendors.list.useQuery();
  const { data: allItems } = trpc.aliases.allItems.useQuery({ restaurantSlug: slug });

  const upsertAlias = trpc.aliases.upsert.useMutation({
    onSuccess: () => { refetchAliases(); toast.success("Alias saved"); },
    onError: (e) => toast.error(e.message),
  });
  const deleteAlias = trpc.aliases.delete.useMutation({
    onSuccess: () => { refetchAliases(); toast.success("Alias removed"); },
    onError: (e) => toast.error(e.message),
  });

  // Group aliases by item
  const itemGroups = useMemo(() => {
    if (!aliases || !allItems) return [];

    const aliasMap = new Map<number, typeof aliases>();
    for (const a of aliases) {
      if (!aliasMap.has(a.itemId)) aliasMap.set(a.itemId, []);
      aliasMap.get(a.itemId)!.push(a);
    }

    // Include all items, even those without aliases
    const groups = allItems.map((item: any) => ({
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      aliases: aliasMap.get(item.id) ?? [],
    }));

    return groups;
  }, [aliases, allItems]);

  // Filter
  const filtered = useMemo(() => {
    let result = itemGroups;
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(g =>
        g.itemName.toLowerCase().includes(s) ||
        g.aliases.some((a: any) => a.vendorItemName?.toLowerCase().includes(s) || a.vendorItemCode?.toLowerCase().includes(s))
      );
    }
    if (filterVendor !== "all") {
      result = result.filter(g =>
        g.aliases.some((a: any) => a.vendorCode === filterVendor)
      );
    }
    return result;
  }, [itemGroups, search, filterVendor]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6" /> Master Item List
          </h1>
          <p className="text-muted-foreground">Manage items and their vendor aliases across all suppliers</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 items-center flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search items or vendor names..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterVendor} onValueChange={setFilterVendor}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All Vendors" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Vendors</SelectItem>
            {vendors?.map((v: any) => (
              <SelectItem key={v.id} value={v.code}>{v.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Badge variant="secondary">{filtered.length} items</Badge>
      </div>

      {/* Items Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3 font-medium min-w-[200px]">Item Name</th>
                  <th className="text-left p-3 font-medium">Category</th>
                  {vendors?.map((v: any) => (
                    <th key={v.id} className="text-left p-3 font-medium min-w-[180px]">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold vendor-badge-${v.code}`}>
                        {v.code}
                      </span>
                      {" "}{v.shortName ?? v.name}
                    </th>
                  ))}
                  <th className="text-left p-3 font-medium w-[80px]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((group) => {
                  const aliasesByVendor = new Map<string, any>();
                  for (const a of group.aliases) {
                    aliasesByVendor.set(a.vendorCode, a);
                  }

                  return (
                    <tr key={group.itemId} className="border-b hover:bg-muted/30 transition-colors">
                      <td className="p-3 font-medium">{group.itemName}</td>
                      <td className="p-3 text-muted-foreground">{group.category ?? "—"}</td>
                      {vendors?.map((v: any) => {
                        const alias = aliasesByVendor.get(v.code);
                        return (
                          <td key={v.id} className="p-3">
                            {alias ? (
                              <div className="space-y-0.5">
                                <div className="text-xs font-medium truncate max-w-[180px]" title={alias.vendorItemName}>
                                  {alias.vendorItemName || "—"}
                                </div>
                                <div className="flex items-center gap-1">
                                  {alias.vendorItemCode && (
                                    <Badge variant="outline" className="text-[10px] px-1 py-0">
                                      #{alias.vendorItemCode}
                                    </Badge>
                                  )}
                                  {alias.isPricedByWeight && (
                                    <Badge variant="secondary" className="text-[10px] px-1 py-0">
                                      /lb
                                    </Badge>
                                  )}
                                </div>
                                <div className="flex gap-1 mt-0.5">
                                  <button
                                    className="text-muted-foreground hover:text-foreground"
                                    onClick={() => setEditingAlias(alias)}
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                  <button
                                    className="text-muted-foreground hover:text-destructive"
                                    onClick={() => {
                                      if (confirm("Remove this alias?")) {
                                        deleteAlias.mutate({ aliasId: alias.aliasId });
                                      }
                                    }}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1"
                                onClick={() => setAddingAlias({ itemId: group.itemId, itemName: group.itemName })}
                              >
                                <Link2 className="h-3 w-3" /> Add alias
                              </button>
                            )}
                          </td>
                        );
                      })}
                      <td className="p-3">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setAddingAlias({ itemId: group.itemId, itemName: group.itemName })}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="p-8 text-center text-muted-foreground">
              No items found matching your search.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Alias Dialog */}
      {editingAlias && (
        <AliasEditDialog
          alias={editingAlias}
          vendors={vendors ?? []}
          onClose={() => setEditingAlias(null)}
          onSave={(data) => {
            upsertAlias.mutate(data);
            setEditingAlias(null);
          }}
        />
      )}

      {/* Add Alias Dialog */}
      {addingAlias && (
        <AliasAddDialog
          itemId={addingAlias.itemId}
          itemName={addingAlias.itemName}
          vendors={vendors ?? []}
          existingAliases={aliases?.filter((a: any) => a.itemId === addingAlias.itemId) ?? []}
          onClose={() => setAddingAlias(null)}
          onSave={(data) => {
            upsertAlias.mutate(data);
            setAddingAlias(null);
          }}
        />
      )}
    </div>
  );
}

function AliasEditDialog({ alias, vendors, onClose, onSave }: {
  alias: any;
  vendors: any[];
  onClose: () => void;
  onSave: (data: any) => void;
}) {
  const [vendorItemName, setVendorItemName] = useState(alias.vendorItemName ?? "");
  const [vendorItemCode, setVendorItemCode] = useState(alias.vendorItemCode ?? "");
  const [isPricedByWeight, setIsPricedByWeight] = useState(alias.isPricedByWeight ?? false);
  const [packSize, setPackSize] = useState(alias.packSize ?? "");
  const [vendorCategory, setVendorCategory] = useState(alias.vendorCategory ?? "");

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Alias — {alias.itemName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Vendor</Label>
            <div className="text-sm font-medium mt-1">
              {vendors.find((v: any) => v.id === alias.vendorId)?.name ?? alias.vendorCode}
            </div>
          </div>
          <div>
            <Label>Vendor Item Name</Label>
            <Input value={vendorItemName} onChange={(e) => setVendorItemName(e.target.value)} placeholder="What the vendor calls this item" />
          </div>
          <div>
            <Label>Vendor Item Code</Label>
            <Input value={vendorItemCode} onChange={(e) => setVendorItemCode(e.target.value)} placeholder="SUPC, Product #, Item #" />
          </div>
          <div>
            <Label>Pack Size</Label>
            <Input value={packSize} onChange={(e) => setPackSize(e.target.value)} placeholder="e.g. 6/12 Cnt, 1 GAL" />
          </div>
          <div>
            <Label>Vendor Category</Label>
            <Input value={vendorCategory} onChange={(e) => setVendorCategory(e.target.value)} placeholder="Category from vendor file" />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox checked={isPricedByWeight} onCheckedChange={(c) => setIsPricedByWeight(!!c)} id="edit-weight" />
            <Label htmlFor="edit-weight">Priced by weight (/lb)</Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave({
            itemId: alias.itemId,
            vendorId: alias.vendorId,
            vendorItemName: vendorItemName || null,
            vendorItemCode: vendorItemCode || null,
            isPricedByWeight,
            packSize: packSize || null,
            vendorCategory: vendorCategory || null,
          })}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AliasAddDialog({ itemId, itemName, vendors, existingAliases, onClose, onSave }: {
  itemId: number;
  itemName: string;
  vendors: any[];
  existingAliases: any[];
  onClose: () => void;
  onSave: (data: any) => void;
}) {
  const existingVendorIds = new Set(existingAliases.map((a: any) => a.vendorId));
  const availableVendors = vendors.filter((v: any) => !existingVendorIds.has(v.id));

  const [vendorId, setVendorId] = useState<number | null>(availableVendors[0]?.id ?? null);
  const [vendorItemName, setVendorItemName] = useState("");
  const [vendorItemCode, setVendorItemCode] = useState("");
  const [isPricedByWeight, setIsPricedByWeight] = useState(false);
  const [packSize, setPackSize] = useState("");
  const [vendorCategory, setVendorCategory] = useState("");

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Alias — {itemName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Vendor</Label>
            <Select value={vendorId?.toString() ?? ""} onValueChange={(v) => setVendorId(parseInt(v))}>
              <SelectTrigger>
                <SelectValue placeholder="Select vendor" />
              </SelectTrigger>
              <SelectContent>
                {availableVendors.map((v: any) => (
                  <SelectItem key={v.id} value={v.id.toString()}>{v.name}</SelectItem>
                ))}
                {availableVendors.length === 0 && (
                  <SelectItem value="none" disabled>All vendors already have aliases</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Vendor Item Name</Label>
            <Input value={vendorItemName} onChange={(e) => setVendorItemName(e.target.value)} placeholder="What the vendor calls this item" />
          </div>
          <div>
            <Label>Vendor Item Code</Label>
            <Input value={vendorItemCode} onChange={(e) => setVendorItemCode(e.target.value)} placeholder="SUPC, Product #, Item #" />
          </div>
          <div>
            <Label>Pack Size</Label>
            <Input value={packSize} onChange={(e) => setPackSize(e.target.value)} placeholder="e.g. 6/12 Cnt, 1 GAL" />
          </div>
          <div>
            <Label>Vendor Category</Label>
            <Input value={vendorCategory} onChange={(e) => setVendorCategory(e.target.value)} placeholder="Category from vendor file" />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox checked={isPricedByWeight} onCheckedChange={(c) => setIsPricedByWeight(!!c)} id="add-weight" />
            <Label htmlFor="add-weight">Priced by weight (/lb)</Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!vendorId}
            onClick={() => {
              if (!vendorId) return;
              onSave({
                itemId,
                vendorId,
                vendorItemName: vendorItemName || null,
                vendorItemCode: vendorItemCode || null,
                isPricedByWeight,
                packSize: packSize || null,
                vendorCategory: vendorCategory || null,
              });
            }}
          >Add Alias</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
