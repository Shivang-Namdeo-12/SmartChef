const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
    {
        name: { type: String, trim: true, maxlength: 80, default: "Anonymous" },
        email: { type: String, trim: true, lowercase: true, maxlength: 120, default: "" },
        category: {
            type: String,
            enum: ["suggestion", "bug", "compliment", "other"],
            default: "other"
        },
        rating: { type: Number, min: 1, max: 5 },
        message: { type: String, required: true, trim: true, minlength: 5, maxlength: 1000 },
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Feedback", feedbackSchema);
