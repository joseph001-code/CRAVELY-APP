
const crypto = require("crypto");
const express = require("express");
const { getAllFoods, getFoodById } = require("./menu-service.js");
const db = require("./db.js");
const razorpay = require("./razorpay.js");
const { archiveOrder } = require("./order-archive.js");
const { publishOrderNotification } = require("./order-notification.js");
const {
    register,
    httpRequestsTotal,
    httpRequestDuration,
    successfulPayments,
    confirmedOrders
} = require("./metrics.js");

async function notifySafely(orderId) {
    try {
        await publishOrderNotification(orderId);
        return "PUBLISHED";
    } catch (error) {
        console.error(
            "SNS notification failed for order:",
            orderId,
            error.name
        );
        return "PENDING";
    }
}

async function archiveSafely(orderId) {
    try {
        await archiveOrder(orderId);
        return "ARCHIVED";
    } catch (error) {
        console.error(
            "S3 archive failed for order:",
            orderId,
            error.name
        );
        return "PENDING";
    }
}

const app = express();

// Prometheus HTTP monitoring middleware
app.use((req, res, next) => {
    if (req.path === "/metrics" || req.path === "/health") {
        return next();
    }

    const start = process.hrtime.bigint();

    res.on("finish", () => {
        const duration =
            Number(process.hrtime.bigint() - start) / 1e9;

        const labels = {
            method: req.method,
            route: req.route?.path || "unmatched",
            status_code: String(res.statusCode)
        };

        httpRequestsTotal.inc(labels);
        httpRequestDuration.observe(labels, duration);
    });

    next();
});

app.use(express.json());

// Prometheus Metrics API
app.get("/metrics", async (req, res) => {
    try {
        res.set("Content-Type", register.contentType);
        res.end(await register.metrics());
    } catch (error) {
        res.status(500).send("Unable to collect metrics");
    }
});
// Health Check API
app.get("/health", (req, res) => {
    res.json({
        application: "CRAVELY",
        status: "Running"
    });
});

// Menu API
app.get("/api/menu", async (req, res) => {
    try {
        const foods = await getAllFoods();

        return res.json({
            application: "CRAVELY",
            status: "success",
            data: foods
        });
    } catch (error) {
        console.error("DynamoDB menu error:", error.message);

        return res.status(503).json({
            message: "Unable to retrieve food menu"
        });
    }
});

