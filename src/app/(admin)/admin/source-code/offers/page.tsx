import Link from "next/link";
import { notFound } from "next/navigation";
import { OfferForm } from "@/components/admin/showcase/offer-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Table, Td, Th } from "@/components/ui/table";
import { canManageSales } from "@/features/showcase/access";
import { listOffersAdmin } from "@/features/showcase/offer-service";
import { formatPkr } from "@/features/showcase/rules";
import { requireStaff } from "@/server/auth/session";

export const metadata = { title: "Projects for sale" };

export default async function OffersPage() {
  const user = await requireStaff("/admin/source-code/offers");
  if (!canManageSales(user.role)) notFound();
  const offers = await listOffersAdmin();

  return (
    <div className="space-y-6">
      <Link href="/admin/source-code" className="text-accent text-sm font-medium hover:underline">
        ← Requests
      </Link>
      <PageHeader
        eyebrow="Sales"
        title="Projects for sale"
        description="The projects visitors can buy source code for. Only Active projects appear on the public showcase."
      />

      <Card>
        {offers.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No projects yet" description="Add your first project below." />
          </div>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Project</Th>
                <Th>Price</Th>
                <Th>Status</Th>
                <Th>Order</Th>
                <Th>Public page</Th>
              </tr>
            </thead>
            <tbody>
              {offers.map((offer) => (
                <tr key={offer.id}>
                  <Td className="font-medium">
                    <Link href={`/admin/source-code/offers/${offer.id}`} className="hover:underline">
                      {offer.title}
                    </Link>
                  </Td>
                  <Td className="tabular-nums">{formatPkr(offer.priceMinor)}</Td>
                  <Td className="capitalize">{offer.status}</Td>
                  <Td className="tabular-nums">{offer.sortOrder}</Td>
                  <Td>
                    {offer.status === "active" ? (
                      <Link href={`/showcase/${offer.slug}`} className="text-accent hover:underline">
                        View
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">Hidden</span>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add a project</CardTitle>
        </CardHeader>
        <CardContent>
          <OfferForm />
        </CardContent>
      </Card>
    </div>
  );
}
