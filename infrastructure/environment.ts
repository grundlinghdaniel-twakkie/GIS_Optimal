import { App } from "aws-cdk-lib";
import { MyStackProps } from "./stack";

type StackConfig = Omit<MyStackProps, "certificate">;

export enum AwsEnvironment {
  Production = "prod",
}

const templateStackPropsDict: Record<AwsEnvironment, StackConfig> = {
  [AwsEnvironment.Production]: {
    stageName: "prod",
    // TODO: set real domain before any AWS deploy (needs a Route53 hosted zone)
    siteName: "app.spatial-cartolith.example.com", // sitename
    domainName: "spatial-cartolith.example.com", //zonename
    env: {
      account: "447259991240",
      region: "ap-southeast-2",
    },
  },
};

const getTemplateProps = (app: App) => {
  const account =
    (app.node.tryGetContext("accountId") as string) ?? process.env.ACCOUNT_ID;
  const region =
    (app.node.tryGetContext("region") as string) ?? "ap-southeast-2";
  const stage =
    (app.node.tryGetContext("stage") as string) ??
    process.env.DEFAULT_STAGE ??
    "prod";

  const config = templateStackPropsDict[stage as AwsEnvironment];

  const stackName = `Cartolith-${config.stageName}`;
  return {
    stackName,
    env: { account, region },
    ...config,
  };
};

export default getTemplateProps;
