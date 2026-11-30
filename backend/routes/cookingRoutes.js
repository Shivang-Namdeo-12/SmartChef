const express = require("express");
const ai = require("../config/gemini");

const router = express.Router();


// ------------------------------------
// AI COOKING ASSISTANT
// ------------------------------------

router.post("/start", async (req, res) => {

    try {

        const { recipe } = req.body;

        if (!recipe) {
            return res.status(400).json({
                message: "Recipe data is required"
            });
        }


        const recipeName =
            recipe.name || "Unknown Recipe";

        const ingredients =
            recipe.ingredients || [];

        const instructions =
            recipe.instructions || [];


        const ingredientText =
            ingredients
                .map((ingredient) => {

                    if (
                        typeof ingredient ===
                        "string"
                    ) {
                        return ingredient;
                    }

                    return `${ingredient.quantity || ""} ${ingredient.unit || ""} ${ingredient.name || ""}`.trim();

                })
                .join(", ");


        const instructionText =
            instructions
                .map(
                    (instruction, index) =>
                        `Step ${index + 1}: ${instruction}`
                )
                .join("\n");


        const prompt = `
You are SmartChef, an AI cooking assistant.

Recipe:
${recipeName}

Ingredients:
${ingredientText}

Original Cooking Instructions:
${instructionText}

Create a beginner-friendly cooking guide for this recipe.

Return ONLY valid JSON in this exact format:

{
    "recipeName": "${recipeName}",
    "steps": [
        {
            "stepNumber": 1,
            "title": "Short step title",
            "instruction": "Clear beginner-friendly instruction",
            "tip": "Useful cooking tip"
        }
    ],
    "generalTips": [
        "Tip 1",
        "Tip 2",
        "Tip 3"
    ]
}

Rules:
- Keep the original recipe steps logically correct.
- Make instructions easy for a beginner.
- Do not invent ingredients that are not in the recipe.
- Mention important cooking precautions when necessary.
- Keep each step clear and practical.
- Return only JSON.
- Do not use markdown.
`;


        console.log(
            "Generating AI cooking guide for:",
            recipeName
        );


        const response =
            await ai.models.generateContent({

                model:
                    "gemini-3.5-flash-lite",

                contents: [
                    {
                        text: prompt
                    }
                ]
            });


        console.log(
            "Gemini cooking response:",
            response.text
        );


        let result;

        try {

            result =
                JSON.parse(
                    response.text
                );

        } catch (parseError) {

            console.error(
                "Cooking JSON parsing error:",
                parseError
            );

            return res.status(500).json({
                message:
                    "AI returned invalid cooking guide",

                rawResponse:
                    response.text
            });
        }


        res.status(200).json({

            message:
                "AI cooking guide generated successfully",

            cookingGuide:
                result

        });


    } catch (error) {

        console.error(
            "AI cooking assistant error:",
            error
        );


        res.status(
            error.status || 500
        ).json({

            message:
                "Unable to generate cooking guide",

            error:
                error.message

        });
    }
});



// ------------------------------------
// AI CHAT ASSISTANT (used by Smart Chef UI)
// ------------------------------------
router.post("/ask", async (req, res) => {
    try {
        const recipe = req.body.recipe;
        const question = String(req.body.question || "").slice(0, 500);
        const step = String(req.body.step || "").slice(0, 600);
        if (!question || !question.trim()) {
            return res.status(400).json({ message: "Question is required" });
        }
        const ing = (recipe?.ingredients || []).map(i => typeof i === "string" ? i : `${i.quantity || ""} ${i.unit || ""} ${i.name || ""}`.trim()).join(", ").slice(0, 1500);
        const prompt = `You are SmartChef, a friendly, concise cooking assistant.
Recipe: ${String(recipe?.name || "none selected").slice(0, 100)}
Ingredients: ${ing}
Current step: ${step || "not started"}
Answer in under 90 words, plain text, no markdown.
User question: ${question}`;
        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: [{ text: prompt }]
        });
        res.status(200).json({ answer: response.text });
    } catch (error) {
        console.error("AI ask error:", error);
        res.status(error.status || 500).json({ message: "Unable to answer", error: error.message });
    }
});

module.exports = router;