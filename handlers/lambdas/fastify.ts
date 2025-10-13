import awsLambdaFastify from "@fastify/aws-lambda";
import { Handler } from "aws-lambda";
import app from "../src/";

// Type assertion needed due to custom Pino logger configuration
// The runtime functionality is compatible despite TypeScript type mismatch
const proxy = awsLambdaFastify(
  app as unknown as Parameters<typeof awsLambdaFastify>[0]
);

export const handler: Handler = async (event, context) => proxy(event, context);
