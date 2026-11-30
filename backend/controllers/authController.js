const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (v) => (typeof v === "string" ? v.trim() : "");

const signup = async (req, res) => {
    try {
        const name = text(req.body.name).slice(0, 60);
        const email = text(req.body.email).toLowerCase();
        const password = typeof req.body.password === "string" ? req.body.password : "";

        if (!name || !EMAIL.test(email) || email.length > 120) {
            return res.status(400).json({ message: "Please enter a valid name and email" });
        }
        if (password.length < 6 || password.length > 72) {
            return res.status(400).json({ message: "Password must be 6 to 72 characters" });
        }
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: "User already exists" });
        }
        const hashedPassword = await bcrypt.hash(password, 12);
        const user = await User.create({ name, email, password: hashedPassword });
        res.status(201).json({
            message: "User registered successfully",
            user: { id: user._id, name: user.name, email: user.email }
        });
    } catch (error) {
        console.error("Signup error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

const login = async (req, res) => {
    try {
        const email = text(req.body.email).toLowerCase();
        const password = typeof req.body.password === "string" ? req.body.password : "";
        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }
        const user = await User.findOne({ email });
        const isPasswordCorrect = user ? await bcrypt.compare(password, user.password) : false;
        if (!user || !isPasswordCorrect) {
            return res.status(400).json({ message: "Invalid email or password" });
        }
        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
        res.status(200).json({
            message: "Login successful",
            token,
            user: { id: user._id, name: user.name, email: user.email }
        });
    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

module.exports = { signup, login };
