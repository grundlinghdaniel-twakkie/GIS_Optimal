import { createEmailClient } from "../clients/email";
import { SendEmailParams } from "../clients/email/types";
import config from "../config";

export class EmailService {
  // Lazy: creating the client validates env config, which must not run at
  // module load — the API serves tiles/scoring fine without email set up.
  private _emailClient?: ReturnType<typeof createEmailClient>;

  private get emailClient() {
    this._emailClient ??= createEmailClient();
    return this._emailClient;
  }

  async sendTestEmail(): Promise<string> {
    return this.emailClient.send({
      to: ["gbagnall8@gmail.com"],
      from: { name: "MooMart Test", email: "moomart@craigscounselling.com" },
      subject: "Test Email from MooMart API",
      html: "<h1>Test Email</h1><p>This is a test email sent from the MooMart API.</p>",
    });
  }

  async sendCustomEmail(params: SendEmailParams): Promise<string> {
    return this.emailClient.send(params);
  }

  async sendOrderConfirmation(order: any): Promise<string> {
    const adminEmail = config.emailTo;
    const buyerEmail = order.userEmail;
    const cowName = order.cowName || "Unknown";
    const price = order.price
      ? `$${Number(order.price).toLocaleString()}`
      : "N/A";

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #065f46 0%, #047857 100%); padding: 30px; border-radius: 12px 12px 0 0;">
          <h1 style="color: #ffffff; margin: 0; font-size: 24px;">🐄 MooMart — New Order</h1>
        </div>
        <div style="background: #1a1a1a; padding: 30px; border-radius: 0 0 12px 12px; color: #e5e5e5;">
          <p style="font-size: 16px; margin-top: 0;">A new order has been placed:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
            <tr><td style="padding: 8px 0; color: #a3a3a3;">Order ID</td><td style="padding: 8px 0; text-align: right;"><code style="background: #262626; padding: 2px 8px; border-radius: 4px;">${order.id}</code></td></tr>
            <tr><td style="padding: 8px 0; color: #a3a3a3;">Cow</td><td style="padding: 8px 0; text-align: right; font-weight: 600;">${cowName}</td></tr>
            <tr><td style="padding: 8px 0; color: #a3a3a3;">Price</td><td style="padding: 8px 0; text-align: right; color: #34d399; font-weight: 600;">${price}</td></tr>
            <tr><td style="padding: 8px 0; color: #a3a3a3;">Buyer</td><td style="padding: 8px 0; text-align: right;">${buyerEmail || "N/A"}</td></tr>
            <tr><td style="padding: 8px 0; color: #a3a3a3;">Status</td><td style="padding: 8px 0; text-align: right;"><span style="background: #fbbf24; color: #1a1a1a; padding: 2px 10px; border-radius: 999px; font-size: 12px; font-weight: 600;">${order.status}</span></td></tr>
          </table>
          <p style="color: #737373; font-size: 13px; margin-bottom: 0;">This is an automated message from MooMart.</p>
        </div>
      </div>
    `;

    // Send to admin
    await this.emailClient.send({
      to: [adminEmail],
      from: { name: "MooMart Orders", email: config.emailFrom },
      subject: `New Order: ${cowName} — ${price}`,
      html,
    });

    // Send confirmation to buyer if we have their email
    if (buyerEmail) {
      const buyerHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #065f46 0%, #047857 100%); padding: 30px; border-radius: 12px 12px 0 0;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px;">🐄 MooMart — Order Confirmation</h1>
          </div>
          <div style="background: #1a1a1a; padding: 30px; border-radius: 0 0 12px 12px; color: #e5e5e5;">
            <p style="font-size: 16px; margin-top: 0;">Thank you for your order!</p>
            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
              <tr><td style="padding: 8px 0; color: #a3a3a3;">Order ID</td><td style="padding: 8px 0; text-align: right;"><code style="background: #262626; padding: 2px 8px; border-radius: 4px;">${order.id}</code></td></tr>
              <tr><td style="padding: 8px 0; color: #a3a3a3;">Cow</td><td style="padding: 8px 0; text-align: right; font-weight: 600;">${cowName}</td></tr>
              <tr><td style="padding: 8px 0; color: #a3a3a3;">Price</td><td style="padding: 8px 0; text-align: right; color: #34d399; font-weight: 600;">${price}</td></tr>
              <tr><td style="padding: 8px 0; color: #a3a3a3;">Status</td><td style="padding: 8px 0; text-align: right;"><span style="background: #fbbf24; color: #1a1a1a; padding: 2px 10px; border-radius: 999px; font-size: 12px; font-weight: 600;">${order.status}</span></td></tr>
            </table>
            <p style="color: #737373; font-size: 13px;">We'll notify you when your order status changes. If you have any questions, reply to this email or use our contact page.</p>
          </div>
        </div>
      `;
      await this.emailClient.send({
        to: [buyerEmail],
        from: { name: "MooMart", email: config.emailFrom },
        subject: `Order Confirmed: ${cowName}`,
        html: buyerHtml,
      });
    }

    return order.id;
  }

  async sendContactEmail(params: {
    name: string;
    email: string;
    message: string;
  }): Promise<string> {
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #065f46 0%, #047857 100%); padding: 30px; border-radius: 12px 12px 0 0;">
          <h1 style="color: #ffffff; margin: 0; font-size: 24px;">📩 MooMart — Contact Form</h1>
        </div>
        <div style="background: #1a1a1a; padding: 30px; border-radius: 0 0 12px 12px; color: #e5e5e5;">
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
            <tr><td style="padding: 8px 0; color: #a3a3a3;">Name</td><td style="padding: 8px 0; text-align: right;">${params.name}</td></tr>
            <tr><td style="padding: 8px 0; color: #a3a3a3;">Email</td><td style="padding: 8px 0; text-align: right;">${params.email}</td></tr>
          </table>
          <div style="background: #262626; padding: 16px; border-radius: 8px; margin-top: 12px;">
            <p style="margin: 0; white-space: pre-wrap;">${params.message}</p>
          </div>
        </div>
      </div>
    `;

    return this.emailClient.send({
      to: [config.emailTo],
      from: { name: "MooMart Contact", email: config.emailFrom },
      subject: `Contact from ${params.name}`,
      html,
    });
  }
}

export default new EmailService();
