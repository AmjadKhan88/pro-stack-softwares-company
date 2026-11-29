import { describe, expect, it } from "vitest";
import { orderSchema, offerSchema, statusChangeSchema } from "@/features/showcase/schema";
import { buildContent } from "@/features/notifications/content";
import { KIND_CATEGORY, NOTIFICATION_KINDS } from "@/features/notifications/types";
import {
  allowedTransitions,
  canTransition,
  cleanText,
  detectImageType,
  formatPkr,
  isSafeHttpsUrl,
  isValidSlug,
  parseTechStack,
  rupeesToMinor,
  slugifyTitle,
  whatsappLink,
} from "@/features/showcase/rules";

const OFFER_ID = "64b7f1c2a3d4e5f60718293a";

describe("the status flow", () => {
  it("allows only the intended moves", () => {
    expect(canTransition("pending", "approved")).toBe(true);
    expect(canTransition("pending", "rejected")).toBe(true);
    expect(canTransition("pending", "sent")).toBe(false); // can't send before the payment is approved
    expect(canTransition("approved", "sent")).toBe(true);
    expect(canTransition("approved", "pending")).toBe(true);
    expect(canTransition("rejected", "pending")).toBe(true);
    expect(canTransition("rejected", "sent")).toBe(false);
  });

  it("treats sent as final", () => {
    expect(allowedTransitions("sent")).toEqual([]);
    for (const to of ["pending", "approved", "rejected", "sent"] as const)
      expect(canTransition("sent", to)).toBe(false);
  });
});

describe("screenshots", () => {
  it("recognises images by their content, not their name", () => {
    expect(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))?.type).toBe("image/jpeg");
    expect(detectImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))?.type).toBe(
      "image/png",
    );
    const webp = Uint8Array.from([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]);
    expect(detectImageType(webp)?.ext).toBe("webp");
  });

  it("refuses everything else, including scripts and PDFs renamed to .png", () => {
    expect(detectImageType(Buffer.from("<script>alert(1)</script>"))).toBeNull();
    expect(detectImageType(Buffer.from("<svg onload=alert(1)></svg>"))).toBeNull();
    expect(detectImageType(Buffer.from("%PDF-1.7"))).toBeNull();
    expect(detectImageType(Buffer.from("GIF89a"))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
    expect(detectImageType(Uint8Array.from([0xff, 0xd8]))).toBeNull();
  });
});

describe("prices and money", () => {
  it("turns rupees into minor units and back to words", () => {
    expect(rupeesToMinor("15000")).toBe(1_500_000);
    expect(rupeesToMinor("15,000")).toBe(1_500_000);
    expect(rupeesToMinor("Rs 15,000")).toBe(1_500_000);
    expect(formatPkr(1_500_000)).toBe("Rs 15,000");
    expect(formatPkr(50_000)).toBe("Rs 500");
  });

  it("refuses nonsense prices", () => {
    for (const bad of ["", "0", "-5", "12.5", "abc", "1e5", "10000001", "99999999999", " "]) {
      expect(rupeesToMinor(bad), bad).toBeNull();
    }
  });
});

describe("small helpers", () => {
  it("makes web addresses from titles", () => {
    expect(slugifyTitle("E-commerce Store (v2)!")).toBe("e-commerce-store-v2");
    expect(slugifyTitle("  Café Ordering  ")).toBe("cafe-ordering");
    expect(slugifyTitle("!!!")).toBe("");
    expect(isValidSlug("e-commerce-store")).toBe(true);
    for (const bad of ["", "Upper", "a b", "-a", "a-", "a--b", "x".repeat(61)])
      expect(isValidSlug(bad), bad).toBe(false);
  });

  it("cleans a technology list", () => {
    expect(parseTechStack("React, node.js,\nReact,  , MongoDB")).toEqual(["React", "node.js", "MongoDB"]);
    expect(parseTechStack(Array.from({ length: 30 }, (_, i) => `t${i}`).join(",")).length).toBe(12);
  });

  it("only allows real https links", () => {
    expect(isSafeHttpsUrl("https://demo.example.com/app")).toBe(true);
    for (const bad of [
      "http://a.com",
      "javascript:alert(1)",
      "//a.com",
      "https://user:pw@a.com",
      "not a url",
      "https://" + "a".repeat(300),
    ]) {
      expect(isSafeHttpsUrl(bad), bad).toBe(false);
    }
  });

  it("builds WhatsApp links from phone numbers", () => {
    expect(whatsappLink("0306 9534618")).toBe("https://wa.me/923069534618");
    expect(whatsappLink("+92 306 9534618")).toBe("https://wa.me/923069534618");
    expect(whatsappLink("123")).toBeNull();
    expect(whatsappLink(null)).toBeNull();
  });

  it("removes control characters from notes", () => {
    expect(cleanText("a\u0000b\u0007c\r\n\r\n\r\n\r\nd")).toBe("abc\n\nd");
  });
});

