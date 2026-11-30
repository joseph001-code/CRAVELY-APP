require("dotenv").config({ quiet: true });

const sqs = require("./sqs.js");
const { archiveOrder } = require("./order-archive.js");

const {
    ReceiveMessageCommand,
    DeleteMessageCommand
} = require("@aws-sdk/client-sqs");

const QUEUE_URL = process.env.SQS_QUEUE_URL;

if (!QUEUE_URL) {
    throw new Error("SQS_QUEUE_URL is missing");
}

const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));

async function deleteMessage(message) {
    await sqs.send(
        new DeleteMessageCommand({
            QueueUrl: QUEUE_URL,
            ReceiptHandle: message.ReceiptHandle
        })
    );
}

async function processMessage(message) {

    try {
        const data = JSON.parse(message.Body);

        if (
            data.application === "CRAVELY" &&
            data.event === "TEST"
        ) {
            await deleteMessage(message);
            console.log("Test message removed");
            return;
        }

        if (
            data.application !== "CRAVELY" ||
            data.event !== "ORDER_CONFIRMED" ||
            !Number.isSafeInteger(data.orderId) ||
            data.orderId <= 0
        ) {
            throw new Error("Invalid order event");
        }

        console.log(
            `Processing order ${data.orderId}`
        );

        await archiveOrder(data.orderId);

        await deleteMessage(message);

        console.log(
            `Order ${data.orderId} processed successfully`
        );

    } catch (error) {
        console.error(
            "Message processing failed:",
            error.name
        );

        // Do not delete failed messages.
        // SQS will retry and eventually use DLQ.
    }
}

async function startWorker() {

    console.log("CRAVELY SQS Worker Started");

    while (true) {
        try {
            const response = await sqs.send(
                new ReceiveMessageCommand({
                    QueueUrl: QUEUE_URL,
                    MaxNumberOfMessages: 1,
                    WaitTimeSeconds: 20,
                    VisibilityTimeout: 120
                })
            );

            for (const message of response.Messages || []) {
                await processMessage(message);
            }

        } catch (error) {
            console.error(
                "SQS polling failed:",
                error.name
            );

            await sleep(5000);
        }
    }
}

startWorker();
