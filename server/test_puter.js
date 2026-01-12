import puter from '@heyputer/puter.js';

async function test() {
    console.log("Testing Puter.js...");
    try {
        const response = await puter.ai.chat("Hello, are you working?");
        console.log("Response:", response);
    } catch (e) {
        console.error("Error:", e);
    }
}

test();
