import { GoogleGenAI, Type } from "@google/genai";
import { DeepResearchData, Question, UserContext, Application, Answer, HolisticFeedback } from "../types";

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

  const analysisPrompt = `
    You are a senior headhunter. Analyze the gathered search data and the candidate's resume.
    
    Candidate Resume: "${resumeText.slice(0, 500)}..."
    Web Search Data: ${rawSearchData}

    Tasks:
    1. Extract a list of REAL interview questions mentioned in the web search data.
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

  const realQuestionsContext = researchData?.realWorldQuestions?.length 
    ? `Known questions asked at this company: ${JSON.stringify(researchData.realWorldQuestions)}`
    : "";

  const prompt = `
    Generate ${count} interview questions for a ${context.experienceLevel} ${context.role} at ${context.company}.
    
    CRITICAL CONTEXT SOURCES:
    1. Job Description: "${context.jobDescription.slice(0, 300)}..."
    2. Resume: "${context.resumeText.slice(0, 1000)}..."
    3. Real-World Data: ${realQuestionsContext}
    
    Instructions:
    1. ${focusPrompt}
    2. ${typePrompt}
    3. INTEGRATE CONTEXT: 
       - If a question is generated because of a resume gap, pivot, or specific skill, mention it in 'rationale'.
       - If a question is from the Real-World Data, mark 'source' as 'Web-Sourced' and mention the likely forum in 'rationale'.
    4. KEEP THE 'text' CONCISE (1-2 sentences). Put context in 'situationalContext'.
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
            text: { type: Type.STRING },
            situationalContext: { type: Type.STRING },
            assessmentCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
            rationale: { type: Type.STRING, description: "Why this question was generated (e.g. 'Found on Glassdoor', 'Probing resume gap')." },
          }
        }
      }
    }
  });

  const questions = JSON.parse(response.text);
  
  // Post-process to ensure source is correctly flagged if the model missed it but rationale implies it
  return questions.map((q: any, i: number) => {
    const isWeb = q.rationale?.toLowerCase().includes('glassdoor') || 
                  q.rationale?.toLowerCase().includes('reddit') || 
                  q.rationale?.toLowerCase().includes('blind') ||
                  researchData?.realWorldQuestions?.some(rq => rq.includes(q.text));
                  
    return {
      ...q, 
      id: `gen-${Date.now()}-${i}`,
      source: isWeb ? 'Web-Sourced' : 'AI-Generated'
    };
  });
};

// --- Single Answer Evaluation ---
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

// --- Holistic Session Feedback ---
export const generateHolisticFeedback = async (answers: Answer[]): Promise<HolisticFeedback> => {
  const summary = answers.map(a => `Q: ${a.questionText}\nScore: ${a.score}\nFeedback: ${a.feedback}`).join('\n---\n');
  
  const prompt = `
    You are a Hiring Manager. You just conducted a mock interview.
    Here is the summary of the questions asked and the feedback generated for each answer:
    
    ${summary}
    
    Generate a holistic report card for this candidate.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
          overallScore: { type: Type.INTEGER, description: "Average score out of 10" },
          hiringDecision: { type: Type.STRING, enum: ['Strong Hire', 'Hire', 'Leaning No', 'No Hire'] },
        }
      }
    }
  });

  return JSON.parse(response.text);
};
