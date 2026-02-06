// assess.js - Vercel Serverless Function for TCM Body Constitution Assessment

const axios = require('axios');

// OpenAI API configuration
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || 'your-openai-api-key';
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

// TCM Constitution Types
const CONSTITUTION_TYPES = {
    BALANCED: {
        name: 'Balanced Constitution',
        description: 'A balanced constitution indicates harmonious energy flow and overall well-being. Individuals with this constitution typically have good energy levels, regular sleep patterns, and balanced digestion.'
    },
    YANG_DEFICIENCY: {
        name: 'Yang Deficiency Constitution',
        description: 'Yang deficiency is characterized by cold sensitivity, low energy, and a preference for warm environments. Individuals may experience cold hands and feet, fatigue, and a weakened immune system.'
    },
    YIN_DEFICIENCY: {
        name: 'Yin Deficiency Constitution',
        description: 'Yin deficiency is marked by heat sensations, dryness, and restlessness. Individuals may experience night sweats, dry skin, and difficulty maintaining hydration.'
    },
    PHLEGM_DAMPNESS: {
        name: 'Phlegm-Dampness Constitution',
        description: 'Phlegm-dampness constitution is characterized by excess moisture and mucus in the body. Individuals may experience weight gain, fatigue, and digestive issues.'
    }
};

// Calculate constitution scores based on answers
function calculateConstitutionScores(answers) {
    // Initialize scores
    const scores = {
        balanced: 0,
        yangDeficiency: 0,
        yinDeficiency: 0,
        phlegmDampness: 0
    };
    
    // Question weightings for each constitution type
    const questionWeightings = {
        // q1: Cold tolerance
        0: { yangDeficiency: 3, balanced: -1 },
        // q2: Energy levels
        1: { balanced: -1, yangDeficiency: 2, yinDeficiency: 1 },
        // q3: Body type
        2: { phlegmDampness: 3, balanced: -1 },
        // q4: Sleep quality
        3: { balanced: -1, yinDeficiency: 2, yangDeficiency: 1 },
        // q5: Digestion
        4: { balanced: -1, phlegmDampness: 2, yangDeficiency: 1 },
        // q6: Heat tolerance
        5: { yinDeficiency: 3, balanced: -1 },
        // q7: Thirst level
        6: { yinDeficiency: 2, balanced: -1 },
        // q8: Skin condition
        7: { yinDeficiency: 2, balanced: -1 },
        // q9: Mood
        8: { yinDeficiency: 1, yangDeficiency: 1, balanced: -1 },
        // q10: Appetite
        9: { yangDeficiency: 2, phlegmDampness: 1, balanced: -1 }
    };
    
    // Calculate scores
    answers.forEach((answer, index) => {
        const weightings = questionWeightings[index];
        
        // Add base score (higher answer = more imbalance)
        if (answer > 0) {
            scores.balanced -= answer;
        }
        
        // Apply specific weightings
        Object.entries(weightings).forEach(([constitution, weight]) => {
            scores[constitution] += answer * weight;
        });
    });
    
    // Ensure balanced score is not negative
    scores.balanced = Math.max(0, scores.balanced);
    
    return scores;
}

// Determine dominant constitution type
function determineConstitutionType(scores) {
    let maxScore = -Infinity;
    let dominantType = 'balanced';
    
    Object.entries(scores).forEach(([type, score]) => {
        if (score > maxScore) {
            maxScore = score;
            dominantType = type;
        }
    });
    
    return {
        type: dominantType,
        score: maxScore
    };
}

