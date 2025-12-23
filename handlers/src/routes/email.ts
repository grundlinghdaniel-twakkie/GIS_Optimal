import { FastifyInstance } from "fastify";
import emailController from "../controllers/emailController";

const email = async function (fastify: FastifyInstance) {
  // Test route - sends email to gbagnall8@gmail.com
  // curl -X POST http://127.0.0.1:3000/email/test
  // Test route - sends email to gbagnall8@gmail.com
  fastify.post(
    "/email/test",
    {
      schema: {
        tags: ["email"],
        description: "Send a test email to gbagnall8@gmail.com",
        response: {
          200: {
            description: "Email sent successfully",
            type: "object",
            properties: {
              success: { type: "boolean" },
              messageId: { type: "string" },
            },
          },
          500: {
            description: "Error sending email",
            type: "object",
            properties: {
              success: { type: "boolean" },
              error: { type: "string" },
            },
          },
        },
      },
    },
    emailController.sendTestEmail.bind(emailController)
  );

  // curl -X POST http://127.0.0.1:3000/email/send \
  //   -H "Content-Type: application/json" \
  //   -d '{"to":["recipient@example.com"],"subject":"Test Subject","html":"<h1>Hello</h1>","text":"Hello"}'
  // Dynamic route - sends email to specified recipient(s) with custom content
  fastify.post(
    "/email/send",
    {
      schema: {
        tags: ["email"],
        description: "Send a custom email to specified recipient(s)",
        body: {
          type: "object",
          required: ["to", "subject", "html"],
          properties: {
            to: {
              type: "array",
              items: { type: "string" },
              description: "Array of recipient email addresses",
            },
            subject: { type: "string", description: "Email subject" },
            html: { type: "string", description: "HTML email content" },
            text: {
              type: "string",
              description: "Plain text email content (optional)",
            },
            from: {
              type: "object",
              properties: {
                name: { type: "string" },
                email: { type: "string" },
              },
              description:
                "Sender details (optional, uses default if not provided)",
            },
          },
        },
        response: {
          200: {
            description: "Email sent successfully",
            type: "object",
            properties: {
              success: { type: "boolean" },
              messageId: { type: "string" },
            },
          },
          400: {
            description: "Invalid request",
            type: "object",
            properties: {
              success: { type: "boolean" },
              error: { type: "string" },
            },
          },
          500: {
            description: "Error sending email",
            type: "object",
            properties: {
              success: { type: "boolean" },
              error: { type: "string" },
            },
          },
        },
      },
    },
    emailController.sendCustomEmail.bind(emailController)
  );
};

export default email;
