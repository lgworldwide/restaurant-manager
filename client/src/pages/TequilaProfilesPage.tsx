import { useState, useMemo, useEffect } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Search, X, ChevronDown, ChevronUp, Star, MapPin, FlaskConical,
  Droplets, Award, GraduationCap, Sparkles, Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Profile = {
  id: number;
  brand: string;
  variant: string;
  spiritType: string | null;
  distilleryName: string | null;
  nomNumber: string | null;
  region: string | null;
  agaveType: string | null;
  productionMethod: string | null;
  abv: string | null;
  ageStatement: string | null;
  nose: string | null;
  palate: string | null;
  finish: string | null;
  flavorTags: string | null;
  ratingScore: number | null;
  ratingSource: string | null;
  awards: string | null;
  priceRange: string | null;
  funFact: string | null;
};

function RatingBadge({ score }: { score: number | null }) {
  if (!score) return <span className="text-xs text-muted-foreground">NR</span>;
  const color =
    score >= 92 ? "bg-amber-500 text-white" :
    score >= 88 ? "bg-emerald-600 text-white" :
    score >= 84 ? "bg-blue-600 text-white" :
    score >= 80 ? "bg-slate-500 text-white" :
    "bg-slate-300 text-slate-700";
  return (
    <div className={cn("w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0", color)}>
      {score}
    </div>
  );
}

function FlavorTag({ tag }: { tag: string }) {
  const colorMap: Record<string, string> = {
    vanilla: "bg-yellow-100 text-yellow-800 border-yellow-200",
    citrus: "bg-orange-100 text-orange-800 border-orange-200",
    agave: "bg-green-100 text-green-800 border-green-200",
    smoky: "bg-gray-100 text-gray-700 border-gray-200",
    floral: "bg-pink-100 text-pink-800 border-pink-200",
    caramel: "bg-amber-100 text-amber-800 border-amber-200",
    spice: "bg-red-100 text-red-800 border-red-200",
    pepper: "bg-red-100 text-red-800 border-red-200",
    oak: "bg-stone-100 text-stone-700 border-stone-200",
    chocolate: "bg-amber-100 text-amber-900 border-amber-200",
    mineral: "bg-slate-100 text-slate-700 border-slate-200",
    herbal: "bg-lime-100 text-lime-800 border-lime-200",
    fruit: "bg-purple-100 text-purple-800 border-purple-200",
    complex: "bg-indigo-100 text-indigo-800 border-indigo-200",
    smooth: "bg-sky-100 text-sky-800 border-sky-200",
    clean: "bg-teal-100 text-teal-800 border-teal-200",
    sweet: "bg-rose-100 text-rose-800 border-rose-200",
    wine: "bg-purple-100 text-purple-800 border-purple-200",
    chile: "bg-red-100 text-red-800 border-red-200",
  };
  const normalized = Object.keys(colorMap).find(k => tag.toLowerCase().includes(k));
  const cls = normalized ? colorMap[normalized] : "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span className={cn("text-xs px-2 py-0.5 rounded-full border font-medium capitalize", cls)}>
      {tag.trim()}
    </span>
  );
}

