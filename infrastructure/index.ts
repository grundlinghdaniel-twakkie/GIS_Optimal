import { MyStack } from "./stack";
import { App } from "aws-cdk-lib";
import getStackProps from "./environment";

const app = new App();

const templateProps = getStackProps(app);

new MyStack(app, templateProps.stackName, templateProps);
