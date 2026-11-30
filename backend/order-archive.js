const s3 = require("./s3.js");
const db = require("./db.js");

const {
    PutObjectCommand
} = require("@aws-sdk/client-s3");

const BUCKET_NAME = "cravely-order-archives";

async function archiveOrder(orderId) {

    const [orders] = await db.execute(
        `SELECT o.order_id, o.total_amount,
                o.status, o.created_at,
                p.payment_status
         FROM orders o
         JOIN payments p
         ON o.order_id = p.order_id
         WHERE o.order_id = ?
         AND o.status = 'CONFIRMED'
         AND p.payment_status = 'PAID'`,
        [orderId]
    );

    if (orders.length === 0) {
        throw new Error("Confirmed order not found");
    }

    const order = orders[0];

    const [items] = await db.execute(
        `SELECT food_id, food_name,
                quantity, price
         FROM order_items
         WHERE order_id = ?`,
        [orderId]
    );

    const archive = {
        application: "CRAVELY",
        orderId: order.order_id,
        totalAmount: Number(order.total_amount),
        orderStatus: order.status,
        paymentStatus: order.payment_status,
        createdAt: order.created_at,
        items: items.map(item => ({
            foodId: item.food_id,
            foodName: item.food_name,
            quantity: item.quantity,
            price: Number(item.price)
        }))
    };

    const key = `orders/order-${orderId}.json`;

    await s3.send(
        new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
            Body: JSON.stringify(archive, null, 2),
            ContentType: "application/json",
            ServerSideEncryption: "AES256"
        })
    );

    console.log(`Order ${orderId} archived in S3`);

    return key;
}

module.exports = { archiveOrder };
