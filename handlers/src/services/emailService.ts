import { createEmailClient } from "../clients/email";
import { SendEmailParams } from "../clients/email/types";

export class EmailService {
  private emailClient = createEmailClient();

  async sendTestEmail(): Promise<string> {
    return this.emailClient.send({
      to: ["gbagnall8@gmail.com"],
      from: { name: "Test", email: "hello@craigscounselling.com" },
      subject: "Test Email from Template API",
      html: "<h1>Test Email</h1><p>This is a test email sent from the template API.</p>",
    });
  }

  async sendCustomEmail(params: SendEmailParams): Promise<string> {
    return this.emailClient.send(params);
  }
}

export default new EmailService();
