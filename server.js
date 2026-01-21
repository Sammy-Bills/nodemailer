const express = require("express");
const nodemailer = require("nodemailer");
const bodyParser = require("body-parser");
const cors = require("cors");

const app = express();
app.use(bodyParser.json({ limit: "10mb" }));
app.use(cors());

// Logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "OK", message: "Nodemailer server is running" });
});

// Send email endpoint
app.post("/send-email", async (req, res) => {
  try {
    const {
      smtpHost,
      smtpPort,
      smtpUser,
      smtpPass,
      from,
      to,
      subject,
      html,
      referenceId,
    } = req.body;

    // Validate required fields
    if (!smtpHost || !smtpPort || !smtpUser || !smtpPass || !to || !subject) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields",
      });
    }

    console.log(`Preparing to send email to: ${to}`);
    console.log(`Reference ID: ${referenceId}`);

    // Create transporter
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: parseInt(smtpPort),
      secure: false, // true for 465, false for other ports
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      tls: {
        rejectUnauthorized: false, // For development only
      },
    });

    // Verify transporter configuration
    await transporter.verify();
    console.log("SMTP connection verified");

    // Send email
    const info = await transporter.sendMail({
      from: from ? `"${from.name}" <${from.email}>` : smtpUser,
      to: to,
      subject: subject,
      html: html,
      headers: {
        "X-Reference-ID": referenceId || "N/A",
      },
    });

    console.log("Email sent successfully!");
    console.log("Message ID: %s", info.messageId);

    res.json({
      success: true,
      messageId: info.messageId,
      referenceId: referenceId,
      accepted: info.accepted,
      rejected: info.rejected,
    });
  } catch (error) {
    console.error("Error sending email:", error);
    res.status(500).json({
      success: false,
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({
    success: false,
    error: "Internal server error",
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`Nodemailer Email Server`);
  console.log(`Listening on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`========================================`);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("SIGTERM signal received: closing HTTP server");
  process.exit(0);
});
