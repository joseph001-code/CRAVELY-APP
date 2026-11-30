const { SNSClient } = require("@aws-sdk/client-sns");

const sns = new SNSClient({
    region: "ap-south-2"
});

module.exports = sns;
