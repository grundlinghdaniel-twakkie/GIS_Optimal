import { App } from "aws-cdk-lib";
import { MyStackProps } from "./stack";

export enum AwsEnvironment {
  Production = "prod",
}

const invoiceStackPropsDict: Record<AwsEnvironment, MyStackProps> = {
  [AwsEnvironment.Production]: {
    stageName: "prod", //zonename
    siteName: "craigscounselling.com", // sitename
    domainName: "craigscounselling.com",
    // I had to create a route first to an existing apigateway to prove my domain was mine when getting the certificate
    certificateArn:
      "arn:aws:acm:us-east-1:447259991240:certificate/5eb6386c-35e7-41d1-8d45-ba65e75dfb19",
    env: {
      account: "447259991240",
      region: "ap-southeast-2",
    },
  },
};

const getInvoiceProps = (app: App) => {
  const account =
    (app.node.tryGetContext("accountId") as string) ?? process.env.ACCOUNT_ID;
  const region =
    (app.node.tryGetContext("region") as string) ?? "ap-southeast-2";
  const stage =
    (app.node.tryGetContext("stage") as string) ??
    process.env.DEFAULT_STAGE ??
    "prod";

  const config = invoiceStackPropsDict[stage as AwsEnvironment];

  const stackName = `Invoice-${config.stageName}`;
  return {
    stackName,
    env: { account, region },
    ...config,
  };
};

export default getInvoiceProps;
