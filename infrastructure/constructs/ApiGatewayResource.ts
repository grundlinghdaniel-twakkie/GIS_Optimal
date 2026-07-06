import { Construct } from "constructs";
import { aws_apigateway, Duration } from "aws-cdk-lib";
import { HttpMethod } from "aws-cdk-lib/aws-events";
import {
  NodejsFunction,
  NodejsFunctionProps,
} from "aws-cdk-lib/aws-lambda-nodejs";
import * as awsLambda from "aws-cdk-lib/aws-lambda";
import * as iam from "aws-cdk-lib/aws-iam";
import * as path from "path";
import { aws_dynamodb as dynamodb } from "aws-cdk-lib";

export interface ApiGatewayResourceProps {
  stageName: string;
  dynamoTable: dynamodb.Table;
  region: string;
  account: string;
  siteName: string;
}

export class ApiGatewayResource extends Construct {
  public readonly apiGateway: aws_apigateway.RestApi;
  public readonly apiGatewayUrl: string;
  private readonly stageName: string;
  private readonly table: dynamodb.Table;
  private readonly region: string;
  private readonly account: string;

  constructor(scope: Construct, id: string, props: ApiGatewayResourceProps) {
    super(scope, id);
    this.stageName = props.stageName;
    this.table = props.dynamoTable;
    this.region = props.region;
    this.account = props.account;

    this.apiGateway = new aws_apigateway.RestApi(this, "rest-api", {
      restApiName: `spatial-cartolith-${props.stageName}`,
      cloudWatchRole: false,
      deployOptions: { stageName: props.stageName },
      defaultCorsPreflightOptions: {
        // allowOrigins: aws_apigateway.Cors.ALL_ORIGINS,
        allowOrigins: [
          'http://localhost:5173',
          'http://localhost:5174',
          'http://localhost:5175',
          'https://' + props.siteName,
          'https://*.cloudfront.net'
        ],
        allowCredentials: true,
        allowMethods: [HttpMethod.GET, HttpMethod.POST, HttpMethod.PUT, HttpMethod.OPTIONS, HttpMethod.PATCH, HttpMethod.DELETE],
      },
    });

    this.apiGatewayUrl = `${this.apiGateway.restApiId}.execute-api.${this.region}.amazonaws.com`;
  }

  addRoute(
    route: string,
    functionProps: NodejsFunctionProps,
    grantTableRead = true,
    grantTableWrite = true,
    isProxy = false,
    method = HttpMethod.GET
  ): string {
    const nodeJSFunctionProps = functionProps;
    const functionName = `${this.node.path.replace(/\//g, "-")}-${
      nodeJSFunctionProps.functionName
    }`;

    const lambda = new NodejsFunction(this, functionName, {
      ...nodeJSFunctionProps,
      functionName,
      timeout: Duration.seconds(30),
      runtime: nodeJSFunctionProps.runtime ?? awsLambda.Runtime.NODEJS_24_X,
      environment: {
        ...nodeJSFunctionProps.environment,
        STAGE: this.stageName,
      },
    });

    // allow lambda to access ssm
    lambda.addToRolePolicy(
      new iam.PolicyStatement({
      actions: ["ssm:GetParameter*"],
      resources: [
        `arn:aws:ssm:${this.region || "ap-southeast-2"}:${this.account}:parameter/*`,
      ],
      })
    );

    // allow lambda to send emails via SES
    lambda.addToRolePolicy(
      new iam.PolicyStatement({
      actions: ["ses:SendEmail", "ses:SendRawEmail"],
      resources: ["*"],
      })
    );

    if (grantTableRead) {
      this.table.grantReadData(lambda);
      lambda.addEnvironment("TABLE_NAME", this.table.tableName);
    }

    if (grantTableWrite) {
      this.table.grantWriteData(lambda);
      lambda.addEnvironment("TABLE_NAME", this.table.tableName);
    }

    if (isProxy) {
      // Proxy integration for routes like /api/{proxy+}
      // Use resourceForPath to reuse existing resources if they exist
      const resource = this.apiGateway.root.resourceForPath(route);
      const proxyResource = resource.addResource("{proxy+}");
      
      // Add ANY method to handle all HTTP methods on proxy paths
      proxyResource.addMethod(
        "ANY",
        new aws_apigateway.LambdaIntegration(lambda, { proxy: true })
      );

      // Also add root endpoint
      resource.addMethod(
        "ANY",
        new aws_apigateway.LambdaIntegration(lambda, { proxy: true })
      );
    } else {
      // Standard integration for specific routes
      const resource = this.apiGateway.root.resourceForPath(route);
      if (!method) {
        throw new Error("method parameter is required for non-proxy routes");
      }
      resource.addMethod(method, new aws_apigateway.LambdaIntegration(lambda));
    }

    return "https://" + path.join(this.apiGatewayUrl, this.stageName, route);
  }
}
