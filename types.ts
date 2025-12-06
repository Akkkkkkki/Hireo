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

export interface DeepResearchData {
  companySummary: string;
  coreValues: string[];
  industryAnalysis: string;
  roleInsights: string;
  interviewProcess: InterviewStage[];
  recentNews: { title: string; url: string }[];
  candidateProfileAnalysis: string[];
  realWorldQuestions: string[];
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
  rationale?: string; // Why this was generated (e.g. "Based on CV gap")
  answerHistory?: Answer[]; // Store last 3 answers
}

export interface Answer {
  questionId: string;
  questionText: string;
  audioBase64?: string;
  feedback?: string;
  score?: number;
  improvedExample?: string;
  timestamp: number;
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
}
