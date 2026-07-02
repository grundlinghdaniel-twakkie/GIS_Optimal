import { App } from "aws-cdk-lib";
import { MyStackProps } from "./stack";

type StackConfig = Omit<MyStackProps, "certificate">;

export enum AwsEnvironment {
  Production = "prod",
}

const templateStackPropsDict: Record<AwsEnvironment, StackConfig> = {
  [AwsEnvironment.Production]: {
    stageName: "prod",
    siteName: "test.craigscounselling.com", // sitename
    domainName: "craigscounselling.com", //zonename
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

  const stackName = `Template-${config.stageName}`;
  return {
    stackName,
    env: { account, region },
    ...config,
  };
};

export default getTemplateProps;
