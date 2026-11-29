import { siteConfig } from "@/config/site";
import { SUPPORT_WHATSAPP_URL } from "@/config/payments";
export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout({
  heading,
  intro,
  actionLabel,
  url,
  footnote,
}: {
  heading: string;
  intro: string;
  actionLabel: string;
  url: string;
  footnote: string;
}): string {
  return `<!doctype html>
<html lang="en"><body style="margin:0;background:#f3efe7;font-family:Roboto,Arial,sans-serif;color:#121310;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" style="max-width:520px;background:#fbf9f5;border:1px solid #d8cfbf;border-radius:12px;" cellpadding="0" cellspacing="0"><tr><td style="padding:32px;">
<p style="margin:0 0 24px;font-size:15px;font-weight:700;">${escapeHtml(siteConfig.name)}</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;">${escapeHtml(heading)}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#3b3a33;">${escapeHtml(intro)}</p>
<p style="margin:0 0 24px;"><a href="${escapeHtml(url)}" style="display:inline-block;background:#121310;color:#fbf9f5;text-decoration:none;font-size:15px;font-weight:500;padding:12px 20px;border-radius:8px;">${escapeHtml(actionLabel)}</a></p>
<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#6a655b;">If the button doesn't work, copy this link into your browser:<br><span style="word-break:break-all;">${escapeHtml(url)}</span></p>
<p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:#6a655b;">${escapeHtml(footnote)}</p>
</td></tr></table></td></tr></table></body></html>`;
}

export function verificationEmail({ name, url }: { name: string; url: string }): EmailContent {
  const intro = `Hi ${name}, confirm this email address to finish setting up your ${siteConfig.name} account.`;
  const footnote = "This link expires in 1 hour. If you didn't expect this email, you can ignore it.";
  return {
    subject: `Confirm your email for ${siteConfig.name}`,
    html: layout({ heading: "Confirm your email", intro, actionLabel: "Confirm email", url, footnote }),
    text: `${intro}\n\n${url}\n\n${footnote}`,
  };
}

export function passwordResetEmail({ name, url }: { name: string; url: string }): EmailContent {
  const intro = `Hi ${name}, we received a request to reset your ${siteConfig.name} password.`;
  const footnote =
    "This link expires in 1 hour. If you didn't request a reset, ignore this email: your password stays the same.";
  return {
    subject: `Reset your ${siteConfig.name} password`,
    html: layout({
      heading: "Reset your password",
      intro,
      actionLabel: "Choose a new password",
      url,
      footnote,
    }),
    text: `${intro}\n\n${url}\n\n${footnote}`,
  };
}

export function invitationEmail({
  roleLabel,
  url,
  inviterName,
}: {
  roleLabel: string;
  url: string;
  inviterName: string;
}): EmailContent {
  const intro = `${inviterName} invited you to join ${siteConfig.name} as ${roleLabel}. Accept the invitation to choose your password and finish setting up your account.`;
  const footnote =
    "This invitation link works once and expires in 7 days. If you weren't expecting it, you can ignore this email.";
  return {
    subject: `You're invited to ${siteConfig.name}`,
    html: layout({ heading: "You're invited", intro, actionLabel: "Accept invitation", url, footnote }),
    text: `${intro}\n\n${url}\n\n${footnote}`,
  };
}

export function proposalSentEmail({
  organizationName,
  title,
  url,
  expiresOn,
}: {
  organizationName: string;
  title: string;
  url: string;
  expiresOn: string;
}): EmailContent {
  const intro = `${siteConfig.name} has sent a proposal for ${organizationName}: "${title}". Sign in to your client portal to read it and respond.`;
  const footnote = `This proposal is open until ${expiresOn}. If you weren't expecting it, please contact us.`;
  return {
    subject: `New proposal from ${siteConfig.name}: ${title}`,
    html: layout({ heading: "A new proposal is ready", intro, actionLabel: "View proposal", url, footnote }),
    text: `${intro}\n\n${url}\n\n${footnote}`,
  };
}

/** The email for ANY notification. It only says that something new is waiting: no names, titles of work or files. */
export function notificationEmail({ title, url }: { title: string; url: string }): EmailContent {
  const intro = "You have a new update. Sign in to read the details.";
  const footnote =
    "You're receiving this because of your notification settings. You can change them any time on your Notifications page.";
  return {
    subject: `${title} · ${siteConfig.name}`,
    html: layout({ heading: title, intro, actionLabel: "Open", url, footnote }),
    text: `${title}\n\n${intro}\n\n${url}\n\n${footnote}`,
  };
}

/** Emails to a source code buyer. The name can only contain letters, so nothing here can be abused as markup. */
export function sourceRequestEmail(
  kind: "received" | "approved" | "rejected",
  details: {
    name: string;
    reference: string;
    projectTitle: string;
    showcaseUrl: string;
    whatsappUrl: string;
  },
): EmailContent {
  const { name, reference, projectTitle } = details;
  const footnote = "If you didn't make this request, you can ignore this email.";

  if (kind === "received") {
    const intro = `Hi ${name}, thank you for your request for the source code of ${projectTitle}. We check each payment by hand and will email you once it is confirmed. Your reference is ${reference}.`;
    return {
      subject: `We received your request ${reference} · ${siteConfig.name}`,
      html: layout({
        heading: "We received your request",
        intro,
        actionLabel: "See more projects",
        url: details.showcaseUrl,
        footnote,
      }),
      text: `We received your request\n\n${intro}\n\n${details.showcaseUrl}\n\n${footnote}`,
    };
  }
  if (kind === "approved") {
    const intro = `Hi ${name}, we have confirmed your payment for ${projectTitle} (reference ${reference}). We will email the source code to this address shortly.`;
    return {
      subject: `Payment confirmed ${reference} · ${siteConfig.name}`,
      html: layout({
        heading: "Payment confirmed",
        intro,
        actionLabel: "Message us on WhatsApp",
        url: details.whatsappUrl,
        footnote,
      }),
      text: `Payment confirmed\n\n${intro}\n\n${details.whatsappUrl}\n\n${footnote}`,
    };
  }
  const intro = `Hi ${name}, we could not confirm your payment for ${projectTitle} (reference ${reference}). If you have paid, please message us on WhatsApp with your payment screenshot and this reference so we can sort it out.`;
  return {
    subject: `About your request ${reference} · ${siteConfig.name}`,
    html: layout({
      heading: "We couldn't confirm your payment",
      intro,
      actionLabel: "Message us on WhatsApp",
      url: details.whatsappUrl,
      footnote,
    }),
    text: `We couldn't confirm your payment\n\n${intro}\n\n${details.whatsappUrl}\n\n${footnote}`,
  };
}
