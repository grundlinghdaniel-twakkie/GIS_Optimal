import "dotenv/config";
import config from "../src/config/index";
import { SendEmailParams } from "../src/clients/email/types";
import { createEmailClient } from "../src/clients/email/index";
import { APIGatewayProxyHandlerV2, APIGatewayProxyResult } from "aws-lambda";

const getTemplateEmailParams = (): SendEmailParams => {
  return {
    to: [config.emailTo],
    from: { name: "Craig's", email: config.emailFrom },
    subject: "Test Template Email",
    html: `
      <h1> Test</h1>
      <p>If you receive this, the email system is working correctly.</p>
    `,
  };
};

export const handler: APIGatewayProxyHandlerV2<APIGatewayProxyResult> = async (
  event
) => {
  console.log("Event", { event });

  const emailClient = createEmailClient();
  await emailClient.send(getTemplateEmailParams());

  return new Promise<APIGatewayProxyResult>((resolve) =>
    resolve({
      statusCode: 200,
      body: JSON.stringify({ body: "Hello World" }),
    })
  );
};
