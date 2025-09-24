#!/usr/bin/env node
import { RemovalPolicy } from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

interface FrontendBucketResourceProps {
  name: string;
}

export default class FrontendBucketResource extends Construct {
  private bucket: s3.Bucket;
  constructor(scope: Construct, props: FrontendBucketResourceProps) {
    super(scope, props.name);
    const bucket = new s3.Bucket(this, 'frontend-bucket', {
      bucketName: props.name,
      publicReadAccess: false,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.DESTROY, // This can be switched based on the stage
      // autoDeleteObjects: true, // Same as above
    });
    this.bucket = bucket;
  }

  public getS3Bucket(): s3.Bucket {
    return this.bucket;
  }
}
