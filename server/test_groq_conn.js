import Groq from "groq-sdk";
import dotenv from "dotenv";

dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const modelName = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

console.log(`Using Model: ${modelName}`);

async function testJson() {
    try {
        console.log("Requesting JSON...");
        const completion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: "You are a helper. Output JSON only. {\"story\": \"...\"}" },
                { role: "user", content: "Tell me a 5 word story." }
            ],
            model: modelName,
            response_format: { type: "json_object" }
        });
        console.log("Raw Content:", completion.choices[0].message.content);
        const parsed = JSON.parse(completion.choices[0].message.content);
        console.log("Parsed JSON:", parsed);
    } catch (e) {
        console.error("Error:", e);
    }
}

testJson();
