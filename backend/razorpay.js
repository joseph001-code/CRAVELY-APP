require("dotenv").config({
    path: require("path").join(__dirname, ".env")
});

const Razorpay = require("razorpay");

if (
    !process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") ||
    !process.env.RAZORPAY_KEY_SECRET
) {
    throw new Error("Razorpay test credentials required");
}

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
});

module.exports = razorpay;
