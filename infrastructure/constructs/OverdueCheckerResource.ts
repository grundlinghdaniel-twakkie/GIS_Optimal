import { Construct } from "constructs";
import { Duration } from "aws-cdk-lib";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as awsLambda from "aws-cdk-lib/aws-lambda";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import path from "path";

interface OverdueCheckerResourceProps {
  stageName: string;
  dynamoTable: dynamodb.Table;
  environment?: Record<string, string>;
}

export class OverdueCheckerResource extends Construct {
  private lambda: NodejsFunction;
  private rule: events.Rule;

  constructor(scope: Construct, id: string, props: OverdueCheckerResourceProps) {
    super(scope, id);

    // Create the overdue checker Lambda function
    this.lambda = new NodejsFunction(this, "overdue-template-checker", {
      entry: path.resolve("..", "handlers/lambdas/checkOverdueTemplates.ts"),
      functionName: `gary-templating-${props.stageName}-overdue-checker`,
      timeout: Duration.minutes(5),
      runtime: awsLambda.Runtime.NODEJS_24_X,
      environment: {
        ...props.environment,
        TABLE_NAME: props.dynamoTable.tableName,
      },
    });

    // Grant DynamoDB permissions to the overdue checker
    props.dynamoTable.grantReadWriteData(this.lambda);

    // Create EventBridge rule to run daily at 9 AM UTC (configurable)
    this.rule = new events.Rule(this, "overdue-check-schedule", {
      schedule: events.Schedule.cron({
        minute: "0",
        hour: "9",    // 9 AM UTC
        day: "*",
        month: "*",
        year: "*",
      }),
      description: "Daily check for overdue templates",
    });

    // Add the Lambda as a target for the scheduled rule
    this.rule.addTarget(new targets.LambdaFunction(this.lambda));
  }

  public getLambda(): NodejsFunction {
    return this.lambda;
  }

  public getRule(): events.Rule {
    return this.rule;
  }
}