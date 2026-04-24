import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Search, Star, MapPin, Beaker, Award, ChevronDown, ChevronUp,
  GraduationCap, X, Sparkles, Droplets, Wind, Flame, Info,
  Filter, SortAsc, SortDesc,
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

function RatingBadge({ score, source }: { score: number | null; source: string | null }) {
  if (!score) return null;
  const color =
    score >= 93 ? "bg-amber-500 text-white" :
    score >= 88 ? "bg-emerald-600 text-white" :
    score >= 83 ? "bg-blue-600 text-white" :
    "bg-slate-500 text-white";
  return (
    <div className={cn("flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold", color)}>
      <Star className="w-3 h-3 fill-current" />
      {score}
      {source && <span className="font-normal opacity-80 ml-0.5">/ {source.replace("Tequila Matchmaker", "TM").replace("Wine Enthusiast", "WE")}</span>}
    </div>
  );
}

function FlavorTag({ tag }: { tag: string }) {
  const colorMap: Record<string, string> = {
    agave: "bg-green-100 text-green-800 border-green-200",
    citrus: "bg-yellow-100 text-yellow-800 border-yellow-200",
    vanilla: "bg-amber-100 text-amber-800 border-amber-200",
    caramel: "bg-orange-100 text-orange-800 border-orange-200",
    oak: "bg-stone-100 text-stone-800 border-stone-200",
    floral: "bg-pink-100 text-pink-800 border-pink-200",
    mineral: "bg-slate-100 text-slate-700 border-slate-200",
    smoky: "bg-gray-200 text-gray-800 border-gray-300",
    chocolate: "bg-brown-100 text-amber-900 border-amber-300",
    pepper: "bg-red-100 text-red-800 border-red-200",
    herbal: "bg-lime-100 text-lime-800 border-lime-200",
    tropical: "bg-teal-100 text-teal-800 border-teal-200",
    wine: "bg-purple-100 text-purple-800 border-purple-200",
    sherry: "bg-rose-100 text-rose-800 border-rose-200",
    cognac: "bg-amber-200 text-amber-900 border-amber-300",
    complex: "bg-indigo-100 text-indigo-800 border-indigo-200",
    elegant: "bg-violet-100 text-violet-800 border-violet-200",
    smooth: "bg-sky-100 text-sky-800 border-sky-200",
    earthy: "bg-yellow-200 text-yellow-900 border-yellow-300",
    dried: "bg-orange-200 text-orange-900 border-orange-300",
    butterscotch: "bg-yellow-300 text-yellow-900 border-yellow-400",
    coconut: "bg-teal-100 text-teal-900 border-teal-200",
    strawberry: "bg-red-100 text-red-700 border-red-200",
    rose: "bg-pink-200 text-pink-900 border-pink-300",
    intense: "bg-red-200 text-red-900 border-red-300",
    clean: "bg-cyan-100 text-cyan-800 border-cyan-200",
    crisp: "bg-sky-100 text-sky-700 border-sky-200",
    sweet: "bg-pink-100 text-pink-700 border-pink-200",
    balanced: "bg-green-100 text-green-700 border-green-200",
  };
  const normalized = tag.toLowerCase().replace(/\s+/g, "");
  const cls = Object.entries(colorMap).find(([k]) => normalized.includes(k))?.[1] ?? "bg-gray-100 text-gray-700 border-gray-200";
  return (
    <span className={cn("inline-block px-2 py-0.5 rounded-full text-xs border font-medium capitalize", cls)}>
      {tag}
    </span>
  );
}

function TastingSection({ icon, label, text }: { icon: React.ReactNode; label: string; text: string | null }) {
  if (!text) return null;
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
        {icon}
        {label}
      </div>
      <p className="text-sm text-foreground leading-relaxed">{text}</p>
    </div>
  );
}

