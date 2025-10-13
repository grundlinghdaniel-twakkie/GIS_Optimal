import Fastify from "fastify";
import swagger from "./plugins/swagger";
import config from "./config";
import cors from "@fastify/cors";
import info from "./routes/info";

const app = Fastify({
  requestIdHeader: "X-Request-Id",
})
app.register(cors, {
  origin: true, // Allow all origins in development
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
});

app.register(swagger);

app.register(info);

export default app;