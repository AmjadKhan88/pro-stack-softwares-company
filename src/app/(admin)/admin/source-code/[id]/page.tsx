import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderActions } from "@/components/admin/showcase/order-actions";
import { OrderStatusPill } from "@/components/admin/showcase/order-status-pill";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { paymentMethodLabel } from "@/config/payments";
import { canManageSales } from "@/features/showcase/access";
import { getOrderDetail } from "@/features/showcase/order-service";
import { ORDER_ALLOWED, formatPkr, whatsappLink } from "@/features/showcase/rules";
import { formatDateTimeUtc } from "@/lib/format";
import { requireStaff } from "@/server/auth/session";

export const metadata = { title: "Source code request" };

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

export default async function SourceRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaff(`/admin/source-code/${id}`);
  if (!canManageSales(user.role)) notFound();
  const order = await getOrderDetail(id);
  if (!order) notFound();

  const whatsapp = whatsappLink(order.buyerPhone);
  const allowed = [...ORDER_ALLOWED(order.status)];

  return (
    <div className="space-y-6">
      <Link href="/admin/source-code" className="text-accent text-sm font-medium hover:underline">
        ← All requests
      </Link>
      <PageHeader
        eyebrow={`Request ${order.reference}`}
        title={order.offerTitle}
        description={`Asked on ${formatDateTimeUtc(order.createdAt)}`}
        actions={<OrderStatusPill status={order.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Buyer and payment</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3">
              <Item label="Name">{order.buyerName}</Item>
              <Item label="Email (send the source code here)">
                <a href={`mailto:${order.buyerEmail}`} className="text-accent hover:underline">
                  {order.buyerEmail}
                </a>
              </Item>
              <Item label="WhatsApp / phone">
                {order.buyerPhone ? (
                  <>
                    {order.buyerPhone}
                    {whatsapp ? (
                      <>
                        {" · "}
                        <a
                          href={whatsapp}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-accent hover:underline"
                        >
                          Open WhatsApp
                        </a>
                      </>
                    ) : null}
                  </>
                ) : (
                  "Not given"
                )}
              </Item>
              <Item label="Price to be paid">{formatPkr(order.priceMinor)}</Item>
              <Item label="Paid with">{paymentMethodLabel(order.paymentMethod)}</Item>
              <Item label="Transaction ID">{order.transactionRef ?? "Not given"}</Item>
              <Item label="Note from the buyer">
                <span className="whitespace-pre-wrap">{order.note ?? "None"}</span>
              </Item>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment screenshot</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {order.hasProof ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/source-orders/${order.id}/proof`}
                  alt={`Payment screenshot from ${order.buyerName}`}
                  className="border-border max-h-[480px] w-full rounded-lg border object-contain"
                />
                <a
                  href={`/api/source-orders/${order.id}/proof`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent text-sm font-medium hover:underline"
                >
                  Open full size ↗
                </a>
              </>
            ) : (
              <p className="text-muted-foreground text-sm">The screenshot has been deleted.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>What to do</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground text-sm leading-relaxed">
            Check the payment in your UBL account or JazzCash. If it arrived, press{" "}
            <strong>Approve payment</strong>, email the source code to the buyer from your own email, then
            press <strong>Mark as sent</strong>.
          </p>
          <OrderActions
            orderId={order.id}
            allowed={allowed}
            canDeleteProof={order.hasProof && (order.status === "sent" || order.status === "rejected")}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3">
            {order.history.map((entry, index) => (
              <li key={index} className="text-sm">
                <span className="font-medium">{entry.note ?? "Status changed"}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {entry.status} · {entry.byEmail ?? "the buyer"} ·{" "}
                  <span className="tabular-nums">{formatDateTimeUtc(entry.at)}</span>
                </span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
