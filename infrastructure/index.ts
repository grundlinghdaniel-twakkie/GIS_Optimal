import { MyStack, CertificateStack } from "./stack";
import { App } from "aws-cdk-lib";
import getStackProps from "./environment";

const app = new App();

const templateProps = getStackProps(app);

const certStack = new CertificateStack(app, `Certificate-${templateProps.stageName}`, {
  domainName: templateProps.domainName,
  siteName: templateProps.siteName,
  env: { account: templateProps.env?.account, region: "us-east-1" },
  crossRegionReferences: true,
});

new MyStack(app, templateProps.stackName, {
  ...templateProps,
  certificate: certStack.certificate,
  crossRegionReferences: true,
});
