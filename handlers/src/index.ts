import Fastify from "fastify";
import config from "./config";
import cors from "@fastify/cors";
import info from "./routes/info";
import email from "./routes/email";
import contact from "./routes/contact";
import tiles from "./routes/tiles";
import sites from "./routes/sites";
import { API_PATHS } from "./config";

const app = Fastify({
  requestIdHeader: "X-Request-Id",
});
app.register(cors, {
  origin: true, // Allow all origins in development
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
});

// Register routes with /api prefix for Lambda deployment
// For local development, routes are at root level
const prefix = config.isLambda ? "/api" : "";

app.register(info, { prefix });
app.register(email, { prefix });
app.register(contact, { prefix: `${prefix}/contact` });
app.register(tiles, { prefix: `${prefix}${API_PATHS.tiles}` });
app.register(sites, { prefix: `${prefix}${API_PATHS.sites}` });

if (!config.isLambda) {
  console.log("Starting Fastify server in non-Lambda mode...");
  app.listen({ port: 3000, host: "0.0.0.0" }, (err, address) => {
    if (err) {
      console.error("Error starting server:", err);
      app.log.error(err);
      process.exit(1);
    }
    console.log(`Server listening at ${address}`);
  });
}

export default app;
