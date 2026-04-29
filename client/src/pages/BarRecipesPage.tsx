import { useState, useMemo } from "react";
import { useRef } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  BookOpen,
  Plus,
  Trash2,
  Edit2,
  Search,
  Wine,
  GlassWater,
  ChevronDown,
  ChevronRight,
  Info,
  Upload,
  FileUp,
  Check,
  X,
  Loader2,
} from "lucide-react";

// ─── Types matching the actual API shape ──────────────────────────────────────
interface RecipeIngredient {
  id: number;
  recipeId: number;
  barItemId: number | null;
  ingredientName: string;
  quantityOz: string;
  unit: string;
  notes: string | null;
  sortOrder: number;
  barItemBrand: string | null;
  barItemCategory: string | null;
}

interface Recipe {
  id: number;
  restaurantId: number;
  name: string;
  category: string | null;
  description: string | null;
  glassType: string | null;
  toastMenuItemName: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  ingredients: RecipeIngredient[];
}

interface BarItem {
  id: number;
  brand: string;
  name: string;
  spiritType: string;
  category: string | null;
}

// ─── Form ingredient state ────────────────────────────────────────────────────
interface FormIngredient {
  tempId: string;
  barItemId: number | null;
  ingredientName: string;
  quantityOz: string;
  unit: string;
  notes: string;
  isSpirit: boolean;
}

const UNITS = ["oz", "ml", "dash", "splash", "tsp", "tbsp", "cup", "piece", "slice", "wedge", "pinch", "drop", "float", "rinse", "bar spoon"];
const DRINK_CATEGORIES = ["Margarita", "Cocktail", "Shot", "Mocktail", "Beer", "Wine", "Non-Alcoholic", "Other"];
const GLASS_TYPES = ["Rocks Glass", "Highball", "Martini", "Coupe", "Shot Glass", "Wine Glass", "Pint Glass", "Margarita Glass", "Collins Glass", "Mule Mug", "Other"];

