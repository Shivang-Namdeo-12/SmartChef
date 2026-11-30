const express = require("express");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const Feedback = require("../models/Feedback");
const { rateLimit } = require("../middleware/security");

const router = express.Router();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CATEGORIES = ["suggestion", "bug", "compliment", "other"];

// Attach the user if a valid token is sent, but never require one
const optionalAuth = (req, res, next) => {
    try {
        const token = (req.headers.authorization || "").split(" ")[1];
        if (token) req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch (e) { /* anonymous feedback is fine */ }
    next();
};

// Only you can read feedback: send header  x-admin-key: <ADMIN_KEY from .env>
const adminOnly = (req, res, next) => {
    const key = process.env.ADMIN_KEY || "";
    const sent = String(req.headers["x-admin-key"] || "");
    const ok = key.length >= 12 && sent.length === key.length &&
        crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(key));
    if (!ok) return res.status(403).json({ message: "Forbidden" });
    next();
};

// POST /api/feedback  (public, rate limited: 5 per hour per IP)
router.post("/", rateLimit({ windowMs: 60 * 60 * 1000, max: 5, message: "You have sent a lot of feedback. Please try again later." }), optionalAuth, async (req, res) => {
    try {
        const body = req.body || {};
        if (body.website) { // honeypot: bots fill this hidden field
            return res.status(201).json({ message: "Thank you for your feedback!" });
        }
        const message = typeof body.message === "string" ? body.message.trim() : "";
        if (message.length < 5 || message.length > 1000) {
            return res.status(400).json({ message: "Please write 5 to 1000 characters." });
        }
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 120) : "";
        if (email && !EMAIL.test(email)) {
            return res.status(400).json({ message: "That email address does not look right." });
        }
        const rating = Number.isInteger(Number(body.rating)) && body.rating >= 1 && body.rating <= 5 ? Number(body.rating) : undefined;
        await Feedback.create({
            name: (typeof body.name === "string" ? body.name.trim().slice(0, 80) : "") || "Anonymous",
            email,
            category: CATEGORIES.includes(body.category) ? body.category : "other",
            rating,
            message,
            user: req.user && req.user.userId
        });
        res.status(201).json({ message: "Thank you for your feedback!" });
    } catch (error) {
        console.error("Feedback error:", error);
        res.status(500).json({ message: "Could not save feedback. Please try again." });
    }
});

// GET /api/feedback  (admin only)
router.get("/", adminOnly, async (req, res) => {
    const items = await Feedback.find().sort({ createdAt: -1 }).limit(200).lean();
    res.json({ count: items.length, feedback: items });
});

module.exports = router;
