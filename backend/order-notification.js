require("dotenv").config({ quiet: true });

const sns = require("./sns.js");
const db = require("./db.js");

const { PublishCommand } = require("@aws-sdk/client-sns");

async function publishOrderNotification(orderId) {

    const [rows] = await db.execute(
        `SELECT o.order_id, o.total_amount,
                o.status, p.payment_status
         FROM orders o
         JOIN payments p
         ON o.order_id = p.order_id
         WHERE o.order_id = ?
         AND o.status = 'CONFIRMED'
         AND p.payment_status = 'PAID'`,
        [orderId]
    );

    if (rows.length === 0) {
        throw new Error("Confirmed order not found");
    }

    const order = rows[0];

    const message = {
        application: "CRAVELY",
        event: "ORDER_CONFIRMED",
        orderId: order.order_id,
        totalAmount: Number(order.total_amount),
        currency: "INR",
        paymentStatus: order.payment_status,
        orderStatus: order.status,
        createdAt: new Date().toISOString()
    };

    const response = await sns.send(
        new PublishCommand({
            TopicArn: process.env.SNS_TOPIC_ARN,
            Subject: `CRAVELY - Order #${orderId} Confirmed`,
            Message: JSON.stringify(message, null, 2)
        })
    );

    console.log(`Order ${orderId}: SNS notification published`);

    return response.MessageId;
}

module.exports = { publishOrderNotification };
