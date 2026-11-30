const express = require("express");
const CookingHistory = require("../models/CookingHistory");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();


// ------------------------------------
// SAVE COMPLETED COOKING
// ------------------------------------

router.post("/", authMiddleware, async (req, res) => {

    try {

        const { recipe } = req.body;

        if (!recipe || !recipe.id || !recipe.name) {

            return res.status(400).json({
                message: "Recipe data is required"
            });

        }

        const history = await CookingHistory.create({

            userId: req.user.userId,

            recipeId: String(recipe.id),

            recipeName: recipe.name,

            recipe: recipe,

            completedAt: new Date()

        });

        res.status(201).json({

            message:
                "Cooking history saved successfully",

            history: history

        });

    } catch (error) {

        console.error(
            "Save cooking history error:",
            error
        );

        res.status(500).json({

            message:
                "Unable to save cooking history"

        });

    }

});


// ------------------------------------
// GET USER COOKING HISTORY
// ------------------------------------

router.get("/", authMiddleware, async (req, res) => {

    try {

        const history =
            await CookingHistory.find({

                userId:
                    req.user.userId

            }).sort({

                completedAt: -1

            });

        res.status(200).json({

            history: history

        });

    } catch (error) {

        console.error(
            "Get cooking history error:",
            error
        );

        res.status(500).json({

            message:
                "Unable to fetch cooking history"

        });

    }

});


module.exports = router;