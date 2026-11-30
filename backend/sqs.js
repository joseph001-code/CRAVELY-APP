const { SQSClient } = require("@aws-sdk/client-sqs");

const sqs = new SQSClient({
    region: "ap-south-2"
});

module.exports = sqs;
