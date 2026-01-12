import express from 'express';
import cors from 'cors';
import { generateNextStep } from './mockAgent.js';

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

app.post('/api/refine', async (req, res) => {
    try {
        const { prompt, history } = req.body;
        console.log('Received:', { prompt, history });

        // No simulated delay needed with real API calls, but good for UI debounce feel
        // await new Promise(resolve => setTimeout(resolve, 500));

        const response = await generateNextStep(prompt, history || []);
        res.json(response);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
