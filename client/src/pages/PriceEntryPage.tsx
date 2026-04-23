import { useParams } from "wouter";
import { useState, useMemo, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Save, Upload, FileText, ImageIcon, CheckCircle2, AlertCircle } from "lucide-react";
import { RESTAURANTS, getWeekStart, getWeekLabel } from "@/lib/constants";
import { toast } from "sonner";

export default function PriceEntryPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "sangrias";
  const restaurant = RESTAURANTS.find((r) => r.slug === slug) ?? RESTAURANTS[0]!;
  const [selectedVendorId, setSelectedVendorId] = useState<string>("");
  const [autoSelected, setAutoSelected] = useState(false);
  const [weekOf] = useState(() => getWeekStart().toISOString());
  const [search, setSearch] = useState("");
  const [manualPrices, setManualPrices] = useState<Record<number, string>>({});
  const [bulkText, setBulkText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractResult, setExtractResult] = useState<{ count: number; errors: string[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: vendors } = trpc.vendors.list.useQuery();
  const { data: items, isLoading } = trpc.items.listByRestaurant.useQuery({ restaurantSlug: slug });
  const { data: existingPrices } = trpc.prices.forWeek.useQuery({ restaurantSlug: slug, weekOf });
  const utils = trpc.useUtils();

  // Auto-select Sysco (code 'S') when vendors load
  useEffect(() => {
    if (vendors && vendors.length > 0 && !autoSelected) {
      const sysco = vendors.find((v) => v.code === 'S');
      if (sysco) {
        setSelectedVendorId(String(sysco.id));
        setAutoSelected(true);
      }
    }
  }, [vendors, autoSelected]);

  // When restaurant changes, reset auto-select so Sysco is re-selected
  useEffect(() => {
    setAutoSelected(false);
    setSelectedVendorId("");
    setManualPrices({});
  }, [slug]);
  const enterManual = trpc.prices.enterManual.useMutation({
    onSuccess: (data) => { toast.success(`Saved ${data.count} prices`); utils.prices.forWeek.invalidate(); utils.prices.latestAll.invalidate(); },
    onError: (e) => toast.error(e.message),
  });
  const enterBulk = trpc.prices.enterBulk.useMutation({
    onSuccess: (data) => { toast.success(`Saved ${data.count} prices`); if (data.errors.length) toast.warning(data.errors.slice(0,3).join("\n")); utils.prices.forWeek.invalidate(); setBulkText(""); },
    onError: (e) => toast.error(e.message),
  });
  const uploadImage = trpc.prices.uploadImage.useMutation();
  const extractFromImage = trpc.prices.extractFromImage.useMutation({
    onSuccess: (data) => { setExtractResult({ count: data.count, errors: data.errors }); toast.success(`Extracted ${data.count} prices`); utils.prices.forWeek.invalidate(); setExtracting(false); },
    onError: (e) => { toast.error(e.message); setExtracting(false); },
  });
  const existingPriceMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of (existingPrices ?? [])) {
      const price = parseFloat(String(p.price));
      if (price > 0) map[`${p.itemId}-${p.vendorId}`] = price;
    }
    return map;
  }, [existingPrices]);
  const filtered = useMemo(() => {
    if (!items) return [];
    const q = search.toLowerCase();
    return items.filter((i) => i.name.toLowerCase().includes(q));
  }, [items, search]);
  const handleManualSave = () => {
    if (!selectedVendorId) { toast.error("Select a vendor first"); return; }
    const prices = Object.entries(manualPrices).filter(([,p]) => p && parseFloat(p) > 0).map(([itemId, price]) => ({ itemId: parseInt(itemId), price }));
    if (!prices.length) { toast.error("Enter at least one price"); return; }
    enterManual.mutate({ restaurantSlug: slug, vendorId: parseInt(selectedVendorId), weekOf, prices });
  };
  const handleBulkSave = () => {
    if (!selectedVendorId) { toast.error("Select a vendor first"); return; }
    if (!bulkText.trim()) { toast.error("Paste price data first"); return; }
    enterBulk.mutate({ restaurantSlug: slug, vendorId: parseInt(selectedVendorId), weekOf, rawData: bulkText });
  };
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setImageFile(file); setExtractResult(null);
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };
  const handleExtract = async () => {
    if (!selectedVendorId) { toast.error("Select a vendor first"); return; }
    if (!imageFile) { toast.error("Upload an image first"); return; }
    setExtracting(true);
    try {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64 = (ev.target?.result as string).split(",")[1]!;
        const { url } = await uploadImage.mutateAsync({ filename: imageFile.name, contentType: imageFile.type, base64Data: base64 });
        await extractFromImage.mutateAsync({ restaurantSlug: slug, vendorId: parseInt(selectedVendorId), weekOf, imageUrl: url });
      };
      reader.readAsDataURL(imageFile);
    } catch (e: any) { toast.error(e.message); setExtracting(false); }
  };
  const selectedVendor = vendors?.find((v) => v.id === parseInt(selectedVendorId));
  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{restaurant.name} — Enter Prices</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{getWeekLabel(weekOf)}</p>
        </div>
      </div>
      <Card>
        <CardContent className="pt-4">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Vendor</label>
              <Select value={selectedVendorId} onValueChange={setSelectedVendorId}>
                <SelectTrigger><SelectValue placeholder="Select vendor..." /></SelectTrigger>
                <SelectContent>
                  {(vendors ?? []).map((v) => (
                    <SelectItem key={v.id} value={String(v.id)}>
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold vendor-badge-${v.code} mr-2`}>{v.code}</span>{v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Week</label>
              <div className="h-10 px-3 flex items-center text-sm border border-border rounded-md bg-muted/30">{getWeekLabel(weekOf)}</div>
            </div>
          </div>
        </CardContent>
      </Card>
      <Tabs defaultValue="manual">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="manual"><FileText className="w-3.5 h-3.5 mr-1.5" />Manual Entry</TabsTrigger>
          <TabsTrigger value="bulk"><Upload className="w-3.5 h-3.5 mr-1.5" />Bulk Paste</TabsTrigger>
          <TabsTrigger value="image"><ImageIcon className="w-3.5 h-3.5 mr-1.5" />Image Upload</TabsTrigger>
        </TabsList>
        <TabsContent value="manual" className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search items..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">{selectedVendor ? `Prices for ${selectedVendor.name}` : "Select a vendor to enter prices"}</CardTitle>
                <Button size="sm" onClick={handleManualSave} disabled={enterManual.isPending || !selectedVendorId}>
                  <Save className="w-3.5 h-3.5 mr-1.5" />{enterManual.isPending ? "Saving..." : "Save Prices"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-4 space-y-2">{Array.from({length:10}).map((_,i)=><Skeleton key={i} className="h-10 w-full"/>)}</div>
              ) : (
                <div className="divide-y divide-border">
                  {filtered.map((item, idx) => {
                    const existingKey = selectedVendorId ? `${item.id}-${selectedVendorId}` : null;
                    const existingPrice = existingKey ? existingPriceMap[existingKey] : null;
                    // Show existing price as the input value if user hasn't overridden it
                    const userEdited = manualPrices[item.id] !== undefined;
                    const displayValue = userEdited ? (manualPrices[item.id] ?? "") : (existingPrice ? existingPrice.toFixed(2) : "");
                    const hasPrice = existingPrice !== null && existingPrice !== undefined;
                    return (
                      <div key={item.id} className={`flex items-center gap-3 px-4 py-2 ${hasPrice ? "bg-primary/5" : "hover:bg-muted/20"}`}>
                        <span className="text-xs text-muted-foreground w-8 text-right flex-shrink-0">{item.sortOrder < 999 ? item.sortOrder + 1 : idx + 1}</span>
                        <span className="text-sm flex-1">{item.name}</span>
                        {hasPrice && !userEdited && <span className="text-xs text-green-600 font-medium">✓</span>}
                        <span className="text-sm text-muted-foreground">$</span>
                        <Input type="number" min="0" step="0.01" placeholder="0.00" value={displayValue}
                          onChange={(e) => setManualPrices((prev) => ({...prev, [item.id]: e.target.value}))}
                          className={`w-28 text-right h-8 text-sm ${hasPrice ? "border-green-400/60 bg-green-50/30" : ""}`} disabled={!selectedVendorId}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="bulk" className="space-y-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Paste Price Data</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">Paste tab-separated or comma-separated data: <code className="bg-muted px-1 rounded">Item Name[tab]Price</code></p>
              <Textarea placeholder={"Chicken Breast\t12.50\nGround Beef\t8.75\nTomatoes\t2.30"} value={bulkText} onChange={(e) => setBulkText(e.target.value)} className="font-mono text-xs min-h-48" />
              <div className="flex justify-end">
                <Button onClick={handleBulkSave} disabled={enterBulk.isPending || !selectedVendorId || !bulkText.trim()}>
                  <Upload className="w-3.5 h-3.5 mr-1.5" />{enterBulk.isPending ? "Processing..." : "Import Prices"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="image" className="space-y-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Upload Price List Image</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground">Upload a screenshot or photo of a vendor price list. AI will extract item names and prices automatically.</p>
              <div className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors" onClick={() => fileInputRef.current?.click()}>
                {imagePreview ? (
                  <img src={imagePreview} alt="Preview" className="max-h-64 mx-auto rounded object-contain" />
                ) : (
                  <div>
                    <ImageIcon className="w-10 h-10 mx-auto mb-2 text-muted-foreground/40" />
                    <p className="text-sm text-muted-foreground">Click to upload image</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">PNG, JPG, WEBP supported</p>
                  </div>
                )}
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              {imageFile && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{imageFile.name}</span>
                  <Button onClick={handleExtract} disabled={extracting || !selectedVendorId}>
                    {extracting ? "Extracting..." : <><ImageIcon className="w-3.5 h-3.5 mr-1.5" />Extract Prices with AI</>}
                  </Button>
                </div>
              )}
              {extractResult && (
                <div className={`flex items-start gap-2 p-3 rounded-lg text-sm ${extractResult.count > 0 ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
                  {extractResult.count > 0 ? <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
                  <div>
                    <p className="font-medium">Extracted {extractResult.count} prices</p>
                    {extractResult.errors.length > 0 && <p className="text-xs mt-1">{extractResult.errors.slice(0,3).join(", ")}{extractResult.errors.length > 3 ? ` +${extractResult.errors.length-3} more` : ""}</p>}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
