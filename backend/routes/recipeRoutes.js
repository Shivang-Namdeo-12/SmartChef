const express = require("express");
const axios = require("axios");

const router = express.Router();

const recipeApi = axios.create({
    baseURL: "https://recipeapi.io/api/v1",
    timeout: 10000,
    headers: {
        Authorization:
            `Bearer ${process.env.RECIPE_API_KEY}`
    }
});


// ------------------------------------
// NORMAL RECIPE SEARCH
// ------------------------------------

router.get("/search", async (req, res) => {

    try {

        const { query } = req.query;

        if (!query || !query.trim()) {
            return res.status(400).json({
                message: "Please enter a recipe name"
            });
        }

        const response = await recipeApi.get(
            "/recipes",
            {
                params: {
                    search: query.trim()
                }
            }
        );

        res.status(200).json(
            response.data
        );

    } catch (error) {

        console.error(
            "Recipe search error:",
            error.response?.data ||
            error.message
        );

        res.status(
            error.response?.status || 500
        ).json({
            message:
                "Unable to fetch recipes",

            details:
                error.response?.data ||
                error.message
        });
    }
});


// ------------------------------------
// NORMALIZE INGREDIENT NAME
// ------------------------------------

const normalizeIngredient = (text) => {

    if (!text) {
        return "";
    }

    let value = text
        .toLowerCase()
        .trim();

    // Remove quantities/numbers
    value = value.replace(
        /\d+(\.\d+)?/g,
        ""
    );

    // Remove common units
    value = value.replace(
        /\b(cup|cups|tbsp|tablespoon|tablespoons|tsp|teaspoon|teaspoons|gram|grams|g|kg|ml|liter|liters|oz|ounce|ounces|piece|pieces)\b/g,
        ""
    );

    // Basic singular/plural normalization
    if (value.endsWith("ies")) {
        value =
            value.slice(0, -3) + "y";
    } else if (
        value.endsWith("oes")
    ) {
        value =
            value.slice(0, -2);
    } else if (
        value.endsWith("s") &&
        !value.endsWith("ss")
    ) {
        value =
            value.slice(0, -1);
    }

    return value
        .replace(/\s+/g, " ")
        .trim();
};


// ------------------------------------
// GET RECIPE INGREDIENT NAMES
// ------------------------------------

const getRecipeIngredients = (recipe) => {

    if (
        !recipe ||
        !Array.isArray(recipe.ingredients)
    ) {
        return [];
    }

    return recipe.ingredients
        .map((ingredient) => {

            if (
                typeof ingredient === "string"
            ) {
                return ingredient;
            }

            if (
                ingredient &&
                ingredient.name
            ) {
                return ingredient.name;
            }

            return "";
        })
        .filter(Boolean);
};


// ------------------------------------
// RECIPES FROM DETECTED INGREDIENTS
// ------------------------------------

router.post(
    "/by-ingredients",
    async (req, res) => {

        try {

            const { ingredients } = req.body;

            if (
                !Array.isArray(ingredients) ||
                ingredients.length === 0
            ) {
                return res.status(400).json({
                    message:
                        "Ingredients are required"
                });
            }

            console.log(
                "Searching recipes for:",
                ingredients
            );


            // Normalize detected ingredients
            const normalizedIngredients =
                ingredients
                    .map(normalizeIngredient)
                    .filter(Boolean);


            console.log(
                "Normalized ingredients:",
                normalizedIngredients
            );


            // Search only first 5 ingredients
            const searchIngredients =
                normalizedIngredients.slice(0, 5);


            const allRecipes = [];


            // ------------------------------------
            // SEARCH RECIPE API
            // ------------------------------------

            for (
                const ingredient of searchIngredients
            ) {

                try {

                    console.log(
                        `Searching: ${ingredient}`
                    );

                    const response =
                        await recipeApi.get(
                            "/recipes",
                            {
                                params: {
                                    search:
                                        ingredient
                                }
                            }
                        );

                    const recipes =
                        response.data?.data || [];

                    console.log(
                        `${ingredient}: ${recipes.length} recipes`
                    );

                    allRecipes.push(
                        ...recipes
                    );

                } catch (ingredientError) {

                    console.error(
                        `Failed: ${ingredient}`
                    );

                    console.error(
                        ingredientError.response?.data ||
                        ingredientError.message
                    );
                }
            }


            // ------------------------------------
            // REMOVE DUPLICATES
            // ------------------------------------

            const uniqueRecipes =
                Array.from(
                    new Map(
                        allRecipes.map(
                            (recipe) => [
                                String(recipe.id),
                                recipe
                            ]
                        )
                    ).values()
                );


            // ------------------------------------
            // CALCULATE MATCH SCORE
            // ------------------------------------

            const scoredRecipes =
                uniqueRecipes.map(
                    (recipe) => {

                        const recipeIngredients =
                            getRecipeIngredients(
                                recipe
                            )
                            .map(
                                normalizeIngredient
                            );


                        let matchCount = 0;


                        normalizedIngredients.forEach(
                            (userIngredient) => {

                                const matched =
                                    recipeIngredients.some(
                                        (recipeIngredient) =>
                                            recipeIngredient.includes(
                                                userIngredient
                                            ) ||
                                            userIngredient.includes(
                                                recipeIngredient
                                            )
                                    );

                                if (matched) {
                                    matchCount++;
                                }

                            }
                        );


                        const matchPercentage =
                            Math.round(
                                (
                                    matchCount /
                                    normalizedIngredients.length
                                ) * 100
                            );


                        return {
                            ...recipe,

                            matchCount:
                                matchCount,

                            matchPercentage:
                                matchPercentage
                        };
                    }
                );


            // ------------------------------------
            // SORT BY BEST MATCH
            // ------------------------------------

            scoredRecipes.sort(
                (a, b) => {

                    if (
                        b.matchCount !==
                        a.matchCount
                    ) {
                        return (
                            b.matchCount -
                            a.matchCount
                        );
                    }

                    return (
                        b.matchPercentage -
                        a.matchPercentage
                    );
                }
            );


            // ------------------------------------
            // TOP 12 RECIPES
            // ------------------------------------

            const recommendedRecipes =
                scoredRecipes.slice(0, 12);


            console.log(
                "Top recommended recipes:"
            );

            recommendedRecipes.forEach(
                (recipe, index) => {

                    console.log(
                        `${index + 1}. ${recipe.name} - ${recipe.matchCount}/${normalizedIngredients.length} ingredients`
                    );

                }
            );


            res.status(200).json({

                message:
                    "Recipes found successfully",

                ingredients:
                    ingredients,

                recipes:
                    recommendedRecipes

            });

        } catch (error) {

            console.error(
                "Ingredient recipe search error:",
                error
            );

            res.status(500).json({

                message:
                    "Unable to find recipes",

                details:
                    error.message

            });
        }
    }
);



