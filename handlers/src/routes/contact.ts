import { FastifyInstance } from "fastify";
import emailService from "../services/emailService";

export default async function contactRoutes(fastify: FastifyInstance) {
  fastify.post<{
    Body: { name: string; email: string; message: string };
  }>("/", async (request, reply) => {
    try {
      const { name, email, message } = request.body;

      if (!name || !email || !message) {
        return reply
          .status(400)
          .send({ error: "Name, email, and message are required" });
      }

      await emailService.sendContactEmail({ name, email, message });
      return { success: true, message: "Message sent successfully" };
    } catch (e: any) {
      fastify.log.error(e);
      return reply.status(500).send({ error: "Failed to send message" });
    }
  });
}