// ─── Ingredient Row ───────────────────────────────────────────────────────────
function IngredientRow({
  ingredient,
  barItems,
  onChange,
  onRemove,
}: {
  ingredient: FormIngredient;
  barItems: BarItem[];
  onChange: (id: string, field: keyof FormIngredient, value: string | boolean | number | null) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-[1fr_80px_90px_auto_auto] gap-2 items-center">
      <div>
        {ingredient.isSpirit ? (
          <Select
            value={ingredient.barItemId ? String(ingredient.barItemId) : ""}
            onValueChange={(v) => onChange(ingredient.tempId, "barItemId", v ? parseInt(v) : null)}
          >
            <SelectTrigger className="text-sm h-8">
              <SelectValue placeholder="Select spirit..." />
            </SelectTrigger>
            <SelectContent>
              {barItems.map((b) => (
                <SelectItem key={b.id} value={String(b.id)}>
                  {b.brand} — {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input
            value={ingredient.ingredientName}
            onChange={(e) => onChange(ingredient.tempId, "ingredientName", e.target.value)}
            placeholder="Ingredient name..."
            className="h-8 text-sm"
          />
        )}
      </div>
      <Input
        type="number" min="0" step="0.25"
        value={ingredient.quantityOz}
        onChange={(e) => onChange(ingredient.tempId, "quantityOz", e.target.value)}
        placeholder="Qty" className="h-8 text-sm"
      />
      <Select value={ingredient.unit} onValueChange={(v) => onChange(ingredient.tempId, "unit", v)}>
        <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
        <SelectContent>
          {UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
        </SelectContent>
      </Select>
      <button
        type="button"
        onClick={() => onChange(ingredient.tempId, "isSpirit", !ingredient.isSpirit)}
        className={`p-1.5 rounded text-xs border transition-colors ${ingredient.isSpirit ? "bg-amber-100 text-amber-700 border-amber-300" : "bg-muted text-muted-foreground border-border"}`}
        title={ingredient.isSpirit ? "Linked to bar catalog" : "Free-text ingredient"}
      >
        <Wine className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onRemove(ingredient.tempId)}
        className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ─── Recipe Form Dialog ───────────────────────────────────────────────────────
function RecipeFormDialog({
  open, onClose, onSaved, restaurantSlug, editRecipe, barItems,
}: {
  open: boolean; onClose: () => void; onSaved: () => void;
  restaurantSlug: string; editRecipe: Recipe | null; barItems: BarItem[];
}) {
  const isEdit = !!editRecipe;
  const [name, setName] = useState(editRecipe?.name ?? "");
  const [category, setCategory] = useState(editRecipe?.category ?? "");
  const [description, setDescription] = useState(editRecipe?.description ?? "");
  const [glassType, setGlassType] = useState(editRecipe?.glassType ?? "");
  const [toastMenuItemName, setToastMenuItemName] = useState(editRecipe?.toastMenuItemName ?? "");
  const [ingredients, setIngredients] = useState<FormIngredient[]>(
    editRecipe?.ingredients.map((i) => ({
      tempId: String(i.id),
      barItemId: i.barItemId,
      ingredientName: i.ingredientName,
      quantityOz: i.quantityOz,
      unit: i.unit,
      notes: i.notes ?? "",
      isSpirit: i.barItemId !== null,
    })) ?? []
  );

  const createMutation = trpc.barRecipes.create.useMutation({
    onSuccess: () => { toast.success("Recipe created"); onSaved(); onClose(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });
  const updateMutation = trpc.barRecipes.update.useMutation({
    onSuccess: () => { toast.success("Recipe updated"); onSaved(); onClose(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const addIngredient = () => {
    setIngredients((prev) => [
      ...prev,
      { tempId: `new-${Date.now()}`, ingredientName: "", quantityOz: "1", unit: "oz", isSpirit: false, barItemId: null, notes: "" },
    ]);
  };

  const updateIngredient = (id: string, field: keyof FormIngredient, value: string | boolean | number | null) => {
    setIngredients((prev) => prev.map((i) => i.tempId === id ? { ...i, [field]: value } : i));
  };

  const removeIngredient = (id: string) => {
    setIngredients((prev) => prev.filter((i) => i.tempId !== id));
  };

  const handleSave = () => {
    if (!name.trim()) { toast.error("Recipe name is required"); return; }
    const ingredientData = ingredients
      .filter((i) => i.isSpirit ? i.barItemId !== null : i.ingredientName.trim())
      .map((i, idx) => ({
        barItemId: i.isSpirit ? i.barItemId : null,
        ingredientName: i.isSpirit
          ? ((barItems.find((b) => b.id === i.barItemId)?.brand ?? "") + " " + (barItems.find((b) => b.id === i.barItemId)?.name ?? "")).trim()
          : i.ingredientName,
        quantityOz: parseFloat(i.quantityOz) || 1,
        unit: i.unit,
        notes: i.notes || undefined,
        sortOrder: idx,
      }));

    if (isEdit && editRecipe) {
      updateMutation.mutate({
        recipeId: editRecipe.id,
        name, category: category || undefined, description: description || undefined,
        glassType: glassType || undefined, toastMenuItemName: toastMenuItemName || undefined,
        ingredients: ingredientData,
      });
    } else {
      createMutation.mutate({
        restaurantSlug, name, category: category || undefined, description: description || undefined,
        glassType: glassType || undefined, toastMenuItemName: toastMenuItemName || undefined,
        ingredients: ingredientData,
      });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-600" />
            {isEdit ? "Edit Recipe" : "New Recipe"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-sm font-medium">Recipe Name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Classic Margarita" className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Category</label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select category..." /></SelectTrigger>
                <SelectContent>
                  {DRINK_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Glass Type</label>
              <Select value={glassType} onValueChange={setGlassType}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select glass..." /></SelectTrigger>
                <SelectContent>
                  {GLASS_TYPES.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium">Description</label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description..." className="mt-1" />
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium flex items-center gap-1.5">
                Toast Menu Item Name
                <span className="text-xs font-normal text-muted-foreground">(for future POS matching)</span>
              </label>
              <Input value={toastMenuItemName} onChange={(e) => setToastMenuItemName(e.target.value)}
                placeholder="Exact name as it appears in Toast POS..." className="mt-1" />
            </div>
          </div>

          {/* Ingredients */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium">Ingredients</label>
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Wine className="w-3 h-3 text-amber-600" /> = linked to bar catalog
              </span>
            </div>
            {ingredients.length > 0 && (
              <div className="space-y-2 mb-2">
                <div className="grid grid-cols-[1fr_80px_90px_auto_auto] gap-2 text-xs text-muted-foreground px-0.5 mb-1">
                  <span>Ingredient</span><span>Qty</span><span>Unit</span>
                  <span title="Spirit?"><Wine className="w-3 h-3" /></span><span></span>
                </div>
                {ingredients.map((ing) => (
                  <IngredientRow key={ing.tempId} ingredient={ing} barItems={barItems}
                    onChange={updateIngredient} onRemove={removeIngredient} />
                ))}
              </div>
            )}
            <Button type="button" variant="outline" size="sm" onClick={addIngredient} className="w-full">
              <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Ingredient
            </Button>
          </div>

          {/* Toast notice */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2">
            <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
            <p className="text-xs text-blue-800">
              <strong>Toast Integration Ready:</strong> Ingredients linked to the bar catalog (
              <Wine className="w-3 h-3 inline text-amber-600" />) will calculate expected spirit usage when Toast POS sales data is uploaded — enabling variance analysis to identify overpouring or theft.
            </p>
          </div>

          <div className="flex gap-2 pt-1">
            <Button onClick={handleSave} disabled={isPending} className="flex-1">
              {isPending ? "Saving..." : isEdit ? "Update Recipe" : "Create Recipe"}
            </Button>
            <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Recipe Card ──────────────────────────────────────────────────────────────
function RecipeCard({ recipe, onEdit, onDelete }: {
  recipe: Recipe; onEdit: (r: Recipe) => void; onDelete: (id: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const spiritIngredients = recipe.ingredients.filter((i) => i.barItemId !== null);
  const otherIngredients = recipe.ingredients.filter((i) => i.barItemId === null);

  return (
    <Card className="border-border">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <button onClick={() => setExpanded(!expanded)}
              className="mt-0.5 text-muted-foreground hover:text-foreground transition-colors shrink-0">
              {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold text-foreground">{recipe.name}</h3>
                {recipe.category && (
                  <span className="text-xs bg-muted text-muted-foreground border border-border rounded-full px-2 py-0.5">
                    {recipe.category}
                  </span>
                )}
                {recipe.glassType && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <GlassWater className="w-3 h-3" /> {recipe.glassType}
                  </span>
                )}
                {recipe.toastMenuItemName && (
                  <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded-full px-2 py-0.5">
                    Toast: {recipe.toastMenuItemName}
                  </span>
                )}
              </div>
              {recipe.description && (
                <p className="text-sm text-muted-foreground mt-0.5">{recipe.description}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button onClick={() => onEdit(recipe)}
              className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => onDelete(recipe.id)}
              className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </CardHeader>

      {/* Ingredient chips (always visible) */}
      {recipe.ingredients.length > 0 && (
        <CardContent className="px-4 pb-3 pt-0">
          <div className="flex flex-wrap gap-1.5 ml-6">
            {recipe.ingredients.map((ing) => (
              <span key={ing.id}
                className={`inline-flex items-center gap-1 text-xs rounded-full px-2 py-0.5 border ${
                  ing.barItemId !== null
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-muted text-muted-foreground border-border"
                }`}>
                {ing.barItemId !== null && <Wine className="w-2.5 h-2.5 shrink-0" />}
                {ing.quantityOz} {ing.unit} {ing.ingredientName}
              </span>
            ))}
          </div>
        </CardContent>
      )}

      {/* Expanded details */}
      {expanded && (
        <CardContent className="px-4 pb-4 pt-0 border-t border-border mt-2">
          <div className="ml-6 space-y-3 pt-3">
            {spiritIngredients.length > 0 && (
              <div>
                <p className="text-xs font-medium text-amber-700 flex items-center gap-1 mb-1.5">
                  <Wine className="w-3 h-3" /> Spirits (linked to catalog)
                </p>
                <div className="space-y-1">
                  {spiritIngredients.map((ing) => (
                    <div key={ing.id} className="flex items-center gap-2 text-sm">
                      <span className="text-amber-700 font-medium w-16 text-right shrink-0">{ing.quantityOz} {ing.unit}</span>
                      <span className="text-foreground">{ing.ingredientName}</span>
                      {ing.notes && <span className="text-muted-foreground italic text-xs">({ing.notes})</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {otherIngredients.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Other Ingredients</p>
                <div className="space-y-1">
                  {otherIngredients.map((ing) => (
                    <div key={ing.id} className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground font-medium w-16 text-right shrink-0">{ing.quantityOz} {ing.unit}</span>
                      <span className="text-foreground">{ing.ingredientName}</span>
                      {ing.notes && <span className="text-muted-foreground italic text-xs">({ing.notes})</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function BarRecipesPage() {
  const params = useParams<{ restaurant: string }>();
  const restaurantSlug = params.restaurant || "sangrias";

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editRecipe, setEditRecipe] = useState<Recipe | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [extractedRecipes, setExtractedRecipes] = useState<any[] | null>(null);
  const [selectedRecipes, setSelectedRecipes] = useState<Set<number>>(new Set());
  const [importing, setImporting] = useState(false);
  const [extractionNotes, setExtractionNotes] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setExtractedRecipes(null);
    setExtractionNotes(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("restaurantSlug", restaurantSlug);
      const resp = await fetch("/api/recipes/extract", { method: "POST", body: formData });
      const data = await resp.json();
      if (data.success && data.recipes) {
        setExtractedRecipes(data.recipes);
        setSelectedRecipes(new Set(data.recipes.map((_: any, i: number) => i)));
        setExtractionNotes(data.notes);
        toast.success(`Found ${data.recipes.length} recipes (${data.confidence} confidence)`);
      } else {
        toast.error(data.error || "Failed to extract recipes");
      }
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleImportSelected = async () => {
    if (!extractedRecipes) return;
    const toImport = extractedRecipes.filter((_, i) => selectedRecipes.has(i));
    if (toImport.length === 0) { toast.error("Select at least one recipe"); return; }
    setImporting(true);
    try {
      const resp = await fetch("/api/recipes/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantSlug, recipes: toImport }),
      });
      const data = await resp.json();
      if (data.success) {
        toast.success(`Imported ${data.imported} recipes${data.skipped > 0 ? ` (${data.skipped} duplicates skipped)` : ""}`);
        setExtractedRecipes(null);
        setShowUpload(false);
        refetch();
      } else {
        toast.error(data.error || "Import failed");
      }
    } catch (err: any) {
      toast.error(err.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const toggleRecipe = (idx: number) => {
    setSelectedRecipes((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx); else next.add(idx);
      return next;
    });
  };

  const { data: rawRecipes = [], refetch } = trpc.barRecipes.list.useQuery(
    { restaurantSlug }, { enabled: !!restaurantSlug }
  );
  const recipes = rawRecipes as unknown as Recipe[];

  const { data: rawBarItems = [] } = trpc.bar.list.useQuery(
    { restaurantSlug }, { enabled: !!restaurantSlug }
  );
  const barItems = rawBarItems as unknown as BarItem[];

  const deleteMutation = trpc.barRecipes.delete.useMutation({
    onSuccess: () => { toast.success("Recipe deleted"); refetch(); },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    let result = recipes;
    if (filterCategory !== "all") result = result.filter((r) => r.category === filterCategory);
    if (search.trim()) {
      const s = search.toLowerCase();
      result = result.filter((r) => r.name.toLowerCase().includes(s));
    }
    return result;
  }, [recipes, filterCategory, search]);

  const categories = useMemo(
    () => Array.from(new Set(recipes.map((r) => r.category).filter(Boolean) as string[])).sort(),
    [recipes]
  );



  return (
    <div className="p-3 md:p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <BookOpen className="w-7 h-7 text-amber-600 shrink-0" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">Bar Recipes</h1>
            <p className="text-muted-foreground text-sm">
              {restaurantSlug === "sangrias" ? "Sangrias" : "Tipsy Taco"} — {recipes.length} recipe{recipes.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowUpload(!showUpload)}>
            <Upload className="w-4 h-4 mr-1.5" /> Import from Document
          </Button>
          <Button onClick={() => { setEditRecipe(null); setShowForm(true); }}>
            <Plus className="w-4 h-4 mr-1.5" /> New Recipe
          </Button>
        </div>
      </div>

      {/* Recipe Document Upload Panel */}
      {showUpload && (
        <Card className="mb-5 border-amber-200 bg-amber-50/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FileUp className="w-5 h-5 text-amber-600" />
                <h3 className="font-semibold text-foreground">Import Recipes from Document</h3>
              </div>
              <button onClick={() => { setShowUpload(false); setExtractedRecipes(null); }}
                className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground mb-3">
              Upload a recipe document (PDF, image, or text file) and AI will extract the recipes automatically.
              You can then review and select which ones to import.
            </p>
            {!extractedRecipes && (
              <div className="flex items-center gap-3">
                <input ref={fileInputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.gif,.txt,.csv"
                  onChange={handleFileUpload} className="hidden" />
                <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                  {uploading ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Extracting recipes...</>
                    : <><FileUp className="w-4 h-4 mr-1.5" /> Choose File</>}
                </Button>
                <span className="text-xs text-muted-foreground">PDF, images, or text files up to 16MB</span>
              </div>
            )}
            {extractedRecipes && (
              <div className="space-y-3">
                {extractionNotes && (
                  <div className="p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-800">
                    <strong>AI Notes:</strong> {extractionNotes}
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{extractedRecipes.length} recipes found — select which to import:</span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setSelectedRecipes(new Set(extractedRecipes.map((_, i) => i)))}>
                      Select All
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setSelectedRecipes(new Set())}>
                      Deselect All
                    </Button>
                  </div>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1.5 border border-border rounded-lg p-2 bg-background">
                  {extractedRecipes.map((recipe, idx) => (
                    <div key={idx}
                      className={`flex items-start gap-2 p-2 rounded cursor-pointer transition-colors ${
                        selectedRecipes.has(idx) ? "bg-amber-50 border border-amber-200" : "hover:bg-muted border border-transparent"
                      }`}
                      onClick={() => toggleRecipe(idx)}>
                      <div className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        selectedRecipes.has(idx) ? "bg-amber-600 border-amber-600 text-white" : "border-border"
                      }`}>
                        {selectedRecipes.has(idx) && <Check className="w-3 h-3" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{recipe.name}</span>
                          {recipe.category && (
                            <span className="text-xs bg-muted text-muted-foreground rounded-full px-2 py-0.5">{recipe.category}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {recipe.ingredients?.map((ing: any, i: number) => (
                            <span key={i} className={`text-xs rounded-full px-1.5 py-0.5 ${
                              ing.isSpirit ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-600"
                            }`}>
                              {ing.quantity} {ing.unit} {ing.ingredientName}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleImportSelected} disabled={importing || selectedRecipes.size === 0}>
                    {importing ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Importing...</>
                      : <><Check className="w-4 h-4 mr-1.5" /> Import {selectedRecipes.size} Recipe{selectedRecipes.size !== 1 ? "s" : ""}</>}
                  </Button>
                  <Button variant="outline" onClick={() => { setExtractedRecipes(null); }}>
                    Upload Different File
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Toast integration notice */}
      <div className="mb-5 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2">
        <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
        <div className="text-sm text-blue-800">
          <strong>Toast POS Ready:</strong> Recipes with ingredients linked to the bar catalog (
          <Wine className="w-3 h-3 inline text-amber-600" /> icon) will power future variance analysis — comparing what Toast says was sold vs. expected spirit usage vs. actual inventory counts to identify overpouring or theft.
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search recipes..." value={search}
            onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Recipe list */}
      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <BookOpen className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
          <p className="text-muted-foreground font-medium">No recipes yet</p>
          <p className="text-sm text-muted-foreground mt-1">Add your first recipe to start tracking spirit usage</p>
          <Button onClick={() => { setEditRecipe(null); setShowForm(true); }} className="mt-4">
            <Plus className="w-4 h-4 mr-1.5" /> Add First Recipe
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              onEdit={(r) => { setEditRecipe(r); setShowForm(true); }}
              onDelete={(id) => {
                if (confirm("Delete this recipe?")) deleteMutation.mutate({ recipeId: id });
              }}
            />
          ))}
        </div>
      )}

      {showForm && (
        <RecipeFormDialog
          open={showForm}
          onClose={() => { setShowForm(false); setEditRecipe(null); }}
          onSaved={() => refetch()}
          restaurantSlug={restaurantSlug}
          editRecipe={editRecipe}
          barItems={barItems}
        />
      )}
    </div>
  );
}
