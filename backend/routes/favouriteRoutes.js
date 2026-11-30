const express = require("express");
const Favourite = require("../models/Favourite");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();


// =========================
// ADD FAVOURITE
// =========================

router.post("/", authMiddleware, async (req, res) => {

    try {

        const { recipe } = req.body;

        if (!recipe || !recipe.id) {
            return res.status(400).json({
                message: "Recipe data is required"
            });
        }

        const existingFavourite = await Favourite.findOne({
            userId: req.user.userId,
            recipeId: String(recipe.id)
        });

        if (existingFavourite) {
            return res.status(400).json({
                message: "Recipe already added to favourites"
            });
        }

        const favourite = await Favourite.create({
            userId: req.user.userId,
            recipeId: String(recipe.id),
            recipe: recipe
        });

        res.status(201).json({
            message: "Recipe added to favourites",
            favourite: favourite
        });

    } catch (error) {

        console.error(
            "Add favourite error:",
            error
        );

        res.status(500).json({
            message: "Unable to add favourite"
        });
    }
});


// =========================
// GET FAVOURITES
// =========================

router.get("/", authMiddleware, async (req, res) => {

    try {

        const favourites = await Favourite.find({
            userId: req.user.userId
        }).sort({
            createdAt: -1
        });

        res.status(200).json({
            favourites: favourites
        });

    } catch (error) {

        console.error(
            "Get favourites error:",
            error
        );

        res.status(500).json({
            message: "Unable to fetch favourites"
        });
    }
});


// =========================
// DELETE FAVOURITE
// =========================

router.delete("/:recipeId", authMiddleware, async (req, res) => {

    try {

        const { recipeId } = req.params;

        const deletedFavourite =
            await Favourite.findOneAndDelete({
                userId: req.user.userId,
                recipeId: String(recipeId)
            });

        if (!deletedFavourite) {
            return res.status(404).json({
                message: "Favourite recipe not found"
            });
        }

        res.status(200).json({
            message: "Recipe removed from favourites"
        });

    } catch (error) {

        console.error(
            "Delete favourite error:",
            error
        );

        res.status(500).json({
            message: "Unable to remove favourite"
        });
    }
});


module.exports = router;