import { expect, test, type Page } from "@playwright/test";
import { E2E_ACCOUNTS, E2E_PASSWORD } from "./users";

// A real 1x1 PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a visitor can't read screenshots or the sales pages", async ({ request, page }) => {
  expect((await request.get("/api/source-orders/64b7f1c2a3d4e5f60718293a/proof")).status()).toBe(404);
  await page.goto("/admin/source-code");
  await expect(page.getByRole("heading", { name: "Source code requests" })).toHaveCount(0);
});

test("a client can't open the sales pages or the screenshots", async ({ page }) => {
  await signIn(page, E2E_ACCOUNTS.client.email);
  await expect(page).toHaveURL(/\/portal$/);
  await page.goto("/admin/source-code");
  await expect(page.getByRole("heading", { name: "Source code requests" })).toHaveCount(0);
  expect((await page.request.get("/api/source-orders/64b7f1c2a3d4e5f60718293a/proof")).status()).toBe(404);
});

test("the whole journey: list a project, receive a request, approve it, mark it sent", async ({
  page,
  browser,
}) => {
  const title = `E2E Source ${Date.now()}`;
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const email = `buyer-${Date.now()}@example.com`;

  // Staff adds a project for sale.
  await signIn(page, E2E_ACCOUNTS.pm.email);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/source-code/offers");
  await page.getByLabel("Project name").fill(title);
  await page.getByLabel("Short summary").fill("A project made for the automated tests.");
  await page.getByLabel("Price in rupees").fill("15000");
  await page.getByLabel("Status").selectOption("active");
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByRole("link", { name: title })).toBeVisible();

  // A visitor sees it, and the form refuses an empty request with plain messages.
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await visitor.goto("/showcase");
  await expect(visitor.getByRole("link", { name: title }).first()).toBeVisible();
  await visitor.goto(`/showcase/${slug}`);
  await expect(visitor.getByRole("heading", { name: title })).toBeVisible();
  await expect(visitor.getByText("Rs 15,000").first()).toBeVisible();
  await expect(visitor.getByText("PK50UNIL0109000341691992")).toBeVisible();
  await visitor.getByRole("button", { name: "Send request" }).click();
  await expect(visitor.getByText("Please attach your payment screenshot.")).toBeVisible();

  // A non-image is refused.
  await visitor.getByLabel("Your name").fill("Test Buyer");
  await visitor.getByLabel("Email", { exact: true }).fill(email);
  await visitor.getByLabel("JazzCash").check();
  await visitor.getByLabel(/I understand my payment/).check();
  await visitor.getByLabel("Payment screenshot").setInputFiles({
    name: "evil.png",
    mimeType: "image/png",
    buffer: Buffer.from("<script>alert(1)</script>"),
  });
  await visitor.getByRole("button", { name: "Send request" }).click();
  await expect(visitor.getByText("Please upload a JPG, PNG or WebP image.")).toBeVisible();

  // A real screenshot works, and the buyer gets a reference.
  await visitor
    .getByLabel("Payment screenshot")
    .setInputFiles({ name: "payment.png", mimeType: "image/png", buffer: PNG });
  await visitor.getByRole("button", { name: "Send request" }).click();
  await expect(visitor.getByText("Request sent")).toBeVisible();
  const reference = (
    await visitor
      .getByText(/SC-[A-Z0-9]{8}/)
      .first()
      .textContent()
  )?.match(/SC-[A-Z0-9]{8}/)?.[0];
  expect(reference).toBeTruthy();

  // The same buyer can't send a second open request for the same project.
  await visitor.goto(`/showcase/${slug}`);
  await visitor.getByLabel("Your name").fill("Test Buyer");
  await visitor.getByLabel("Email", { exact: true }).fill(email);
  await visitor.getByLabel("JazzCash").check();
  await visitor.getByLabel(/I understand my payment/).check();
  await visitor
    .getByLabel("Payment screenshot")
    .setInputFiles({ name: "payment.png", mimeType: "image/png", buffer: PNG });
  await visitor.getByRole("button", { name: "Send request" }).click();
  await expect(visitor.getByText(/already sent a request/)).toBeVisible();
  await visitorContext.close();

  // Staff is told and sees the request.
  await page.goto("/admin/notifications");
  await expect(page.getByRole("link", { name: /New source code request/ }).first()).toBeVisible();
  await page.goto("/admin/source-code");
  await page.getByRole("link", { name: reference as string }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("Pending").first()).toBeVisible();
  await expect(page.getByRole("img", { name: /Payment screenshot from Test Buyer/ })).toBeVisible();
  const orderUrl = page.url();
  const orderId = orderUrl.split("/").pop() as string;

  // Staff can fetch the screenshot; a visitor can't.
  const proof = await page.request.get(`/api/source-orders/${orderId}/proof`);
  expect(proof.status()).toBe(200);
  expect(proof.headers()["content-type"]).toBe("image/png");
  expect(proof.headers()["cache-control"]).toContain("no-store");
  const anonymous = await browser.newContext();
  expect((await anonymous.request.get(`/api/source-orders/${orderId}/proof`)).status()).toBe(404);
  await anonymous.close();

  // It can't be marked as sent before the payment is approved. Rejecting needs a reason.
  await expect(page.getByRole("button", { name: "Mark as sent" })).toHaveCount(0);
  page.on("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Reject" }).click();
  await expect(page.getByText("Please write a short reason.")).toBeVisible();

  // Approve, then mark as sent.
  await page.getByRole("button", { name: "Approve payment" }).click();
  await expect(page.getByText("Marked as “Payment received”.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Mark as sent" })).toBeVisible();
  await page.getByRole("button", { name: "Mark as sent" }).click();
  await expect(page.getByText("Marked as “Source sent”.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("This request is finished. No further changes are possible.")).toBeVisible();

  // The screenshot can now be deleted, and then it's gone.
  await page.getByRole("button", { name: "Delete screenshot" }).click();
  await expect(page.getByText("Screenshot deleted.")).toBeVisible();
  expect((await page.request.get(`/api/source-orders/${orderId}/proof`)).status()).toBe(404);
});