// Order and Payment API
app.post("/api/orders", async (req, res) => {

    const { customerName, phone, address, items } = req.body || {};

    // Validate customer details
    if (
        typeof customerName !== "string" ||
        !customerName.trim() ||
        customerName.length > 100 ||
        typeof phone !== "string" ||
        !/^[0-9]{10}$/.test(phone.trim()) ||
        typeof address !== "string" ||
        !address.trim() ||
        address.length > 1000 ||
        !Array.isArray(items) ||
        items.length === 0 ||
        items.length > 50
    ) {
        return res.status(400).json({
            message: "Please provide valid order details"
        });
    }

    let totalPaise = 0;
    const orderItems = [];

    // Calculate price securely on the backend
    for (const item of items) {

        if (!item || typeof item !== "object") {
            return res.status(400).json({
                message: "Invalid food item"
            });
        }

        const foodId = Number(item.id);

        if (!Number.isSafeInteger(foodId) || foodId < 1) {
            return res.status(400).json({
                message: "Invalid food ID"
            });
        }

        let food;

        try {
            food = await getFoodById(foodId);
        } catch (error) {
            console.error("DynamoDB food lookup failed:", error.message);

            return res.status(503).json({
                message: "Unable to retrieve food details"
            });
        }

        if (food && (!Number.isFinite(food.price) || food.price <= 0)) {
            return res.status(503).json({
                message: "Food price unavailable"
            });
        }

        const quantity = Number(item.quantity);

        if (
            !food ||
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > 100
        ) {
            return res.status(400).json({
                message: "Invalid food item or quantity"
            });
        }

        totalPaise += Math.round(food.price * 100) * quantity;

        orderItems.push({
            foodId: food.id,
            foodName: food.name,
            quantity: quantity,
            price: food.price
        });
    }

    const totalAmount = totalPaise / 100;

    let connection;
    let orderId;
    let razorpayOrder;

    try {

        connection = await db.getConnection();

        await connection.beginTransaction();

        // Save customer order in RDS
        const [result] = await connection.execute(
            `INSERT INTO orders
            (customer_name, phone, delivery_address,
             total_amount, status)
            VALUES (?, ?, ?, ?, ?)`,
            [
                customerName.trim(),
                phone.trim(),
                address.trim(),
                totalAmount,
                "PENDING"
            ]
        );

        orderId = result.insertId;

        // Save ordered food items
        for (const item of orderItems) {

            await connection.execute(
                `INSERT INTO order_items
                (order_id, food_id, food_name,
                 quantity, price)
                VALUES (?, ?, ?, ?, ?)`,
                [
                    orderId,
                    item.foodId,
                    item.foodName,
                    item.quantity,
                    item.price
                ]
            );
        }

        // Create pending payment record
        const [paymentResult] = await connection.execute(
            `INSERT INTO payments
            (order_id, amount, currency, payment_status)
            VALUES (?, ?, ?, ?)`,
            [
                orderId,
                totalAmount,
                "INR",
                "PENDING"
            ]
        );

        const paymentId = paymentResult.insertId;

        await connection.commit();

        connection.release();
        connection = null;

        // Create Razorpay Test Mode order
        razorpayOrder = await razorpay.orders.create({
            amount: totalPaise,
            currency: "INR",
            receipt: `cravely_${orderId}`
        });

        // Store Razorpay order ID in RDS
        await db.execute(
            `UPDATE payments
             SET razorpay_order_id = ?
             WHERE payment_id = ?`,
            [
                razorpayOrder.id,
                paymentId
            ]
        );

        console.log(
            `Order ${orderId}: Payment order created`
        );

        // Send checkout details to frontend
        return res.status(201).json({
            message: "Payment order created successfully",
            orderId: orderId,
            totalAmount: totalAmount,
            status: "PENDING",
            razorpayOrderId: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            keyId: process.env.RAZORPAY_KEY_ID
        });

    } catch (error) {

        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Rollback failed");
            }
        }

        console.error(
            "Order or payment setup failed:",
            orderId,
            razorpayOrder?.id,
            error.code || error.statusCode || "Unknown error"
        );

        return res.status(500).json({
            message: "Unable to create payment order"
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});

const PORT = 3000;


// Payment Verification API
app.post("/api/payments/verify", async (req, res) => {

    const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
    } = req.body || {};

    // Validate payment response
    if (
        typeof razorpay_order_id !== "string" ||
        !/^order_[a-zA-Z0-9]+$/.test(razorpay_order_id) ||
        typeof razorpay_payment_id !== "string" ||
        !/^pay_[a-zA-Z0-9]+$/.test(razorpay_payment_id) ||
        typeof razorpay_signature !== "string" ||
        !/^[a-fA-F0-9]{64}$/.test(razorpay_signature)
    ) {
        return res.status(400).json({
            message: "Invalid payment details"
        });
    }

    let connection;

    try {

        // Find original payment record in RDS
        const [rows] = await db.execute(
            `SELECT payment_id, order_id,
                    razorpay_order_id, amount, currency
             FROM payments
             WHERE razorpay_order_id = ?`,
            [razorpay_order_id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: "Payment order not found"
            });
        }

        const record = rows[0];

        // Generate expected Razorpay signature
        const expectedSignature = crypto
            .createHmac(
                "sha256",
                process.env.RAZORPAY_KEY_SECRET
            )
            .update(
                record.razorpay_order_id +
                "|" +
                razorpay_payment_id
            )
            .digest();

        const receivedSignature = Buffer.from(
            razorpay_signature,
            "hex"
        );

        // Secure signature comparison
        if (!crypto.timingSafeEqual(
            expectedSignature,
            receivedSignature
        )) {
            return res.status(400).json({
                message: "Payment signature verification failed"
            });
        }

        // Fetch actual payment from Razorpay
        const payment = await razorpay.payments.fetch(
            razorpay_payment_id
        );

        // Verify payment details
        if (
            payment.order_id !== record.razorpay_order_id ||
            payment.amount !== Math.round(
                Number(record.amount) * 100
            ) ||
            payment.currency !== record.currency ||
            payment.status !== "captured"
        ) {
            return res.status(409).json({
                message: "Payment not captured or details mismatch"
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();

        // Lock payment record
        const [lockedRows] = await connection.execute(
            `SELECT payment_status, razorpay_payment_id
             FROM payments
             WHERE payment_id = ?
             FOR UPDATE`,
            [record.payment_id]
        );

        const current = lockedRows[0];

        if (current.payment_status === "PAID") {

            await connection.commit();

            if (
                current.razorpay_payment_id !==
                razorpay_payment_id
            ) {
                return res.status(409).json({
                    message: "Payment already recorded"
                });
            }

            connection.release();
            connection = null;

            const archiveStatus = await archiveSafely(record.order_id);

            return res.json({
                archiveStatus,
                message: "Payment already verified",
                orderId: record.order_id,
                paymentStatus: "PAID",
                orderStatus: "CONFIRMED"
            });
        }

        // Update payment status
        await connection.execute(
            `UPDATE payments
             SET razorpay_payment_id = ?,
                 payment_status = 'PAID'
             WHERE payment_id = ?`,
            [
                razorpay_payment_id,
                record.payment_id
            ]
        );

        // Confirm customer order
        await connection.execute(
            `UPDATE orders
             SET status = 'CONFIRMED'
             WHERE order_id = ?`,
            [record.order_id]
        );

        await connection.commit();

        successfulPayments.inc();
        confirmedOrders.inc();

        console.log(
            `Order ${record.order_id}: Payment verified`
        );

        connection.release();
        connection = null;

        const notificationStatus = await notifySafely(record.order_id);

        let archiveStatus = "QUEUED";

        if (notificationStatus !== "PUBLISHED") {
            archiveStatus = await archiveSafely(record.order_id);
        }

        return res.json({
            archiveStatus,
            notificationStatus,
            message: "Payment verified successfully",
            orderId: record.order_id,
            paymentStatus: "PAID",
            orderStatus: "CONFIRMED"
        });

    } catch (error) {

        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Rollback failed");
            }
        }

        console.error(
            "Payment verification failed:",
            error.code || error.statusCode || "Unknown error"
        );

        return res.status(500).json({
            message: "Unable to verify payment"
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});


app.listen(PORT, process.env.HOST || "127.0.0.1", () => {
    console.log(`CRAVELY backend running on port ${PORT}`);
});

