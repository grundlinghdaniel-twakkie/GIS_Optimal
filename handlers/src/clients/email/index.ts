import { SESClient, SendEmailCommand, SESClientConfig } from "@aws-sdk/client-ses";
import config from "../../config";
import { SendEmailParams } from "./types";

const awsRegion = process.env.AWS_REGION ?? "ap-southeast-2";

export const createEmailClient = (): {
  send: (params: SendEmailParams) => Promise<string>;
} => {
  if (!config.emailFrom) {
    throw new Error("No sender email found");
  }

  // In Lambda, credentials are automatically provided by the execution role
  // For local development, use environment variables
  const clientConfig: SESClientConfig = {
    region: awsRegion,
  };

  // Only add explicit credentials if running locally (not in Lambda)
  if (!config.isLambda) {
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

    if (!accessKeyId || !secretAccessKey) {
      throw new Error("AWS credentials not found in environment variables for local development");
    }

    clientConfig.credentials = {
      accessKeyId,
      secretAccessKey,
    };
  }

  const client = new SESClient(clientConfig);

  return {
    send: async (params: SendEmailParams): Promise<string> => {
      const from =  params.from?.email || config.emailFrom;
      const to = Array.isArray(params.to) ? params.to : [params.to];

      const command = new SendEmailCommand({
        Source: from,
        Destination: {
          ToAddresses: to.map((t: string | { email: string }) =>
            typeof t === "string" ? t : t.email
          ),
        },
        Message: {
          Subject: { Data: params.subject },
          Body: {
            Text: params.text ? { Data: params.text } : undefined,
            Html: params.html ? { Data: params.html } : undefined,
          },
        },
      });

      try {
        const response = await client.send(command);
        console.log("send_email_success Email successfully sent", {
          to: params.to,
          from: params.from,
          subject: params.subject,
          response,
        });
        return response.MessageId ?? "";
      } catch (error) {
        console.log("send_email_error sending email", {
          to: params.to,
          from: params.from,
          subject: params.subject,
          error: JSON.stringify(error),
        });
        return "";
      }
    },
  };
};
