import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Building2, Search, Phone, Mail, Globe, Hash, Truck } from "lucide-react";

export default function FullVendorListPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug || "";
  const [search, setSearch] = useState("");

  const { data: vendors = [] } = trpc.vendors.list.useQuery();
  const { data: contacts = [] } = trpc.vendorContacts.list.useQuery({ restaurantSlug: slug });

  // Merge vendor data with contacts
  const mergedVendors = useMemo(() => {
    const contactMap = new Map(contacts.map((c: any) => [c.vendorName.toLowerCase(), c]));
    const allNames = new Set<string>();
    const result: any[] = [];

    vendors.forEach((v: any) => {
      allNames.add(v.name.toLowerCase());
      const contact = contactMap.get(v.name.toLowerCase());
      result.push({
        name: v.name,
        id: v.id,
        categories: v.categories || [],
        itemCount: v.itemCount || 0,
        repName: contact?.repName || "",
        phone: contact?.phone || "",
        email: contact?.email || "",
        website: contact?.website || "",
        accountNumber: contact?.accountNumber || "",
        deliveryDays: contact?.deliveryDays || "",
        notes: contact?.notes || "",
      });
    });

    // Add contacts that aren't in the vendor list
    contacts.forEach((c: any) => {
      if (!allNames.has(c.vendorName.toLowerCase())) {
        result.push({
          name: c.vendorName,
          id: null,
          categories: [],
          itemCount: 0,
          repName: c.repName || "",
          phone: c.phone || "",
          email: c.email || "",
          website: c.website || "",
          accountNumber: c.accountNumber || "",
          deliveryDays: c.deliveryDays || "",
          notes: c.notes || "",
        });
      }
    });

    return result;
  }, [vendors, contacts]);

  const filtered = useMemo(() => {
    if (!search) return mergedVendors;
    const q = search.toLowerCase();
    return mergedVendors.filter((v: any) =>
      v.name.toLowerCase().includes(q) ||
      v.repName?.toLowerCase().includes(q) ||
      v.categories?.some((c: string) => c.toLowerCase().includes(q))
    );
  }, [mergedVendors, search]);

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Building2 className="w-6 h-6 text-primary" /> Full Vendor List
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            All vendors across food, dry goods, alcohol, and drinks
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search vendors..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      <div className="text-sm text-muted-foreground">
        {filtered.length} vendor{filtered.length !== 1 ? "s" : ""} found
      </div>

      <div className="grid gap-3">
        {filtered.map((vendor: any, i: number) => (
          <Card key={vendor.id || i}>
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-lg">{vendor.name}</h3>
                    {vendor.itemCount > 0 && (
                      <Badge variant="secondary" className="text-xs">{vendor.itemCount} items</Badge>
                    )}
                  </div>
                  {vendor.repName && (
                    <p className="text-sm text-muted-foreground mt-0.5">Rep: {vendor.repName}</p>
                  )}
                  <div className="flex flex-wrap gap-1 mt-1">
                    {vendor.categories?.map((cat: string, j: number) => (
                      <Badge key={j} variant="outline" className="text-xs">{cat}</Badge>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1 text-sm text-muted-foreground min-w-0">
                  {vendor.phone && (
                    <a href={`tel:${vendor.phone}`} className="flex items-center gap-1.5 hover:text-foreground">
                      <Phone className="w-3.5 h-3.5 flex-shrink-0" /> {vendor.phone}
                    </a>
                  )}
                  {vendor.email && (
                    <a href={`mailto:${vendor.email}`} className="flex items-center gap-1.5 hover:text-foreground truncate">
                      <Mail className="w-3.5 h-3.5 flex-shrink-0" /> {vendor.email}
                    </a>
                  )}
                  {vendor.website && (
                    <a href={vendor.website.startsWith("http") ? vendor.website : `https://${vendor.website}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-foreground truncate">
                      <Globe className="w-3.5 h-3.5 flex-shrink-0" /> {vendor.website}
                    </a>
                  )}
                  {vendor.accountNumber && (
                    <span className="flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 flex-shrink-0" /> Acct: {vendor.accountNumber}
                    </span>
                  )}
                  {vendor.deliveryDays && (
                    <span className="flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 flex-shrink-0" /> {vendor.deliveryDays}
                    </span>
                  )}
                </div>
              </div>
              {vendor.notes && (
                <p className="text-xs text-muted-foreground mt-2 border-t pt-2">{vendor.notes}</p>
              )}
            </CardContent>
          </Card>
        ))}

        {filtered.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Building2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No vendors found{search ? " matching your search" : ""}.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
