import dotenv from "dotenv";
import path from "path";

// Load .env from parent directory
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const config = {
  stage: process.env.STAGE ?? "dev",
  emailFrom: process.env.EMAIL_FROM ?? "hello@craigscounselling.com",
  emailTo: process.env.EMAIL_TO ?? "gbagnall8@gmail.com",
  isLambda: !!process.env.LAMBDA_TASK_ROOT,
};

export default config;
