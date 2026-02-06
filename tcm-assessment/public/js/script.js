// script.js - Frontend logic for TCM Body Constitution Assessment

// DOM Elements
const assessmentForm = document.getElementById('assessmentForm');
const submitBtn = document.getElementById('submitBtn');
const errorMessage = document.getElementById('errorMessage');

// Result page elements
const constitutionType = document.getElementById('constitutionType');
const constitutionScore = document.getElementById('constitutionScore');
const constitutionDescription = document.getElementById('constitutionDescription');
const dietarySuggestions = document.getElementById('dietarySuggestions');
const lifestyleSuggestions = document.getElementById('lifestyleSuggestions');

// Initialize app
function initApp() {
    // Check if we're on the result page
    if (window.location.pathname.includes('result.html')) {
        loadResult();
    } else if (assessmentForm) {
        // Initialize form submission
        assessmentForm.addEventListener('submit', handleFormSubmit);
    }
}

// Handle form submission
async function handleFormSubmit(e) {
    e.preventDefault();
    
    // Show loading state
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="loading"></span> Processing...';
    errorMessage.textContent = '';
    
    try {
        // Collect form data
        const formData = new FormData(assessmentForm);
        const age = formData.get('age');
        const gender = formData.get('gender');
        
        // Collect answers
        const answers = [];
        for (let i = 1; i <= 10; i++) {
            answers.push(parseInt(formData.get(`q${i}`)));
        }
        
        // Validate form data
        if (!age || !gender || answers.some(a => isNaN(a))) {
            throw new Error('Please complete all fields');
        }
        
        // Prepare request data
        const requestData = {
            age,
            gender,
            answers
        };
        
        // Send POST request to API
        const response = await fetch('/api/assess', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestData)
        });
        
        if (!response.ok) {
            throw new Error('Failed to process assessment');
        }
        
        const result = await response.json();
        
        // Store result in session storage
        sessionStorage.setItem('tcmResult', JSON.stringify(result));
        
        // Redirect to result page
        window.location.href = 'result.html';
        
    } catch (error) {
        // Show error message
        errorMessage.textContent = error.message || 'An error occurred. Please try again.';
        
    } finally {
        // Reset button state
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Submit Assessment';
    }
}

// Load result on result page
function loadResult() {
    try {
        // Get result from session storage
        const resultData = sessionStorage.getItem('tcmResult');
        
        if (!resultData) {
            // No result found, redirect to home
            window.location.href = 'index.html';
            return;
        }
        
        const result = JSON.parse(resultData);
        
        // Update result elements
        if (constitutionType) constitutionType.textContent = result.constitution;
        if (constitutionScore) constitutionScore.textContent = `Score: ${result.score}`;
        if (constitutionDescription) constitutionDescription.textContent = result.description;
        
        // Update dietary suggestions
        if (dietarySuggestions && result.suggestions && result.suggestions.dietary) {
            dietarySuggestions.innerHTML = '';
            result.suggestions.dietary.forEach(item => {
                const li = document.createElement('li');
                li.textContent = item;
                dietarySuggestions.appendChild(li);
            });
        }
        
        // Update lifestyle suggestions
        if (lifestyleSuggestions && result.suggestions && result.suggestions.lifestyle) {
            lifestyleSuggestions.innerHTML = '';
            result.suggestions.lifestyle.forEach(item => {
                const li = document.createElement('li');
                li.textContent = item;
                lifestyleSuggestions.appendChild(li);
            });
        }
        
    } catch (error) {
        console.error('Error loading result:', error);
        // Redirect to home if error
        window.location.href = 'index.html';
    }
}

// Helper function to show loading animation
function showLoading(element) {
    const originalContent = element.innerHTML;
    element.innerHTML = '<span class="loading"></span> Loading...';
    element.disabled = true;
    return originalContent;
}

// Helper function to hide loading animation
function hideLoading(element, originalContent) {
    element.innerHTML = originalContent;
    element.disabled = false;
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);