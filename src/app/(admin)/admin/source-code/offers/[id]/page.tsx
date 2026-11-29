import Link from "next/link";
import { notFound } from "next/navigation";
import { OfferForm } from "@/components/admin/showcase/offer-form";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { canManageSales } from "@/features/showcase/access";
import { getOfferAdmin } from "@/features/showcase/offer-service";
import { requireStaff } from "@/server/auth/session";

export const metadata = { title: "Edit project for sale" };

export default async function EditOfferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaff(`/admin/source-code/offers/${id}`);
  if (!canManageSales(user.role)) notFound();
  const offer = await getOfferAdmin(id);
  if (!offer) notFound();

  return (
    <div className="space-y-6">
      <Link href="/admin/source-code/offers" className="text-accent text-sm font-medium hover:underline">
        ← Projects for sale
      </Link>
      <PageHeader
        eyebrow="Sales"
        title={offer.title}
        description="Changes appear on the public page straight away."
      />
      <Card>
        <CardContent className="py-6">
          <OfferForm offer={offer} />
        </CardContent>
      </Card>
    </div>
  );
}
