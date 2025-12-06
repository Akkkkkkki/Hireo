import { Type } from "@google/genai";

export interface UserContext {
  role: string;
  company: string;
  experienceLevel: string;
  resumeText: string;
  jobDescription: string; // Added back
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
  candidateProfileAnalysis: string[]; // Changed to array for bullets
  realWorldQuestions: string[]; // New: Questions found via search
}

export interface Question {
  id: string;
  stage: string;
  category: 'Behavioral' | 'Technical' | 'Situational' | 'Cultural' | 'Resume-Based';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  text: string;
  situationalContext?: string; // New: Separated context from question
  assessmentCriteria: string[]; // Changed to array for bullets
  userNotes?: string;
  source?: 'AI-Generated' | 'Web-Sourced'; // To indicate if it came from Glassdoor/Web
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
