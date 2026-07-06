import { FastifyRequest, FastifyReply } from "fastify";
import emailService from "../services/emailService";

interface SendEmailBody {
  to: string[];
  subject: string;
  html: string;
  text?: string;
  from?: { name: string; email: string };
}

export class EmailController {
  async sendTestEmail(_request: FastifyRequest, reply: FastifyReply) {
    try {
      const messageId = await emailService.sendTestEmail();
      return { success: true, messageId };
    } catch (error) {
      reply.status(500);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async sendCustomEmail(
    request: FastifyRequest<{ Body: SendEmailBody }>,
    reply: FastifyReply
  ) {
    try {
      const { to, subject, html, text, from } = request.body;

      if (!to || to.length === 0) {
        reply.status(400);
        return { success: false, error: "At least one recipient is required" };
      }

      const messageId = await emailService.sendCustomEmail({
        to,
        from: from || { name: "Spatial Cartolith API", email: "noreply@example.com" },
        subject,
        html,
        text,
      });

      return { success: true, messageId };
    } catch (error) {
      reply.status(500);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }
}

export default new EmailController();
