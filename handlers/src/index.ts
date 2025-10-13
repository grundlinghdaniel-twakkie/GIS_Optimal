import Fastify from "fastify";
import config from "./config";
import cors from "@fastify/cors";
import info from "./routes/info";

const app = Fastify({
  requestIdHeader: "X-Request-Id",
});
app.register(cors, {
  origin: true, // Allow all origins in development
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
});

app.register(info);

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
