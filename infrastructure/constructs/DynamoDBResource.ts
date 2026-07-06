import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import { Construct } from "constructs";
import { RemovalPolicy } from "aws-cdk-lib";

interface DynamoDBResourceProps {
  stageName: string;
  region: string;
}

export class DynamoDBResource extends Construct {
  public table: dynamodb.Table;

  constructor(scope: Construct, id: string, props: DynamoDBResourceProps) {
    super(scope, id);

    // DynamoDB table
    this.table = new dynamodb.Table(this, "spatial-cartolith-table", {
      tableName: `spatial-cartolith-${props.stageName}`,
      partitionKey: { name: "createdBy", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "createdAt", type: dynamodb.AttributeType.NUMBER },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // Add GSI for querying by isPaid status
    this.table.addGlobalSecondaryIndex({
      indexName: "isPaidIndex",
      partitionKey: { name: "createdBy", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "isPaid", type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Add GSI for querying overdue templates
    this.table.addGlobalSecondaryIndex({
      indexName: "dueDateIndex",
      partitionKey: { name: "isPaid", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "dueDate", type: dynamodb.AttributeType.NUMBER },
      projectionType: dynamodb.ProjectionType.ALL,
    });

  }
}