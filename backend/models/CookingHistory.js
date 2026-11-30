const mongoose = require("mongoose");

const cookingHistorySchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        recipeId: {
            type: String,
            required: true
        },

        recipeName: {
            type: String,
            required: true
        },

        recipe: {
            type: Object,
            required: true
        },

        completedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model(
    "CookingHistory",
    cookingHistorySchema
);