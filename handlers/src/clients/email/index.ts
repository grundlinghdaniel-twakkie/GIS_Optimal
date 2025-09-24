import { SESClient, SendEmailCommand } from "@aws-sdk/client-ses";
import config from "../../config";
import { SendEmailParams } from "./types";

const awsConfig = {
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID ?? "",
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? "",
  awsRegion: process.env.AWS_REGION ?? "ap-southeast-2",
};

export const createEmailClient = (): {
  send: (params: SendEmailParams) => Promise<string>;
} => {
  if (!awsConfig.awsAccessKeyId) {
    throw new Error("No AWS access key found");
  }

  if (!awsConfig.awsSecretAccessKey) {
    throw new Error("No AWS secret access key found");
  }

  if (!config.emailFrom) {
    throw new Error("No sender email found");
  }

  const client = new SESClient({
    region: awsConfig.awsRegion || "us-east-1",
    credentials: {
      accessKeyId: awsConfig.awsAccessKeyId,
      secretAccessKey: awsConfig.awsSecretAccessKey,
    },
  });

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