function ProfileCard({ profile, isExpanded, onToggle }: {
  profile: Profile;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const tags = profile.flavorTags ? profile.flavorTags.split(",").filter(Boolean) : [];
  const regionShort = profile.region
    ? profile.region.replace("Jalisco ", "").replace(" (", " — ").replace(")", "")
    : null;

  return (
    <div className={cn(
      "bg-card border rounded-xl overflow-hidden transition-all duration-200",
      isExpanded ? "border-amber-300 shadow-md" : "border-border hover:border-amber-200 hover:shadow-sm"
    )}>
      <button
        className="w-full text-left p-4 flex items-start gap-3"
        onClick={onToggle}
        aria-expanded={isExpanded}
      >
        <RatingBadge score={profile.ratingScore} />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-600 truncate">{profile.brand}</div>
              <div className="font-semibold text-foreground leading-tight mt-0.5">{profile.variant}</div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-muted-foreground">
                {profile.spiritType && <span className="font-medium text-foreground/70">{profile.spiritType}</span>}
                {profile.abv && <span>{profile.abv}% ABV</span>}
                {regionShort && (
                  <span className="flex items-center gap-0.5">
                    <MapPin className="w-3 h-3" />{regionShort}
                  </span>
                )}
              </div>
            </div>
            <div className="flex-shrink-0 mt-0.5">
              {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
            </div>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {tags.slice(0, 4).map(t => <FlavorTag key={t} tag={t} />)}
              {tags.length > 4 && <span className="text-xs text-muted-foreground self-center">+{tags.length - 4}</span>}
            </div>
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="border-t border-border bg-muted/30 px-4 pb-4 pt-3 space-y-4">
          {(profile.nose || profile.palate || profile.finish) && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700 mb-2">
                <Droplets className="w-3.5 h-3.5" />Tasting Notes
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {profile.nose && (
                  <div className="bg-card rounded-lg p-3 border border-border">
                    <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Nose</div>
                    <div className="text-sm text-foreground leading-relaxed">{profile.nose}</div>
                  </div>
                )}
                {profile.palate && (
                  <div className="bg-card rounded-lg p-3 border border-border">
                    <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Palate</div>
                    <div className="text-sm text-foreground leading-relaxed">{profile.palate}</div>
                  </div>
                )}
                {profile.finish && (
                  <div className="bg-card rounded-lg p-3 border border-border">
                    <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Finish</div>
                    <div className="text-sm text-foreground leading-relaxed">{profile.finish}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {tags.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700 mb-2">
                <Sparkles className="w-3.5 h-3.5" />Flavor Profile
              </div>
              <div className="flex flex-wrap gap-1.5">{tags.map(t => <FlavorTag key={t} tag={t} />)}</div>
            </div>
          )}

          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700 mb-2">
              <FlaskConical className="w-3.5 h-3.5" />Production Details
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1.5 text-sm">
                {profile.distilleryName && (
                  <div className="flex gap-2">
                    <span className="text-muted-foreground min-w-[90px] flex-shrink-0">Distillery</span>
                    <span className="font-medium">{profile.distilleryName}</span>
                  </div>
                )}
                {profile.nomNumber && (
                  <div className="flex gap-2">
                    <span className="text-muted-foreground min-w-[90px] flex-shrink-0">NOM</span>
                    <span className="font-mono font-medium">{profile.nomNumber}</span>
                  </div>
                )}
                {profile.region && (
                  <div className="flex gap-2">
                    <span className="text-muted-foreground min-w-[90px] flex-shrink-0">Region</span>
                    <span className="font-medium">{profile.region}</span>
                  </div>
                )}
                {profile.agaveType && (
                  <div className="flex gap-2">
                    <span className="text-muted-foreground min-w-[90px] flex-shrink-0">Agave</span>
                    <span className="font-medium">{profile.agaveType}</span>
                  </div>
                )}
                {profile.abv && (
                  <div className="flex gap-2">
                    <span className="text-muted-foreground min-w-[90px] flex-shrink-0">ABV</span>
                    <span className="font-medium">{profile.abv}%</span>
                  </div>
                )}
                {profile.ageStatement && (
                  <div className="flex gap-2">
                    <span className="text-muted-foreground min-w-[90px] flex-shrink-0">Aging</span>
                    <span className="font-medium">{profile.ageStatement}</span>
                  </div>
                )}
              </div>
              {profile.productionMethod && (
                <div className="bg-card rounded-lg p-3 border border-border">
                  <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Production Method</div>
                  <div className="text-sm text-foreground leading-relaxed">{profile.productionMethod}</div>
                </div>
              )}
            </div>
          </div>

          {(profile.ratingScore || profile.awards) && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700 mb-2">
                <Star className="w-3.5 h-3.5" />Ratings & Recognition
              </div>
              <div className="flex flex-wrap gap-3 items-center">
                {profile.ratingScore && (
                  <div className="flex items-center gap-2 bg-card rounded-lg px-3 py-2 border border-border">
                    <RatingBadge score={profile.ratingScore} />
                    <div>
                      <div className="text-sm font-bold">{profile.ratingScore} pts</div>
                      {profile.ratingSource && <div className="text-xs text-muted-foreground">{profile.ratingSource}</div>}
                    </div>
                  </div>
                )}
                {profile.awards && (
                  <div className="flex items-start gap-2 bg-amber-50 rounded-lg px-3 py-2 border border-amber-200 flex-1">
                    <Award className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-900">{profile.awards}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {profile.funFact && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700 mb-1.5">
                <Info className="w-3.5 h-3.5" />Staff Knowledge
              </div>
              <p className="text-sm text-amber-900 leading-relaxed">{profile.funFact}</p>
            </div>
          )}

          {profile.priceRange && (
            <div className="text-xs text-muted-foreground text-right">
              Retail price range: <span className="font-medium">{profile.priceRange}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const REGIONS = [
  { value: "all", label: "All Regions" },
  { value: "Highlands", label: "Jalisco Highlands" },
  { value: "Lowlands", label: "Jalisco Lowlands" },
  { value: "Oaxaca", label: "Oaxaca" },
  { value: "Puebla", label: "Puebla" },
  { value: "Spain", label: "Spain" },
];

const FLAVOR_TAGS = [
  { value: "all", label: "All Flavors" },
  { value: "vanilla", label: "Vanilla" },
  { value: "citrus", label: "Citrus" },
  { value: "agave", label: "Agave-forward" },
  { value: "smoky", label: "Smoky" },
  { value: "floral", label: "Floral" },
  { value: "caramel", label: "Caramel" },
  { value: "spice", label: "Spice/Pepper" },
  { value: "chocolate", label: "Chocolate" },
  { value: "fruit", label: "Fruit" },
  { value: "herbal", label: "Herbal" },
  { value: "mineral", label: "Mineral" },
  { value: "complex", label: "Complex" },
];

const PRODUCTION_METHODS = [
  { value: "all", label: "All Methods" },
  { value: "tahona", label: "Tahona" },
  { value: "brick oven", label: "Brick Oven" },
  { value: "autoclave", label: "Autoclave" },
  { value: "diffuser", label: "Diffuser" },
  { value: "copper pot", label: "Copper Pot Still" },
  { value: "column", label: "Column Distilled" },
  { value: "triple distilled", label: "Triple Distilled" },
  { value: "pit-roasted", label: "Pit-Roasted (Mezcal)" },
];

const SORT_OPTIONS = [
  { value: "brand", label: "Brand A–Z" },
  { value: "rating_desc", label: "Rating: High → Low" },
  { value: "rating_asc", label: "Rating: Low → High" },
  { value: "abv_desc", label: "ABV: High → Low" },
  { value: "abv_asc", label: "ABV: Low → High" },
];

export default function TequilaProfilesPage() {
  const queryString = useSearch();
  const initialSearch = useMemo(() => {
    const params = new URLSearchParams(queryString);
    return params.get("search") ?? "";
  }, [queryString]);
  const [search, setSearch] = useState(initialSearch);
  useEffect(() => { setSearch(initialSearch); }, [initialSearch]);
  const [region, setRegion] = useState("all");
  const [flavorTag, setFlavorTag] = useState("all");
  const [minRating, setMinRating] = useState<number | undefined>(undefined);
  const [productionMethod, setProductionMethod] = useState("all");
  const [sortBy, setSortBy] = useState<"brand" | "rating_desc" | "rating_asc" | "abv_desc" | "abv_asc">("brand");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const { data: profiles = [], isLoading } = trpc.tequilaProfiles.list.useQuery({
    search: search || undefined,
    region: region !== "all" ? region : undefined,
    flavorTag: flavorTag !== "all" ? flavorTag : undefined,
    minRating,
    productionMethod: productionMethod !== "all" ? productionMethod : undefined,
    sortBy,
  });

  const hasFilters = search || region !== "all" || flavorTag !== "all" || minRating || productionMethod !== "all";

  const clearFilters = () => {
    setSearch("");
    setRegion("all");
    setFlavorTag("all");
    setMinRating(undefined);
    setProductionMethod("all");
  };

  const stats = useMemo(() => {
    const all = profiles as Profile[];
    const rated = all.filter(p => p.ratingScore);
    const avgRating = rated.length > 0
      ? Math.round(rated.reduce((s, p) => s + (p.ratingScore ?? 0), 0) / rated.length)
      : 0;
    const topRated = all.filter(p => (p.ratingScore ?? 0) >= 90).length;
    return { total: all.length, avgRating, topRated };
  }, [profiles]);

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <GraduationCap className="w-6 h-6 text-amber-600" />
          <h1 className="text-2xl font-bold text-foreground">Tequila Education</h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Staff knowledge base — flavor profiles, distillery info, tasting notes, and fun facts for every bottle on the menu.
        </p>
        <div className="flex gap-4 mt-3 text-sm">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-amber-600">{stats.total}</span>
            <span className="text-muted-foreground">profiles</span>
          </div>
          {stats.avgRating > 0 && (
            <div className="flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span className="font-bold text-amber-600">{stats.avgRating}</span>
              <span className="text-muted-foreground">avg rating</span>
            </div>
          )}
          {stats.topRated > 0 && (
            <div className="flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-emerald-600" />
              <span className="font-bold text-emerald-600">{stats.topRated}</span>
              <span className="text-muted-foreground">rated 90+</span>
            </div>
          )}
        </div>
      </div>

      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search brand, variant, flavor, region..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9 pr-9"
        />
        {search && (
          <button
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => setSearch("")}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
        <Select value={region} onValueChange={setRegion}>
          <SelectTrigger className="text-sm"><SelectValue placeholder="Region" /></SelectTrigger>
          <SelectContent>
            {REGIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={flavorTag} onValueChange={setFlavorTag}>
          <SelectTrigger className="text-sm"><SelectValue placeholder="Flavor" /></SelectTrigger>
          <SelectContent>
            {FLAVOR_TAGS.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={productionMethod} onValueChange={setProductionMethod}>
          <SelectTrigger className="text-sm"><SelectValue placeholder="Production" /></SelectTrigger>
          <SelectContent>
            {PRODUCTION_METHODS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select
          value={minRating?.toString() ?? "all"}
          onValueChange={v => setMinRating(v === "all" ? undefined : parseInt(v))}
        >
          <SelectTrigger className="text-sm"><SelectValue placeholder="Min Rating" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any Rating</SelectItem>
            <SelectItem value="90">90+ (Exceptional)</SelectItem>
            <SelectItem value="88">88+ (Excellent)</SelectItem>
            <SelectItem value="85">85+ (Very Good)</SelectItem>
            <SelectItem value="80">80+ (Good)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between mb-4 gap-2">
        <div className="flex items-center gap-2">
          <Select value={sortBy} onValueChange={v => setSortBy(v as typeof sortBy)}>
            <SelectTrigger className="text-sm w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
              <X className="w-3.5 h-3.5 mr-1" />Clear
            </Button>
          )}
        </div>
        <span className="text-sm text-muted-foreground">
          {isLoading ? "Loading..." : `${profiles.length} result${profiles.length !== 1 ? "s" : ""}`}
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      ) : profiles.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <GraduationCap className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No profiles match your filters</p>
          <p className="text-sm mt-1">Try adjusting your search or filters</p>
        </div>
      ) : (
        <div className="space-y-2">
          {(profiles as Profile[]).map(profile => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              isExpanded={expandedId === profile.id}
              onToggle={() => setExpandedId(expandedId === profile.id ? null : profile.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
