import { Resend } from 'resend';

const fromEmail = process.env.EMAIL_FROM || 'noreply@kashfudduja.org';
export const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');

function getResend(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  return new Resend(apiKey);
}

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail({ to, subject, html, text }: EmailOptions): Promise<boolean> {
  const resend = getResend();
  if (!resend) {
    console.warn(`[Email skipped] RESEND_API_KEY is not configured. Intended recipient: ${to} | Subject: ${subject}`);
    return false;
  }

  try {
    const { error } = await resend.emails.send({
      from: fromEmail,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]*>/g, ''),
    });
    if (error) {
      console.error('Resend API error:', error);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Email send failed:', error);
    return false;
  }
}

export async function sendApplicationConfirmationEmail(
  email: string,
  statusToken: string
): Promise<boolean> {
  const statusLink = `${appUrl}/membership/status?token=${statusToken}`;
  
  return sendEmail({
    to: email,
    subject: 'Membership Application Received - Kashfudduja Welfare Organization',
    html: `
      <h2>Application Received</h2>
      <p>Thank you for applying for membership with Kashfudduja Welfare Organization.</p>
      <p>Your application has been received and is pending review.</p>
      <p>You can check your application status here: <a href="${statusLink}">${statusLink}</a></p>
      <p>Save this link - it's the only way to check your status.</p>
      <p>If you lose this link, you can request a new one on the status page by entering your email.</p>
    `,
  });
}

export async function sendApplicationApprovedEmail(
  email: string,
  name: string,
  setPasswordToken: string
): Promise<boolean> {
  const setPasswordLink = `${appUrl}/set-password/${setPasswordToken}`;

  const sent = await sendEmail({
    to: email,
    subject: 'Membership Approved - Welcome to Kashfudduja Welfare Organization',
    html: `
      <h2>Welcome, ${name}!</h2>
      <p>Your membership application has been approved.</p>
      <p>Please set your password to access your member dashboard: <a href="${setPasswordLink}">${setPasswordLink}</a></p>
      <p>This link expires in 48 hours.</p>
      <p>After setting your password, you can log in at <a href="${appUrl}/login">${appUrl}/login</a></p>
    `,
  });

  if (!sent && process.env.NODE_ENV !== 'production') {
    console.info(`[DEV PASSWORD SETUP LINK] Member (${email}): ${setPasswordLink}`);
  }
  return sent;
}

export async function sendApplicationRejectedEmail(
  email: string,
  name: string,
  reason: string
): Promise<boolean> {
  return sendEmail({
    to: email,
    subject: 'Membership Application Update - Kashfudduja Welfare Organization',
    html: `
      <h2>Application Update</h2>
      <p>Dear ${name},</p>
      <p>We regret to inform you that your membership application was not approved.</p>
      <p>Reason: ${reason}</p>
      <p>You may reapply at any time by submitting a new application.
      </p>
    `,
  });
}

export async function sendPaymentReceiptEmail(
  email: string,
  receiptNumber: string,
  amount: number,
  kind: string,
  pdfUrl: string
): Promise<boolean> {
  return sendEmail({
    to: email,
    subject: `Payment Receipt ${receiptNumber} - Kashfudduja Welfare Organization`,
    html: `
      <h2>Payment Received</h2>
      <p>Thank you for your payment.</p>
      <p><strong>Receipt:</strong> ${receiptNumber}</p>
      <p><strong>Amount:</strong> ${amount.toLocaleString('en-BD', { style: 'currency', currency: 'BDT' })}</p>
      <p><strong>Type:</strong> ${kind}</p>
      <p>Download your receipt: <a href="${pdfUrl}">${pdfUrl}</a></p>
    `,
  });
}

export async function sendMembershipFeeReminderEmail(
  email: string,
  name: string
): Promise<boolean> {
  return sendEmail({
    to: email,
    subject: 'Membership Fee Due - Kashfudduja Welfare Organization',
    html: `
      <h2>Membership Fee Reminder</h2>
      <p>Dear ${name},</p>
      <p>Your membership fee is due. Please log in to your dashboard to make the payment.</p>
      <p><a href="${appUrl}/login">Log in to Dashboard</a></p>
    `,
  });
}

export async function sendInviteEmail(
  email: string,
  setPasswordToken: string,
  role: string
): Promise<boolean> {
  const setPasswordLink = `${appUrl}/set-password/${setPasswordToken}`;

  const sent = await sendEmail({
    to: email,
    subject: `Invitation to join Kashfudduja Welfare Organization as ${role}`,
    html: `
      <h2>Invitation</h2>
      <p>You have been invited to join Kashfudduja Welfare Organization as a ${role}.</p>
      <p>Please set your password to activate your account: <a href="${setPasswordLink}">${setPasswordLink}</a></p>
      <p>This link expires in 48 hours.</p>
    `,
  });

  if (!sent && process.env.NODE_ENV !== 'production') {
    console.info(`[DEV INVITE LINK] ${role} (${email}): ${setPasswordLink}`);
  }
  return sent;
}

export async function sendStatusLinkEmail(
  email: string,
  statusToken: string
): Promise<boolean> {
  const statusLink = `${appUrl}/membership/status?token=${statusToken}`;
  
  return sendEmail({
    to: email,
    subject: 'Your Membership Application Status Link',
    html: `
      <h2>Status Link</h2>
      <p>Here is your application status link: <a href="${statusLink}">${statusLink}</a></p>
      <p>Save this link - it's the only way to check your status.</p>
    `,
  });
}