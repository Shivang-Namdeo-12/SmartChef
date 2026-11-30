const mongoose = require("mongoose");

const favouriteSchema = new mongoose.Schema(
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

        recipe: {
            type: Object,
            required: true
        }
    },
    {
        timestamps: true
    }
);

favouriteSchema.index(
    { userId: 1, recipeId: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "Favourite",
    favouriteSchema
);