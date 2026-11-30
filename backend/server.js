const express = require("express");
const dotenv = require("dotenv");
const dns = require("dns");
const path = require("path");
const cors = require("cors");

dotenv.config();

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
    console.error("JWT_SECRET is missing or too short (use at least 16 random characters) in your .env / environment");
    process.exit(1);
}

const connectDB = require("./config/db");
const { securityHeaders, rateLimit } = require("./middleware/security");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const recipeRoutes = require("./routes/recipeRoutes");
const favouriteRoutes = require("./routes/favouriteRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const cookingRoutes = require("./routes/cookingRoutes");
const cookingHistoryRoutes = require("./routes/cookingHistoryRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");

dns.setServers(["8.8.8.8", "1.1.1.1"]);

const app = express();
connectDB();

app.disable("x-powered-by");
app.set("trust proxy", 1); // correct client IPs behind Render/Railway/etc.
app.use(securityHeaders);

// CLIENT_ORIGIN = your live website(s), comma separated, e.g. https://smartchef.vercel.app
// Leave it empty while developing locally.
const origins = (process.env.CLIENT_ORIGIN || "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
app.use(cors(origins.length ? { origin: (origin, cb) => cb(null, !origin || origins.includes(origin)) } : {}));
app.use(express.json({ limit: "100kb" }));

// Serve the Smart Chef UI from the same server (local use)
app.use(express.static(path.join(__dirname, "../frontend-ui")));

const minutes = (n) => n * 60 * 1000;
app.use("/api/auth", rateLimit({ windowMs: minutes(15), max: 30, message: "Too many login attempts. Try again in a few minutes." }), authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/recipes", rateLimit({ windowMs: minutes(5), max: 150 }), recipeRoutes);
app.use("/api/favourites", favouriteRoutes);
app.use("/api/upload", rateLimit({ windowMs: minutes(10), max: 20 }), uploadRoutes);
app.use("/api/cooking", rateLimit({ windowMs: minutes(10), max: 60 }), cookingRoutes);
app.use("/api/cooking-history", cookingHistoryRoutes);
app.use("/api/feedback", feedbackRoutes);

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.get("/", (req, res) => res.send("SmartChef Backend is running!"));

// Unknown API routes and unexpected errors return clean JSON (no stack traces)
app.use("/api", (req, res) => res.status(404).json({ message: "Not found" }));
app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.status || 500).json({ message: err.status && err.status < 500 ? err.message : "Server error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
