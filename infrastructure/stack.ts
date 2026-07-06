import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as route53 from "aws-cdk-lib/aws-route53";
import { DistributionResource } from "./constructs/DistributionResource";
import { DynamoDBResource } from "./constructs/DynamoDBResource";
import FrontEndBucketResource from "./constructs/FrontEndBucketResource";
import { ApiGatewayResource } from "./constructs/ApiGatewayResource";
import * as s3deploy from "aws-cdk-lib/aws-s3-deployment";
import * as ssm from "aws-cdk-lib/aws-ssm";
import { HttpMethod } from "aws-cdk-lib/aws-events";
import path from "path";

export interface CertificateStackProps extends cdk.StackProps {
  domainName: string;
  siteName: string;
}

export class CertificateStack extends cdk.Stack {
  public readonly certificate: acm.Certificate;

  constructor(scope: Construct, id: string, props: CertificateStackProps) {
    super(scope, id, props);
    const { domainName, siteName } = props;

    const hostedZone = route53.HostedZone.fromLookup(this, "HostedZone", {
      domainName,
    });

    this.certificate = new acm.Certificate(this, "Certificate", {
      domainName: siteName,
      validation: acm.CertificateValidation.fromDns(hostedZone),
    });
  }
}

export interface MyStackProps extends cdk.StackProps {
  stageName: string;
  domainName: string; // zone name
  siteName: string;
  certificate: acm.ICertificate;
}

export class MyStack extends cdk.Stack {
  private dynamoDBResource: DynamoDBResource;
  public apiGatewayResource: ApiGatewayResource;
  private distribution: DistributionResource;
  private frontend: FrontEndBucketResource;
  private stageName: string;

  constructor(scope: Construct, id: string, props: MyStackProps) {
    super(scope, id, props);
    const { stageName, domainName, siteName, certificate } = props;
    this.stageName = stageName;

    this.dynamoDBResource = new DynamoDBResource(this, "dynamodb-resource", {
      stageName: stageName,
      region: this.region,
    });

    // Api Gateway construct
    this.apiGatewayResource = new ApiGatewayResource(
      this,
      "api-gateway-resource",
      {
        stageName,
        dynamoTable: this.dynamoDBResource.table,
        region: this.region,
        account: this.account,
        siteName,
      }
    );

    this.frontend = new FrontEndBucketResource(this, {
      name: `spatial-cartolith-frontend-bucket-${this.region}-${stageName}`,
    });

    this.distribution = new DistributionResource(this, {
      name: "spatial-cartolith-cloudfront",
      account: this.account,
      stageName,
      domainName,
      apiUrl: this.apiGatewayResource.apiGatewayUrl,
      siteName,
      apiGateway: this.apiGatewayResource.apiGateway,
      frontEndBucket: this.frontend.getS3Bucket(),
      certificate,
    });

    new s3deploy.BucketDeployment(this, "website-deployment", {
      distribution: this.distribution.getDistribution(),
      sources: [s3deploy.Source.asset(path.resolve("..", "web/dist"))],
      prune: false,
      destinationBucket: this.frontend.getS3Bucket(),
    });

    // Routes

    const clerkSecretKey = ssm.StringParameter.valueForStringParameter(
      this,
      "/clerk/secretkey"
    );

    const environment = {
      EMAIL_TO: process.env.EMAIL_TO ?? "",
      EMAIL_FROM: process.env.EMAIL_FROM ?? "",
      CLERK_SECRET_KEY: clerkSecretKey,
      STAGE: this.stageName,
      // Hosted PostGIS (Neon pooled URL — DECISIONS.md D-005). Set at deploy
      // time; empty means tile/scoring routes degrade per D-006.
      DATABASE_URL: process.env.DATABASE_URL ?? "",
    };

    // new OverdueCheckerResource(this, "overdue-checker-resource", {
    //   stageName: stageName,
    //   dynamoTable: this.dynamoDBResource.table,
    //   environment: {
    //     TABLE_NAME: this.dynamoDBResource.table.tableName,
    //     ...environment,
    //   },
    // });

    // TEMPLATE USER DECIDE IF YOU NEED FASTIFY, use the hello example and keep adding lambdas as needed or go with fastify for everything, if you go that route remove the hello example and remove the addRoute function and just have fastify handle all routes

    // Add Fastify proxy for all /api/* routes with ANY method
    this.apiGatewayResource.addRoute(
      "/api",
      {
        entry: path.resolve("..", "handlers/lambdas/fastify.ts"),
        functionName: "fastify",
        environment,
      },
      true, // grantTableRead
      true, // grantTableWrite
      true // isProxy
    );

    // Keep the hello endpoint for testing at /hello
    this.apiGatewayResource.addRoute(
      "/hello",
      {
        entry: path.resolve("..", "handlers/lambdas/hello.ts"),
        functionName: "test",
        environment,
      },
      true,
      true,
      false,
      HttpMethod.GET
    );

    // Basic stack outputs
    new cdk.CfnOutput(this, "ApiGatewayRestApiId", {
      value: this.apiGatewayResource.apiGateway.restApiId,
    });
    new cdk.CfnOutput(this, "ApiEndpointUrl", {
      value: `https://${this.apiGatewayResource.apiGatewayUrl}/${this.stageName}`,
    });
    new cdk.CfnOutput(this, "CloudFrontDomainName", {
      value: this.distribution.getDistribution().distributionDomainName,
    });
    new cdk.CfnOutput(this, "CloudFrontDistributionId", {
      value: this.distribution.getDistribution().distributionId,
    });
    new cdk.CfnOutput(this, "DynamoTableName", {
      value: this.dynamoDBResource.table.tableName,
    });
    new cdk.CfnOutput(this, "StageName", { value: this.stageName });
  }
}
