const client = require("prom-client");

const register = new client.Registry();

register.setDefaultLabels({
    application: "cravely"
});

client.collectDefaultMetrics({ register });

const httpRequestsTotal = new client.Counter({
    name: "cravely_http_requests_total",
    help: "Total HTTP requests",
    labelNames: ["method", "route", "status_code"],
    registers: [register]
});

const httpRequestDuration = new client.Histogram({
    name: "cravely_http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "route", "status_code"],
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
    registers: [register]
});

const successfulPayments = new client.Counter({
    name: "cravely_successful_payments_total",
    help: "Total successfully verified payments",
    registers: [register]
});

const confirmedOrders = new client.Counter({
    name: "cravely_confirmed_orders_total",
    help: "Total confirmed orders",
    registers: [register]
});

module.exports = {
    register,
    httpRequestsTotal,
    httpRequestDuration,
    successfulPayments,
    confirmedOrders
};
