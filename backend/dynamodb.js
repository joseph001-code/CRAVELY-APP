const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");

const {
    DynamoDBDocumentClient
} = require("@aws-sdk/lib-dynamodb");

const client = new DynamoDBClient({
    region: "ap-south-2"
});

const dynamodb = DynamoDBDocumentClient.from(client);

module.exports = dynamodb;
