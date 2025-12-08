import { GoogleGenAI, Type, Modality } from "@google/genai";
import { DeepResearchData, Question, UserContext, Application, Answer, HolisticFeedback } from "../types";

const apiKey = process.env.API_KEY;
const ai = new GoogleGenAI({ apiKey });

// --- Helper for Audio Encoding/Decoding ---
function fileToGenerativePart(base64Data: string, mimeType: string) {
  return {
    inlineData: {
      data: base64Data,
      mimeType
    },
  };
}

// --- Text to Speech (TTS) ---
export const generateSpeech = async (text: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: { parts: [{ text }] },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' }, // Professional tone
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("No audio generated");
    
    // Return base64 string directly to be used in Audio source
    return `data:audio/wav;base64,${base64Audio}`;
  } catch (error) {
    console.error("TTS generation failed:", error);
    return "";
  }
};

// --- Deep Research (Simulated Scraping + Gap Analysis) ---
export const performDeepResearch = async (context: UserContext): Promise<DeepResearchData> => {
  const { company, role, resumeText, jobDescription } = context;
  
  // 1. Gather External Info - TARGETED SEARCH
  const searchPrompt = `
    Research the interview process for ${role} at ${company}.
    
    CRITICAL SOURCE TARGETS:
    - TeamBlind (Blind)
    - Glassdoor (Interview section)
    - Reddit (r/csmajors, r/experienceddevs, r/cscareerquestions)
    - 1point3acres (if accessible)
    - Levels.fyi
    
    TASK:
    1. Find specific, real-world questions recently asked.
    2. Identify the specific interview loops (e.g. "2 Leetcode Mediums", "System Design (Twitter Clone)").
    3. Find company values.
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

  // 2. Analyze Internal Fit (Resume vs JD) + Structure External Data
  const analysisPrompt = `
    You are a senior headhunter. 
    
    INPUTS:
    1. Job Description: "${jobDescription.slice(0, 800)}..."
    2. Candidate Resume: "${resumeText.slice(0, 800)}..."
    3. Web Search Data about Company: ${rawSearchData}

    Perform two tasks:
    Task A: Structure the web search data (Process, Values, Questions).
    Task B: Perform a Gap Analysis (Resume vs JD).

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
          // Task A Fields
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
          candidateProfileAnalysis: { type: Type.ARRAY, items: { type: Type.STRING } },
          realWorldQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          
          // Task B Fields (Gap Analysis)
          gapAnalysis: {
            type: Type.OBJECT,
            properties: {
                matchScore: { type: Type.INTEGER, description: "0 to 100 integer representing fit" },
                keyStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Specific skills/terms in JD missing from Resume" },
                resumeGaps: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Potential red flags or experience gaps" },
                strategicPivots: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            gap: { type: Type.STRING },
                            advice: { type: Type.STRING, description: "How to explain this gap in an interview" }
                        }
                    }
                }
            }
          }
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

  const realQuestionsContext = researchData?.realWorldQuestions?.length 
    ? `PRIORITIZE these real-world questions found online: ${JSON.stringify(researchData.realWorldQuestions)}` 
    : "";

  const focusPrompt = filters?.stage 
    ? `Focus specifically on the '${filters.stage}' stage.` 
    : "Generate a holistic set covering all interview stages.";
    
  const typePrompt = filters?.type
    ? `Generate only '${filters.type}' questions.`
    : "Generate a mix of Behavioral, Technical, Situational, and Cultural questions.";

  const prompt = `
    Generate ${count} interview questions for a ${context.experienceLevel} ${context.role} at ${context.company}.
    
    Inputs:
    - Job Description: "${context.jobDescription.slice(0, 300)}..."
    - Resume: "${context.resumeText.slice(0, 1000)}..."
    - Real World Questions: ${realQuestionsContext}
    
    Instructions:
    1. ${focusPrompt}
    2. ${typePrompt}
    3. If you use a question from the Real World list, mark source as 'Web-Sourced'.
    4. KEEP THE 'text' CONCISE.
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
            rationale: { type: Type.STRING },
            source: { type: Type.STRING, enum: ['AI-Generated', 'Web-Sourced'] }
          }
        }
      }
    }
  });

  const questions = JSON.parse(response.text);
  
  return questions.map((q: any, i: number) => ({
      ...q, 
      id: `gen-${Date.now()}-${i}`,
  }));
};

// --- Single Answer Evaluation (Detailed) ---
export const evaluateAnswer = async (question: Question, audioBase64: string): Promise<Answer> => {
  
  const base64Data = audioBase64.split(',')[1] || audioBase64;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: {
      parts: [
        { text: `Evaluate this candidate's audio answer to: "${question.text}"
          Context: ${question.situationalContext || 'N/A'}
          Criteria: ${question.assessmentCriteria.join(', ')}
          
          TASK:
          1. Evaluate adherence to STAR method (if behavioral).
          2. Score Clarity, Relevance, Structure, Completeness (0-100).
          3. Provide 3 key bullet points for improvement.` 
        },
        fileToGenerativePart(base64Data, "audio/wav")
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          feedback: { type: Type.STRING, description: "Main summary feedback" },
          score: { type: Type.INTEGER, description: "Overall 0-10" },
          improvedExample: { type: Type.STRING },
          keyTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
          metrics: {
            type: Type.OBJECT,
            properties: {
                clarity: { type: Type.INTEGER },
                relevance: { type: Type.INTEGER },
                structure: { type: Type.INTEGER },
                completeness: { type: Type.INTEGER }
            }
          }
        }
      }
    }
  });

  const analysis = JSON.parse(response.text);
  
  return {
      questionId: question.id,
      questionText: question.text,
      timestamp: Date.now(),
      feedback: analysis.feedback,
      score: analysis.score,
      improvedExample: analysis.improvedExample,
      metrics: analysis.metrics,
      keyTakeaways: analysis.keyTakeaways
  };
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