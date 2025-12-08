import { Type } from "@google/genai";

export interface UserContext {
  role: string;
  company: string;
  experienceLevel: string;
  resumeText: string;
  jobDescription: string;
}

export interface Application {
  id: string;
  context: UserContext;
  researchData: DeepResearchData | null;
  questions: Question[];
  createdAt: number;
}

export interface InterviewStage {
  name: string;
  description: string;
  focusArea: string;
}

export interface GapAnalysis {
  matchScore: number;
  keyStrengths: string[];
  missingKeywords: string[];
  resumeGaps: string[];
  strategicPivots: { gap: string; advice: string }[];
}

export interface DeepResearchData {
  companySummary: string;
  coreValues: string[];
  industryAnalysis: string;
  roleInsights: string;
  interviewProcess: InterviewStage[];
  recentNews: { title: string; url: string }[];
  candidateProfileAnalysis: string[];
  realWorldQuestions: string[];
  gapAnalysis?: GapAnalysis;
}

export interface Question {
  id: string;
  stage: string;
  category: 'Behavioral' | 'Technical' | 'Situational' | 'Cultural' | 'Resume-Based';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  text: string;
  situationalContext?: string;
  assessmentCriteria: string[];
  userNotes?: string;
  source?: 'AI-Generated' | 'Web-Sourced';
  rationale?: string; 
  answerHistory?: Answer[]; 
  audioSrc?: string; // For TTS playback
}

export interface FeedbackMetrics {
  clarity: number;
  relevance: number;
  structure: number; // STAR method adherence, etc.
  completeness: number;
}

export interface Answer {
  questionId: string;
  questionText: string;
  audioBase64?: string;
  feedback?: string;
  score?: number;
  improvedExample?: string;
  timestamp: number;
  // New Fields
  metrics?: FeedbackMetrics;
  keyTakeaways?: string[]; // Bullet points
  durationSeconds?: number; // How long they spoke
}

export interface HolisticFeedback {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  overallScore: number;
  hiringDecision: 'Strong Hire' | 'Hire' | 'Leaning No' | 'No Hire';
}

export enum AppView {
  ONBOARDING = 'ONBOARDING',
  DASHBOARD = 'DASHBOARD',
}

export enum DashboardTab {
  RESEARCH = 'RESEARCH',
  QUESTIONS = 'QUESTIONS',
  PRACTICE = 'PRACTICE',
  LIVE_SIM = 'LIVE_SIM',
}