describe("a buyer's request", () => {
  const good = {
    offerId: OFFER_ID,
    name: "Ali Khan",
    email: "Ali@Example.com ",
    paymentMethod: "jazzcash",
    agree: "on",
  };

  it("accepts a normal request and tidies it", () => {
    const parsed = orderSchema.parse({ ...good, phone: "", transactionRef: "", note: "" });
    expect(parsed.email).toBe("ali@example.com");
    expect(parsed.phone).toBeUndefined();
    expect(parsed.note).toBeUndefined();
  });

  it("explains each problem next to its field", () => {
    const result = orderSchema.safeParse({
      offerId: "x",
      name: "",
      email: "nope",
      paymentMethod: "cash",
      agree: undefined,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const byField = Object.fromEntries(
        result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
      );
      expect(byField.offerId).toBe("Please choose a project.");
      expect(byField.name).toBe("Please enter your name.");
      expect(byField.email).toBe("Please enter a valid email address.");
      expect(byField.paymentMethod).toBe("Please choose how you paid.");
      expect(byField.agree).toBe("Please tick the box to continue.");
    }
  });

  it("keeps markup out of names, so emails can't carry it", () => {
    for (const name of [
      '<a href="https://evil.example">Click</a>',
      "Ali<script>",
      "Ali & Sons",
      "Ali\nKhan",
      "12345",
    ]) {
      expect(orderSchema.safeParse({ ...good, name }).success, name).toBe(false);
    }
    for (const name of ["Ali Khan", "Muhammad Ali-Khan", "Dr. Ayesha", "علی خان", "Zoë"]) {
      expect(orderSchema.safeParse({ ...good, name }).success, name).toBe(true);
    }
  });

  it("refuses unknown fields, so a price or status can't be slipped in", () => {
    expect(orderSchema.safeParse({ ...good, price: "1", status: "approved" }).success).toBe(false);
  });

  it("limits the transaction ID, phone and note", () => {
    expect(orderSchema.safeParse({ ...good, transactionRef: "<b>" }).success).toBe(false);
    expect(orderSchema.safeParse({ ...good, phone: "call me maybe" }).success).toBe(false);
    expect(orderSchema.safeParse({ ...good, note: "x".repeat(501) }).success).toBe(false);
    expect(
      orderSchema.safeParse({ ...good, transactionRef: "TID-12345", phone: "0306 9534618" }).success,
    ).toBe(true);
  });
});

describe("a project for sale", () => {
  const good = {
    title: "Booking App",
    summary: "A complete booking system.",
    price: "15,000",
    status: "active",
  };

  it("accepts a normal project and converts the price and technologies", () => {
    const parsed = offerSchema.parse({
      ...good,
      techStack: "React, Node",
      sortOrder: "3",
      slug: "",
      liveUrl: "",
    });
    expect(parsed.price).toBe(1_500_000);
    expect(parsed.techStack).toEqual(["React", "Node"]);
    expect(parsed.sortOrder).toBe(3);
    expect(parsed.slug).toBeUndefined();
  });

  it("refuses bad prices, links and statuses", () => {
    expect(offerSchema.safeParse({ ...good, price: "free" }).success).toBe(false);
    expect(offerSchema.safeParse({ ...good, liveUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(offerSchema.safeParse({ ...good, status: "everything" }).success).toBe(false);
    expect(offerSchema.safeParse({ ...good, slug: "Bad Slug" }).success).toBe(false);
    expect(offerSchema.safeParse({ ...good, summary: "short" }).success).toBe(false);
  });
});

describe("changing a status", () => {
  it("needs a reason to reject, and only known statuses", () => {
    expect(statusChangeSchema.safeParse({ id: OFFER_ID, to: "approved" }).success).toBe(true);
    expect(statusChangeSchema.safeParse({ id: OFFER_ID, to: "rejected" }).success).toBe(false);
    expect(
      statusChangeSchema.safeParse({ id: OFFER_ID, to: "rejected", note: "No payment found" }).success,
    ).toBe(true);
    expect(statusChangeSchema.safeParse({ id: OFFER_ID, to: "refunded" }).success).toBe(false);
    expect(statusChangeSchema.safeParse({ id: "x", to: "sent" }).success).toBe(false);
  });
});

describe("the staff notification", () => {
  it("exists, belongs to leads, and points to the request without private details", () => {
    expect(NOTIFICATION_KINDS).toContain("source_request");
    expect(KIND_CATEGORY.source_request).toBe("leads");
    const content = buildContent("source_request", { id: OFFER_ID, label: "Booking App · Ali Khan" });
    expect(content.title).toBe("New source code request");
    expect(content.href).toBe(`/admin/source-code/${OFFER_ID}`);
    expect(buildContent("source_request", {}).href).toBe("/admin/source-code");
  });
});
