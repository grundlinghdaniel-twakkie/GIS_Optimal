import {
  aws_apigateway,
  aws_s3,
  Duration,
  aws_cloudfront_origins as origins,
} from "aws-cdk-lib";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import { Construct } from "constructs";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as certificatemanager from "aws-cdk-lib/aws-certificatemanager";
import * as r53T from "aws-cdk-lib/aws-route53-targets";

interface DistributionResourceProps {
  name: string;
  stageName: string;
  account: string;
  apiUrl: string;
  domainName: string;
  siteName: string;
  frontEndBucket: aws_s3.Bucket;
  certificateArn: string;
  apiGateway: aws_apigateway.RestApi;
}

/**
 * Cloudfront Distribution with default behaviour set to S3 origin.
 */
export class DistributionResource extends Construct {
  private distribution: cloudfront.Distribution;
  constructor(scope: Construct, props: DistributionResourceProps) {
    super(scope, props.name);

    const apiOrigin = new origins.RestApiOrigin(props.apiGateway, {
      originPath: `/${props.stageName}`,
    });

    const hostedZone = route53.HostedZone.fromLookup(this, "HostedZone", {
      domainName: props.domainName,
    });

    // Create certificate
    // const certificate = new certificatemanager.Certificate(
    //   this,
    //   "ApiCertificate",
    //   {
    //     domainName: props.siteName,
    //     validation:
    //       certificatemanager.CertificateValidation.fromDns(hostedZone),
    //   }
    // );
    // use cert created manually in us-east-1
    const certificate = certificatemanager.Certificate.fromCertificateArn(
      this,
      `${props.name}-cert`,
      props.certificateArn
    );

    this.distribution = new cloudfront.Distribution(
      this,
      `${props.name}-distribution`,
      {
        comment: `Gary-template-${props.stageName}`,
        defaultRootObject: "index.html",
        httpVersion: cloudfront.HttpVersion.HTTP2,
        defaultBehavior: {
          origin: new origins.S3Origin(props.frontEndBucket, {
            originAccessIdentity: new cloudfront.OriginAccessIdentity(
              this,
              "GaryTemplateOAI"
            ),
          }),
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
          viewerProtocolPolicy:
            cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
          cachedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
        },
        errorResponses: [
          {
            httpStatus: 404,
            responseHttpStatus: 200,
            responsePagePath: "/index.html",
            ttl: Duration.seconds(0),
          },
          {
            httpStatus: 403,
            responseHttpStatus: 200,
            responsePagePath: "/index.html",
            ttl: Duration.seconds(0),
          },
        ],
        additionalBehaviors: {
          "/api/*": {
            origin: apiOrigin,
            viewerProtocolPolicy:
              cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
            allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
            cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
            originRequestPolicy:
              cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
            responseHeadersPolicy:
              cloudfront.ResponseHeadersPolicy
                .CORS_ALLOW_ALL_ORIGINS_WITH_PREFLIGHT,
          },
        },
        domainNames: [props.siteName],
        certificate,
      }
    );

    const resourceName = props.siteName.replace(/\./g, "-") + "-cname";
    new route53.ARecord(this, resourceName, {
      zone: hostedZone,
      recordName: props.siteName,
      target: route53.RecordTarget.fromAlias(
        new r53T.CloudFrontTarget(this.distribution)
      ),
    });
  }

  public getDistribution(): cloudfront.Distribution {
    return this.distribution;
  }
}
