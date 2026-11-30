const express = require("express");
const multer = require("multer");
const ai = require("../config/gemini");

const router = express.Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith("image/")) {
            cb(null, true);
        } else {
            cb(new Error("Only image files are allowed"));
        }
    }
});

router.post(
    "/ingredients",
    upload.single("image"),
    async (req, res) => {

        try {

            if (!req.file) {
                return res.status(400).json({
                    message: "Image is required"
                });
            }

            console.log(
                "Image received:",
                req.file.originalname
            );

            const base64Image =
                req.file.buffer.toString("base64");

            const response = await ai.models.generateContent({
                model: "gemini-3.5-flash-lite",
                contents: [
                    {
                        inlineData: {
                            mimeType: req.file.mimetype,
                            data: base64Image
                        }
                    },
                    {
                        text: `
Identify all visible food ingredients in this image.

Return only a JSON object:

{
  "ingredients": [
    "ingredient 1",
    "ingredient 2"
  ]
}

Do not return markdown.
Do not return explanations.
`
                    }
                ]
            });

            console.log(
                "Gemini response:",
                response.text
            );

            let result;

            try {
                result = JSON.parse(String(response.text).replace(/```json|```/g, "").trim());
            } catch (parseError) {

                console.error(
                    "JSON parsing error:",
                    parseError
                );

                return res.status(500).json({
                    message: "AI returned invalid JSON",
                    rawResponse: response.text
                });
            }

            res.status(200).json({
                message: "Ingredients detected successfully",
                ingredients: result.ingredients || []
            });

        } catch (error) {

            console.error(
                "========== GEMINI ERROR =========="
            );

            console.error(
                "Message:",
                error.message
            );

            console.error(
                "Status:",
                error.status
            );

            console.error(
                "Details:",
                error
            );

            console.error(
                "==================================="
            );

            res.status(500).json({
                message: "Unable to detect ingredients",
                error: error.message,
                status: error.status || 500
            });
        }
    }
);

// Friendly errors for upload problems (file too large, wrong type)
router.use((err, req, res, next) => {
    const message = err.code === "LIMIT_FILE_SIZE"
        ? "Image is too large (max 5 MB)"
        : err.message || "Upload failed";
    res.status(400).json({ message });
});

module.exports = router;