const config = {
  stage: process.env.STAGE ?? "dev",
  emailFrom: process.env.EMAIL_FROM ?? "hello@craigscounselling.com",
  emailTo: process.env.EMAIL_TO ?? "gbagnall8@gmail.com",
  isLambda: !!process.env.LAMBDA_TASK_ROOT,
};

export default config;