function ProfileCard({ profile, isExpanded, onToggle }: {
  profile: Profile;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const tags = profile.flavorTags?.split(",").map(t => t.trim()).filter(Boolean) ?? [];
  const regionShort = profile.region?.replace("Jalisco ", "").replace(" (Los Altos)", " Highlands").replace(" (Tequila Valley)", " Lowlands").replace(" (Amatitán Valley)", " Lowlands") ?? null;

  return (
    <div className={cn(
      "border rounded-xl bg-card transition-all duration-200",
      isExpanded ? "border-primary/40 shadow-md" : "border-border hover:border-primary/20 hover:shadow-sm"
    )}>
      {/* Card Header — always visible */}
      <button
        className="w-full text-left p-4 flex items-start gap-3"
        onClick={onToggle}
        aria-expanded={isExpanded}
      >
        {/* Rating circle */}
        <div className={cn(
          "w-12 h-12 rounded-full flex-shrink-0 flex flex-col items-center justify-center text-white font-bold shadow-sm",
          profile.ratingScore && profile.ratingScore >= 93 ? "bg-amber-500" :
          profile.ratingScore && profile.ratingScore >= 88 ? "bg-emerald-600" :
          profile.ratingScore && profile.ratingScore >= 83 ? "bg-blue-600" :
          "bg-slate-400"
        )}>
          {profile.ratingScore ? (
            <>
              <span className="text-sm leading-none">{profile.ratingScore}</span>
              <span className="text-[9px] opacity-80 leading-none mt-0.5">pts</span>
            </>
          ) : (
            <span className="text-xs">N/A</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-primary uppercase tracking-wide">{profile.brand}</span>
                {profile.spiritType && profile.spiritType !== "Tequila" && (
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">{profile.spiritType}</Badge>
                )}
              </div>
              <h3 className="font-semibold text-foreground text-sm leading-tight mt-0.5">{profile.variant}</h3>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                {regionShort && (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="w-3 h-3" />
                    {regionShort}
                  </span>
                )}
                {profile.abv && (
                  <span className="text-xs text-muted-foreground">{Number(profile.abv).toFixed(1)}% ABV</span>
                )}
                {profile.nomNumber && (
                  <span className="text-xs text-muted-foreground font-mono">{profile.nomNumber}</span>
                )}
              </div>
            </div>
            <div className="flex-shrink-0">
              {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
            </div>
          </div>

          {/* Flavor tags preview */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {tags.slice(0, 4).map(t => <FlavorTag key={t} tag={t} />)}
              {tags.length > 4 && <span className="text-xs text-muted-foreground">+{tags.length - 4}</span>}
            </div>
          )}
        </div>
      </button>

      {/* Expanded Detail Panel */}
      {isExpanded && (
        <div className="px-4 pb-4 border-t border-border/60 space-y-5 pt-4">
          {/* Distillery Info Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {profile.distilleryName && (
              <div className="col-span-2 md:col-span-2">
                <div className="text-xs text-muted-foreground uppercase tracking-wide font-semibold mb-0.5">Distillery</div>
                <div className="text-sm font-medium">{profile.distilleryName}</div>
              </div>
            )}
            {profile.agaveType && (
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wide font-semibold mb-0.5">Agave</div>
                <div className="text-sm">{profile.agaveType}</div>
              </div>
            )}
            {profile.ageStatement && (
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wide font-semibold mb-0.5">Aging</div>
                <div className="text-sm">{profile.ageStatement}</div>
              </div>
            )}
          </div>

          {/* Production Method */}
          {profile.productionMethod && (
            <div>
              <div className="text-xs text-muted-foreground uppercase tracking-wide font-semibold mb-1 flex items-center gap-1">
                <Beaker className="w-3 h-3" /> Production
              </div>
              <p className="text-sm text-foreground/80 leading-relaxed">{profile.productionMethod}</p>
            </div>
          )}

          {/* Tasting Notes */}
          <div className="bg-muted/40 rounded-lg p-3 space-y-3">
            <div className="text-xs font-bold text-foreground uppercase tracking-wide mb-1">Tasting Notes</div>
            <TastingSection icon={<Wind className="w-3 h-3" />} label="Nose" text={profile.nose} />
            <TastingSection icon={<Droplets className="w-3 h-3" />} label="Palate" text={profile.palate} />
            <TastingSection icon={<Flame className="w-3 h-3" />} label="Finish" text={profile.finish} />
          </div>

          {/* All Flavor Tags */}
          {tags.length > 0 && (
            <div>
              <div className="text-xs text-muted-foreground uppercase tracking-wide font-semibold mb-2">Flavor Profile</div>
              <div className="flex flex-wrap gap-1.5">
                {tags.map(t => <FlavorTag key={t} tag={t} />)}
              </div>
            </div>
          )}

          {/* Awards */}
          {profile.awards && (
            <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
              <Award className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-semibold text-amber-800 dark:text-amber-400 mb-0.5">Awards & Recognition</div>
                <p className="text-sm text-amber-900 dark:text-amber-300">{profile.awards}</p>
              </div>
            </div>
          )}

          {/* Fun Fact */}
          {profile.funFact && (
            <div className="flex items-start gap-2 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
              <Sparkles className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-semibold text-blue-800 dark:text-blue-400 mb-0.5">Staff Knowledge</div>
                <p className="text-sm text-blue-900 dark:text-blue-300 leading-relaxed">{profile.funFact}</p>
              </div>
            </div>
          )}

          {/* Rating + Price Row */}
          <div className="flex items-center justify-between pt-1">
            <RatingBadge score={profile.ratingScore} source={profile.ratingSource} />
            {profile.priceRange && (
              <span className="text-xs text-muted-foreground">Retail: {profile.priceRange}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const REGION_LABELS: Record<string, string> = {
  "Jalisco Highlands (Los Altos)": "Highlands",
  "Jalisco Lowlands (Tequila Valley)": "Lowlands",
  "Jalisco Lowlands (Amatitán Valley)": "Lowlands",
  "Jalisco (Highland + Lowland blend)": "Blended",
  "Jalisco Highlands & Lowlands (blended)": "Blended",
  "Guanajuato (Pénjamo)": "Guanajuato",
  "Oaxaca": "Oaxaca",
};

function getRegionGroup(region: string | null): string {
  if (!region) return "Unknown";
  for (const [key, val] of Object.entries(REGION_LABELS)) {
    if (region.includes(key) || region === key) return val;
  }
  if (region.toLowerCase().includes("highland")) return "Highlands";
  if (region.toLowerCase().includes("lowland")) return "Lowlands";
  return region;
}

export default function TequilaProfilesPage() {
  const { restaurant } = useParams<{ restaurant: string }>();
  const [search, setSearch] = useState("");
  const [regionFilter, setRegionFilter] = useState("all");
  const [flavorFilter, setFlavorFilter] = useState("all");
  const [minRating, setMinRating] = useState("0");
  const [sortBy, setSortBy] = useState<"brand" | "rating" | "region" | "abv">("brand");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  const { data: profiles = [], isLoading } = trpc.tequilaProfiles.list.useQuery({
    search: search || undefined,
    region: regionFilter !== "all" ? regionFilter : undefined,
    flavorTag: flavorFilter !== "all" ? flavorFilter : undefined,
    minRating: minRating !== "0" ? Number(minRating) : undefined,
    sortBy,
    sortDir,
  });

  const { data: allTags = [] } = trpc.tequilaProfiles.getFlavorTags.useQuery();

  // Derive unique region groups for filter
  const regionGroups = useMemo(() => {
    const groups = new Set<string>();
    profiles.forEach(p => groups.add(getRegionGroup(p.region)));
    return Array.from(groups).sort();
  }, [profiles]);

  const activeFilters = [
    regionFilter !== "all" && `Region: ${regionFilter}`,
    flavorFilter !== "all" && `Flavor: ${flavorFilter}`,
    minRating !== "0" && `Min Rating: ${minRating}`,
  ].filter(Boolean) as string[];

  const toggleExpand = (id: number) => {
    setExpandedId(prev => prev === id ? null : id);
  };

  const clearFilters = () => {
    setRegionFilter("all");
    setFlavorFilter("all");
    setMinRating("0");
    setSearch("");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-card border-b border-border px-4 py-5 md:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Tequila Education</h1>
              <p className="text-xs text-muted-foreground">
                {isLoading ? "Loading..." : `${profiles.length} profiles`} · Tap any bottle to learn more
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Search + Filters */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border px-4 py-3 md:px-6 space-y-3">
        <div className="max-w-4xl mx-auto space-y-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search brand, variant, flavor, region..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 pr-9"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2">
                <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
              </button>
            )}
          </div>

          {/* Filter Row */}
          <div className="flex gap-2 flex-wrap items-center">
            <Filter className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />

            <Select value={regionFilter} onValueChange={setRegionFilter}>
              <SelectTrigger className="h-8 text-xs w-auto min-w-[120px]">
                <SelectValue placeholder="Region" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Regions</SelectItem>
                <SelectItem value="Highlands">Highlands</SelectItem>
                <SelectItem value="Lowlands">Lowlands</SelectItem>
                <SelectItem value="Guanajuato">Guanajuato</SelectItem>
                <SelectItem value="Oaxaca">Oaxaca (Mezcal)</SelectItem>
              </SelectContent>
            </Select>

            <Select value={flavorFilter} onValueChange={setFlavorFilter}>
              <SelectTrigger className="h-8 text-xs w-auto min-w-[130px]">
                <SelectValue placeholder="Flavor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Flavors</SelectItem>
                {["agave", "vanilla", "caramel", "citrus", "floral", "smoky", "mineral", "chocolate", "wine", "sherry", "cognac", "pepper", "herbal", "tropical", "complex"].map(t => (
                  <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={minRating} onValueChange={setMinRating}>
              <SelectTrigger className="h-8 text-xs w-auto min-w-[110px]">
                <SelectValue placeholder="Min Rating" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Any Rating</SelectItem>
                <SelectItem value="80">80+ pts</SelectItem>
                <SelectItem value="85">85+ pts</SelectItem>
                <SelectItem value="88">88+ pts</SelectItem>
                <SelectItem value="90">90+ pts (Excellent)</SelectItem>
                <SelectItem value="93">93+ pts (Outstanding)</SelectItem>
              </SelectContent>
            </Select>

            {/* Sort */}
            <div className="flex items-center gap-1 ml-auto">
              <Select value={sortBy} onValueChange={v => setSortBy(v as any)}>
                <SelectTrigger className="h-8 text-xs w-auto min-w-[100px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="brand">Brand A–Z</SelectItem>
                  <SelectItem value="rating">Rating</SelectItem>
                  <SelectItem value="region">Region</SelectItem>
                  <SelectItem value="abv">ABV</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setSortDir(d => d === "asc" ? "desc" : "asc")}
                title={sortDir === "asc" ? "Sort ascending" : "Sort descending"}
              >
                {sortDir === "asc" ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          {/* Active filter chips */}
          {activeFilters.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              {activeFilters.map(f => (
                <Badge key={f} variant="secondary" className="text-xs gap-1">
                  {f}
                </Badge>
              ))}
              <button onClick={clearFilters} className="text-xs text-muted-foreground hover:text-foreground underline">
                Clear all
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Region Legend */}
      <div className="px-4 py-3 md:px-6 bg-muted/30 border-b border-border">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-amber-500" />
              <span><strong className="text-foreground">Highlands (Los Altos)</strong> — Higher elevation, red clay soil → sweeter, fruitier, more floral agave</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-slate-500" />
              <span><strong className="text-foreground">Lowlands (Tequila Valley)</strong> — Volcanic soil, lower altitude → earthier, herbal, more mineral agave</span>
            </div>
          </div>
        </div>
      </div>

      {/* Profile List */}
      <div className="px-4 py-4 md:px-6 max-w-4xl mx-auto">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-24 bg-muted animate-pulse rounded-xl" />
            ))}
          </div>
        ) : profiles.length === 0 ? (
          <div className="text-center py-16">
            <GraduationCap className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">No profiles match your filters.</p>
            <Button variant="ghost" size="sm" onClick={clearFilters} className="mt-2">
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Results count */}
            <div className="text-xs text-muted-foreground pb-1">
              {profiles.length} {profiles.length === 1 ? "bottle" : "bottles"} found
              {search && ` for "${search}"`}
            </div>
            {profiles.map(profile => (
              <ProfileCard
                key={profile.id}
                profile={profile}
                isExpanded={expandedId === profile.id}
                onToggle={() => toggleExpand(profile.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Education Footer */}
      <div className="px-4 py-6 md:px-6 max-w-4xl mx-auto">
        <div className="bg-muted/40 rounded-xl p-4 border border-border">
          <div className="flex items-start gap-3">
            <Info className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
            <div className="text-xs text-muted-foreground space-y-1">
              <p><strong className="text-foreground">Rating Scale:</strong> 93+ Outstanding · 88–92 Excellent · 83–87 Very Good · 80–82 Good</p>
              <p><strong className="text-foreground">NOM Numbers:</strong> Each NOM (Norma Oficial Mexicana) identifies the specific distillery. Multiple brands can share a NOM — if two bottles have the same NOM, they're made at the same facility.</p>
              <p><strong className="text-foreground">Tahona vs Roller Mill:</strong> Tahona (volcanic stone wheel) extracts agave juice more gently, preserving more oils and flavor complexity. Roller mills are faster and more efficient but produce a cleaner, less complex spirit.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