// Generate suggestions using OpenAI API
async function generateSuggestions(constitutionType, age, gender) {
    try {
        const constitutionName = CONSTITUTION_TYPES[
            constitutionType.toUpperCase().replace('_', '')
        ]?.name || 'Balanced Constitution';
        
        const prompt = `Generate personalized TCM (Traditional Chinese Medicine) suggestions for a ${age} year old ${gender} with ${constitutionName}. Provide:

1. Dietary recommendations (3-4 specific items)
2. Lifestyle recommendations (3-4 specific items)

The suggestions should be practical, culturally appropriate for Western/Middle Eastern users, and written in clear English.`;
        
        const response = await axios.post(
            OPENAI_API_URL,
            {
                model: 'gpt-3.5-turbo',
                messages: [
                    {
                        role: 'system',
                        content: 'You are a TCM practitioner providing health recommendations for Western/Middle Eastern users.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                max_tokens: 500,
                temperature: 0.7
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${OPENAI_API_KEY}`
                }
            }
        );
        
        const content = response.data.choices[0].message.content;
        
        // Parse suggestions
        const suggestions = {
            dietary: [],
            lifestyle: []
        };
        
        // Simple parsing based on common response format
        const lines = content.split('\n');
        let currentSection = null;
        
        lines.forEach(line => {
            line = line.trim();
            if (line.toLowerCase().includes('dietary')) {
                currentSection = 'dietary';
            } else if (line.toLowerCase().includes('lifestyle')) {
                currentSection = 'lifestyle';
            } else if (line && currentSection && (line.startsWith('-') || line.startsWith('•'))) {
                suggestions[currentSection].push(line.substring(1).trim());
            }
        });
        
        // Fallback suggestions if parsing fails
        if (suggestions.dietary.length === 0) {
            suggestions.dietary = [
                'Balanced diet with plenty of fresh vegetables and fruits',
                'Moderate intake of protein from lean sources',
                'Adequate hydration with water and herbal teas',
                'Limit processed foods and excessive sugar'
            ];
        }
        
        if (suggestions.lifestyle.length === 0) {
            suggestions.lifestyle = [
                'Regular exercise routine tailored to your energy levels',
                'Adequate sleep and rest patterns',
                'Stress management techniques such as meditation or yoga',
                'Regular daily routine with consistent meal times'
            ];
        }
        
        return suggestions;
        
    } catch (error) {
        console.error('Error generating suggestions:', error);
        
        // Fallback suggestions
        return {
            dietary: [
                'Balanced diet with plenty of fresh vegetables and fruits',
                'Moderate intake of protein from lean sources',
                'Adequate hydration with water and herbal teas'
            ],
            lifestyle: [
                'Regular exercise routine tailored to your energy levels',
                'Adequate sleep and rest patterns',
                'Stress management techniques such as meditation or yoga'
            ]
        };
    }
}

// Main handler function
module.exports = async (req, res) => {
    try {
        // Log request
        console.log('Received assessment request:', req.body);
        
        // Validate request
        if (req.method !== 'POST') {
            return res.status(405).json({ error: 'Method not allowed' });
        }
        
        const { age, gender, answers } = req.body;
        
        if (!age || !gender || !answers || !Array.isArray(answers) || answers.length !== 10) {
            return res.status(400).json({ error: 'Invalid request data' });
        }
        
        // Calculate constitution scores
        const scores = calculateConstitutionScores(answers);
        
        // Determine dominant constitution
        const dominantConstitution = determineConstitutionType(scores);
        
        // Map to constitution type name
        let constitutionName = 'Balanced Constitution';
        let constitutionDescription = CONSTITUTION_TYPES.BALANCED.description;
        
        switch (dominantConstitution.type) {
            case 'yangDeficiency':
                constitutionName = CONSTITUTION_TYPES.YANG_DEFICIENCY.name;
                constitutionDescription = CONSTITUTION_TYPES.YANG_DEFICIENCY.description;
                break;
            case 'yinDeficiency':
                constitutionName = CONSTITUTION_TYPES.YIN_DEFICIENCY.name;
                constitutionDescription = CONSTITUTION_TYPES.YIN_DEFICIENCY.description;
                break;
            case 'phlegmDampness':
                constitutionName = CONSTITUTION_TYPES.PHLEGM_DAMPNESS.name;
                constitutionDescription = CONSTITUTION_TYPES.PHLEGM_DAMPNESS.description;
                break;
        }
        
        // Generate suggestions
        const suggestions = await generateSuggestions(dominantConstitution.type, age, gender);
        
        // Prepare response
        const response = {
            constitution: constitutionName,
            score: dominantConstitution.score,
            description: constitutionDescription,
            suggestions,
            scores // Include all scores for debugging
        };
        
        // Log response
        console.log('Assessment response:', response);
        
        // Return response
        res.status(200).json(response);
        
    } catch (error) {
        // Log error
        console.error('Assessment error:', error);
        
        // Return error response
        res.status(500).json({ 
            error: 'An error occurred during assessment',
            message: error.message 
        });
    }
};