// ------------------------------------
// REAL DISH PHOTO (TheMealDB, cached) - used by Smart Chef UI
// ------------------------------------
const photoCache = new Map();
const MEALDB = "https://www.themealdb.com/api/json/v1/1";
const CAT_WORDS = [
    ["Dessert", /cake|dessert|sweet|brownie|pudding|cookie|halwa|kheer|ice cream|pie|tart|churro/],
    ["Breakfast", /breakfast|omelet|omelette|pancake|toast|paratha|poha|upma|egg/],
    ["Pasta", /pasta|spaghetti|noodle|lasagna|macaroni/],
    ["Seafood", /fish|prawn|shrimp|seafood|salmon|crab/],
    ["Chicken", /chicken/],
    ["Beef", /beef|steak/],
    ["Lamb", /lamb|mutton/],
    ["Pork", /pork|bacon|ham/],
    ["Vegan", /vegan|tofu/],
    ["Starter", /soup|starter|appetizer|salad/],
    ["Side", /side|rice|fries|bread/],
    ["Vegetarian", /veg|paneer|dal|lentil|potato|bean|rajma|chana|curry/]
];
const pickCategory = (name, type) => {
    const text = `${name} ${type}`.toLowerCase();
    const hit = CAT_WORDS.find(([, re]) => re.test(text));
    return hit ? hit[0] : "Miscellaneous";
};

router.get("/photo", async (req, res) => {
    const name = String(req.query.name || "").trim().slice(0, 100);
    const type = String(req.query.type || "").trim().slice(0, 40);
    const key = `${name}|${type}`.toLowerCase();
    if (photoCache.has(key)) {
        return res.status(200).json({ url: photoCache.get(key) });
    }
    const fromName = async (q) => {
        const r = await axios.get(`${MEALDB}/search.php`, { params: { s: q }, timeout: 6000 });
        return r.data?.meals?.[0]?.strMealThumb || null;
    };
    const fromCategory = async (c) => {
        const r = await axios.get(`${MEALDB}/filter.php`, { params: { c }, timeout: 6000 });
        const list = r.data?.meals || [];
        if (!list.length) return null;
        const seed = [...name].reduce((a, ch) => a + ch.charCodeAt(0), 0);
        return list[seed % list.length].strMealThumb;
    };
    let url = null;
    const words = name.split(/\s+/).filter(Boolean);
    const attempts = [...new Set([
        name,
        words.slice(-2).join(" "),
        words[words.length - 1],
        words[0]
    ].filter(Boolean))];
    for (const q of attempts) {
        try { url = await fromName(q); } catch (e) { /* try next */ }
        if (url) break;
    }
    if (!url) {
        try { url = await fromCategory(pickCategory(name, type)); } catch (e) { /* ignore */ }
    }
    if (url) photoCache.set(key, url);
    res.status(200).json({ url });
});

module.exports = router;