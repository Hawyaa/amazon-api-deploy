const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

dotenv.config();

const stripe = require("stripe")(process.env.STRIPE_KEY);

const app = express();

app.use(cors({ origin: true }));
app.use(express.json());

app.get("/", (req, res) => {
  res.status(200).json({
    message: "Success !",
  });
});

app.post("/payment/create", async (req, res) => {
  const total = req.query.total;

  if (total > 0) {
    try {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: total,
        currency: "usd",
      });

      console.log("Payment Intent Created:", paymentIntent.id);
      res.status(201).json({
        client_secret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        status: paymentIntent.status
      });
    } catch (error) {
      console.error("Error creating payment intent", error); // Fixed: changed logger to console
      res.status(400).json({
        error: error.message,
      });
    }
  } else {
    res.status(403).json({
      message: "Total must be greater than 0",
    });
  }
});

// Check payment status by paymentIntent ID
app.get("/payment/status/:paymentIntentId", async (req, res) => {
  try {
    const { paymentIntentId } = req.params;
    
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    
    console.log("Payment Status Check:", paymentIntentId, paymentIntent.status);
    
    res.status(200).json({
      paymentIntentId: paymentIntent.id,
      status: paymentIntent.status,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      created: paymentIntent.created,
      last_payment_error: paymentIntent.last_payment_error
    });
  } catch (error) {
    console.error("Error retrieving payment intent", error); // Fixed: changed logger to console
    res.status(400).json({
      error: error.message,
    });
  }
});

// Webhook endpoint to handle payment events (optional but recommended)
app.post("/webhook", express.raw({type: 'application/json'}), async (req, res) => { // Fixed: added raw body parser for webhooks
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET); // Fixed: changed req.rawBody to req.body
  } catch (err) {
    console.error("Webhook signature verification failed", err); // Fixed: changed logger to console
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  switch (event.type) {
    case 'payment_intent.succeeded':
      const paymentIntent = event.data.object;
      console.log('Payment succeeded:', paymentIntent.id);
      // Update your database here
      break;
    case 'payment_intent.payment_failed':
      const failedPayment = event.data.object;
      console.log('Payment failed:', failedPayment.id);
      break;
    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  res.json({ received: true });
});

app.listen(5000, (err) => {
  if (err) throw err;
  console.log("Amazon server is running on port: 5000,http://localhost:5000");
});