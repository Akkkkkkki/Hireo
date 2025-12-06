import { GoogleGenAI, Type } from "@google/genai";
import { DeepResearchData, Question, UserContext, Application } from "../types";

const apiKey = process.env.API_KEY;
const ai = new GoogleGenAI({ apiKey });

// --- Helper for Audio Encoding ---
function fileToGenerativePart(base64Data: string, mimeType: string) {
  return {
    inlineData: {
      data: base64Data,
      mimeType
    },
  };
}

// --- Deep Research (Simulated Scraping) ---
export const performDeepResearch = async (context: UserContext): Promise<DeepResearchData> => {
  const { company, role, resumeText, jobDescription } = context;
  
  // 1. Search Grounding - Explicitly looking for interview experiences
  const searchPrompt = `
    Research the interview process for ${role} at ${company}.
    
    CRITICAL SEARCH TASKS:
    1. Search for "interview experiences", "questions asked", and "hiring process" on sites like Glassdoor, Reddit, Blind, and LinkedIn for this specific role/company.
    2. Find the company's core values.
    3. Look for recent news impacting their hiring.
    4. Analyze the Job Description Context: "${jobDescription.slice(0, 200)}..."
  `;

  const searchResponse = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: searchPrompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const rawSearchData = searchResponse.text;
  const groundingChunks = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  
  const recentNews = groundingChunks
    .filter((c: any) => c.web?.uri && c.web?.title)
    .map((c: any) => ({ title: c.web.title, url: c.web.uri }))
    .slice(0, 5);

  // 2. Structured Analysis
  const analysisPrompt = `
    You are a senior headhunter. Analyze the gathered search data and the candidate's resume.
    
    Candidate Resume: "${resumeText.slice(0, 500)}..."
    Web Search Data: ${rawSearchData}

    Tasks:
    1. Extract a list of REAL interview questions mentioned in the web search data (if any).
    2. Define the interview stages clearly.
    3. Create a bulleted profile of the "Ideal Candidate" vs "This Candidate".
    
    Output JSON.
  `;

  const structureResponse = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: analysisPrompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          companySummary: { type: Type.STRING },
          coreValues: { type: Type.ARRAY, items: { type: Type.STRING } },
          industryAnalysis: { type: Type.STRING },
          roleInsights: { type: Type.STRING },
          interviewProcess: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                focusArea: { type: Type.STRING },
              }
            }
          },
          candidateProfileAnalysis: { type: Type.ARRAY, items: { type: Type.STRING }, description: "List of bullet points analyzing fit." },
          realWorldQuestions: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Actual questions found in the search text." }
        }
      }
    }
  });

  const structured = JSON.parse(structureResponse.text);

  return {
    ...structured,
    recentNews,
  };
};

// --- Question Generation ---
export const generateTailoredQuestions = async (
    app: Application,
    count: number,
    filters?: { stage?: string; type?: string }
  ): Promise<Question[]> => {
  
  const { context, researchData } = app;

  const focusPrompt = filters?.stage 
    ? `Focus specifically on the '${filters.stage}' stage.` 
    : "Generate a holistic set covering all interview stages found in the research.";
    
  const typePrompt = filters?.type
    ? `Generate only '${filters.type}' questions.`
    : "Generate a mix of Behavioral, Technical, Situational, and Cultural questions.";

  // We feed the "real world questions" found in research back into the prompt to inspire the model
  const realQuestionsContext = researchData?.realWorldQuestions?.length 
    ? `Known questions asked at this company: ${JSON.stringify(researchData.realWorldQuestions)}. Use these as inspiration or include them if relevant.`
    : "";

  const prompt = `
    Generate ${count} interview questions for a ${context.experienceLevel} ${context.role} at ${context.company}.
    
    Context:
    - Job Description: "${context.jobDescription.slice(0, 300)}..."
    - Resume Analysis: Look for gaps or pivots in: "${context.resumeText.slice(0, 500)}..."
    - ${realQuestionsContext}
    
    Instructions:
    1. ${focusPrompt}
    2. ${typePrompt}
    3. IMPORTANT: KEEP THE 'text' CONCISE. It should be the actual question spoken by the interviewer (1-2 sentences max). 
    4. If the question requires setup (e.g. "Imagine you are designing..."), put that in 'situationalContext', NOT in 'text'.
    5. 'assessmentCriteria' must be a list of specific things the interviewer checks for.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            stage: { type: Type.STRING },
            category: { type: Type.STRING, enum: ['Behavioral', 'Technical', 'Situational', 'Cultural', 'Resume-Based'] },
            difficulty: { type: Type.STRING, enum: ['Easy', 'Medium', 'Hard'] },
            text: { type: Type.STRING, description: "The direct question, short and punchy." },
            situationalContext: { type: Type.STRING, description: "Optional background info or scenario setup." },
            assessmentCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
          }
        }
      }
    }
  });

  const questions = JSON.parse(response.text);
  return questions.map((q: any, i: number) => ({
    ...q, 
    id: `gen-${Date.now()}-${i}`,
    source: researchData?.realWorldQuestions?.some(rq => rq.includes(q.text)) ? 'Web-Sourced' : 'AI-Generated'
  }));
};

// --- Feedback on Answer ---
export const evaluateAnswer = async (question: Question, audioBase64: string): Promise<{
    feedback: string;
    score: number;
    improvedExample: string;
}> => {
  
  const base64Data = audioBase64.split(',')[1] || audioBase64;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: {
      parts: [
        { text: `Evaluate this candidate's audio answer to: "${question.text}"\nContext: ${question.situationalContext || 'N/A'}\nCriteria: ${question.assessmentCriteria.join(', ')}\n\nProvide constructive feedback, a score out of 10, and a better phrasing.` },
        fileToGenerativePart(base64Data, "audio/wav")
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          feedback: { type: Type.STRING },
          score: { type: Type.INTEGER },
          improvedExample: { type: Type.STRING },
        }
      }
    }
  });

  return JSON.parse(response.text);
};