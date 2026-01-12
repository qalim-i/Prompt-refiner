import Groq from "groq-sdk";
import dotenv from "dotenv";

dotenv.config();

// Initialize Groq
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Static Questions Map
const FIELD_QUESTIONS = {
    intent: "What is the main goal or intent of the prompt you want to generate?",
    domain: "Which specific domain or industry is this for (e.g., Coding, Marketing, Creative Writing)?",
    output_format: "What format should the output be in (e.g., Code, Blog Post, JSON, Email)?",
    audience: "Who is the target audience for this response?",
    tone: "What tone should the response have (e.g., Professional, Casual, Humorous)?",
    length: "Do you have any length constraints (e.g., short, long, 500 words)?",
    context: "Is there any background context the model should know?",
    constraints: "Are there any specific constraints or things to avoid?"
};

export const promptSchema = {
    type: "object",
    properties: {
        intent: { type: "string" },
        domain: { type: "string" },
        output_format: { type: "string" },
        constraints: {
            type: "array",
            items: { type: "string" }
        },
        audience: { type: "string" },
        tone: { type: "string" },
        length: { type: "string" },
        context: { type: "string" }
    },
    // We can be looser here if we want to allow 'skipped' but for now let's keep core reqs
    required: ["intent", "domain", "output_format"],
    additionalProperties: false
};

// Orchestrator
export async function generateNextStep(initialPrompt, history) {
    let currentSchema = {};

    // 1. Rehydrate Schema from History
    // We still use AI to extract values from the user's answers because parsing natural language is hard manually.
    currentSchema = await refineSchemaGroq(currentSchema, initialPrompt);

    for (const step of history) {
        if (step.answer && step.answer.toLowerCase() !== "skipped") {
            currentSchema = await refineSchemaGroq(currentSchema, `Question: ${step.question}\nAnswer: ${step.answer}`);
        }
    }

    // 2. Validate & Determine Next Question (Static Logic)
    const missingField = findMissingField(currentSchema);

    if (missingField) {
        const question = FIELD_QUESTIONS[missingField] || `Please provide details for: ${missingField}`;
        const filledCount = Object.keys(currentSchema).length;
        const totalCount = Object.keys(promptSchema.properties).length;

        return {
            type: 'question',
            content: question,
            progress: `${filledCount} of ${totalCount} details clarified`
        };
    } else {
        // 3. Generate Final Prompt (AI Refinement)
        const finalPrompt = await generateRefinedPromptGroq(currentSchema);
        return {
            type: 'final',
            content: finalPrompt
        };
    }
}

// Helper: Refine Schema using Groq JSON Mode
async function refineSchemaGroq(currentSchema, userInput) {
    try {
        const systemPrompt = `
        You are a prompt refinement engine.
        Target Schema: ${JSON.stringify(promptSchema)}

        Instructions:
        - Analyze the user input and EXTRACT/UPDATE values for the schema.
        - Merge with the "Existing Schema" provided below.
        - Modify ONLY fields where you have new information.
        - Output VALID JSON only.
        `;

        const userMsg = `
        Existing Schema: ${JSON.stringify(currentSchema)}
        User Input: ${userInput}
        `;

        // Use Llama3 for structured JSON tasks as it adheres strictly to JSON mode
        // groq/compound tends to output conversational reasoning which breaks JSON parsing
        const completion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userMsg }
            ],
            model: "llama-3.3-70b-versatile",
            response_format: { type: "json_object" }
        });

        return JSON.parse(completion.choices[0].message.content);
    } catch (e) {
        console.error("Groq Schema Error:", e);
        // Fallback: return current schema if parsing fails
        return currentSchema;
    }
}

function findMissingField(schema) {
    for (const field of promptSchema.required) {
        if (!schema[field]) return field;
    }
    const importantOptionals = ['audience', 'tone'];
    for (const field of importantOptionals) {
        if (!schema[field]) return field;
    }
    return null;
}

// New Helper: Generate the final polished prompt using AI
async function generateRefinedPromptGroq(schema) {
    try {
        const systemPrompt = "You are an expert Prompt Engineer. Your goal is to take a structured set of requirements and write the PERFECT, high-quality prompt for an LLM.";

        const userMsg = `
        Please construct a highly optimized prompt based on the following requirements:
        
        ${Object.entries(schema).map(([k, v]) => `- ${k}: ${v}`).join('\n')}
        
        Output only the final prompt text. Do not include explanations.
        `;

        const completion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userMsg }
            ],
            // Use the powerful compound model for the final generation
            model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile"
        });

        return completion.choices[0].message.content.trim();
    } catch (e) {
        console.error("Groq Final Generation Error:", e);
        return "Error generating final prompt. Please try again.";
    }
}
