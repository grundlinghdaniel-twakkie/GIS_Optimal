import { FastifyInstance } from "fastify";
import config from "../config";

const apiInfo = {
  name: "API",
  stage: config.stage,
};

const info = async function (fastify: FastifyInstance) {
  fastify.get(
    "/",
    {
      schema: {
        tags: ["info"],
        description: "Get API information",
        response: {
          200: {
            description: "API information",
            type: "object",
            properties: {
              name: { type: "string" },
              version: { type: "string" },
            },
          },
        },
      },
    },
    async () => apiInfo
  );
};

export default info;
