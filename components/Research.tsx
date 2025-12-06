import React, { useEffect, useState } from 'react';
import { performDeepResearch } from '../services/gemini';
import { Application, DeepResearchData } from '../types';
import { Building2, Newspaper, Target, Users, Map, Loader2, Info, RefreshCw, CheckCircle2 } from 'lucide-react';

interface ResearchProps {
  app: Application;
  onResearchComplete: (data: DeepResearchData) => void;
}

const Research: React.FC<ResearchProps> = ({ app, onResearchComplete }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auto-fetch if no data exists
  useEffect(() => {
    if (!app.researchData && !loading && !error) {
      handleResearch();
    }
  }, [app.id]);

  const handleResearch = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await performDeepResearch(app.context);
      onResearchComplete(result);
    } catch (error) {
      console.error("Research failed", error);
      setError("Failed to generate research. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[500px] animate-in fade-in">
        <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-6" />
        <h3 className="text-xl font-bold text-slate-800">Researching {app.context.company}</h3>
        <p className="text-slate-500 mt-2 max-w-md text-center">
            Scanning Glassdoor, LinkedIn, and Industry News for interview patterns...
        </p>
      </div>
    );
  }

  if (error) {
      return (
          <div className="flex flex-col items-center justify-center h-full text-center">
              <p className="text-red-500 mb-4">{error}</p>
              <button onClick={handleResearch} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg">
                  <RefreshCw className="w-4 h-4" /> Retry Analysis
              </button>
          </div>
      );
  }

  if (!app.researchData) return null;

  const { researchData } = app;

  return (
    <div className="space-y-6 animate-in fade-in duration-700 pb-20">
      
      {/* Header Summary */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
                <Building2 className="w-8 h-8 text-indigo-600" />
                <div>
                    <h2 className="text-2xl font-bold text-slate-900">{app.context.company} Profile</h2>
                    <p className="text-sm text-slate-400">Analysis for {app.context.role}</p>
                </div>
            </div>
            <button onClick={handleResearch} className="text-slate-400 hover:text-indigo-600 transition-colors" title="Refresh Research">
                <RefreshCw className="w-5 h-5" />
            </button>
        </div>
        <p className="text-slate-700 text-lg leading-relaxed">{researchData.companySummary}</p>
      </div>

      {/* Full Width Sections for Readability */}
      
      {/* 1. Applicant Profile (Bullet Points) */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
         <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-500" /> Applicant Profile & Fit Analysis
         </h3>
         <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {researchData.candidateProfileAnalysis.map((point, idx) => (
                <li key={idx} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />
                    <span className="text-slate-700">{point}</span>
                </li>
            ))}
         </ul>
      </div>

      {/* 2. Core Values & Industry */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
             <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Target className="w-6 h-6 text-indigo-500" /> Core Values
             </h3>
             <div className="flex flex-wrap gap-2">
                {researchData.coreValues.map((val, idx) => (
                    <span key={idx} className="px-4 py-2 bg-indigo-50 text-indigo-700 rounded-lg text-sm font-medium border border-indigo-100">
                        {val}
                    </span>
                ))}
            </div>
          </div>
          
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
             <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Info className="w-6 h-6 text-blue-500" /> Industry Context
             </h3>
             <p className="text-slate-600 leading-relaxed">{researchData.industryAnalysis}</p>
          </div>
      </div>

      {/* 3. Interview Process Map */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
         <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
            <Map className="w-6 h-6 text-amber-500" /> Interview Process Breakdown
         </h3>
         <div className="space-y-0">
            {researchData.interviewProcess.map((stage, idx) => (
                <div key={idx} className="flex gap-6 group">
                     <div className="flex flex-col items-center">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0 border border-indigo-200 group-last:bg-emerald-100 group-last:text-emerald-700 group-last:border-emerald-200">
                            {idx + 1}
                        </div>
                        {idx !== researchData.interviewProcess.length - 1 && <div className="w-0.5 h-full bg-slate-200 my-2"></div>}
                     </div>
                     <div className="pb-8">
                        <h4 className="text-lg font-bold text-slate-900">{stage.name}</h4>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">{stage.focusArea}</p>
                        <p className="text-slate-600">{stage.description}</p>
                     </div>
                </div>
            ))}
         </div>
      </div>

      {/* 4. Recent News */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
        <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
            <Newspaper className="w-6 h-6 text-slate-600" /> Recent Headlines
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
            {researchData.recentNews.map((news, idx) => (
                <a 
                    key={idx} 
                    href={news.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-100 hover:border-slate-200 transition-all group"
                >
                    <span className="text-slate-800 font-medium group-hover:text-blue-600 line-clamp-2 pr-4">{news.title}</span>
                    <ArrowIcon />
                </a>
            ))}
        </div>
      </div>

    </div>
  );
};

const ArrowIcon = () => (
    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
    </svg>
)

export default Research;
