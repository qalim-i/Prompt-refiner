// State Management
const state = {
    initialPrompt: '',
    history: [], // Array of { question, answer }
    isLoading: false
};

// DOM Elements
const views = {
    initial: document.getElementById('initialView'),
    question: document.getElementById('questionView'),
    final: document.getElementById('finalView'),
    loading: document.getElementById('loadingView')
};

const elements = {
    progressIndicator: document.getElementById('progressIndicator'),
    stepText: document.getElementById('stepText'),
    progressBar: document.getElementById('progressBar'),

    // Initial View
    initialInput: document.getElementById('initialInput'),
    startBtn: document.getElementById('startBtn'),

    // Question View
    questionText: document.getElementById('questionText'),
    answerInput: document.getElementById('answerInput'),
    nextBtn: document.getElementById('nextBtn'),
    skipBtn: document.getElementById('skipBtn'),

    // Final View
    finalPrompt: document.getElementById('finalPrompt'),
    copyBtn: document.getElementById('copyBtn'),
    restartBtn: document.getElementById('restartBtn')
};

// API Configuration
const API_URL = 'http://localhost:3000/api/refine';

// Navigation & UI Helper Functions
function showView(viewName) {
    Object.values(views).forEach(el => el.classList.remove('active'));
    views[viewName].classList.add('active');
}

function updateProgress(text, percentage) {
    elements.progressIndicator.style.display = 'flex';
    elements.stepText.textContent = text;
    elements.progressBar.style.width = `${percentage}%`;
}

function setLoading(loading) {
    state.isLoading = loading;
    if (loading) {
        showView('loading');
    }
}

// Core Logic
async function processStep() {
    setLoading(true);

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                prompt: state.initialPrompt,
                history: state.history
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || response.statusText || 'API Error');
        }

        const data = await response.json();
        handleApiResponse(data);
    } catch (error) {
        console.error('Error processing step:', error);
        alert(error.message || 'Something went wrong. Please ensure the backend server is running.');
        if (state.history.length === 0) showView('initial');
    }
}

function handleApiResponse(data) {
    setLoading(false);

    if (data.type === 'question') {
        // Parse progress string like "1 of 5 details clarified" to get percentage
        // This is a simple heuristic based on the Mock Agent's format
        const match = data.progress.match(/(\d+)\s+of\s+(\d+)/);
        let percent = 0;
        if (match) {
            percent = (parseInt(match[1]) / parseInt(match[2])) * 100;
        }

        updateProgress(data.progress, percent);
        elements.questionText.textContent = data.content;
        elements.answerInput.value = '';
        showView('question');
        elements.answerInput.focus();
    } else if (data.type === 'final') {
        updateProgress('Refinement Complete', 100);
        elements.finalPrompt.value = data.content;
        showView('final');
    }
}

// Event Listeners
elements.startBtn.addEventListener('click', () => {
    const prompt = elements.initialInput.value.trim();
    if (!prompt) return;

    state.initialPrompt = prompt;
    processStep();
});

elements.nextBtn.addEventListener('click', () => {
    const answer = elements.answerInput.value.trim();
    // Allow empty answer implies "Skip" effectively, but we have a dedicated skip button
    // Decide implementation: Force answer? 
    // Let's allow Next even if empty, treating it as empty answer provided.

    // Use last known question from DOM or we need to store it in state?
    // The previous API call didn't verify the question ID. 
    // Ideally, we should track which question we are answering. 
    // For this simple sequential mock, the history alignment is implicit.
    // We need to know what the QUESTION was.
    // Solution: Store current question text in state when received.

    const currentQuestion = elements.questionText.textContent;
    state.history.push({
        question: currentQuestion,
        answer: answer || "Skipped"
    });

    processStep();
});

elements.skipBtn.addEventListener('click', () => {
    const currentQuestion = elements.questionText.textContent;
    state.history.push({
        question: currentQuestion,
        answer: "Skipped"
    });
    processStep();
});

elements.restartBtn.addEventListener('click', () => {
    state.initialPrompt = '';
    state.history = [];
    elements.initialInput.value = '';
    elements.progressIndicator.style.display = 'none';
    showView('initial');
});

elements.copyBtn.addEventListener('click', () => {
    elements.finalPrompt.select();
    document.execCommand('copy');
    const originalText = elements.copyBtn.textContent;
    elements.copyBtn.textContent = 'Copied!';
    setTimeout(() => elements.copyBtn.textContent = originalText, 2000);
});

// Initialization
showView('initial');
