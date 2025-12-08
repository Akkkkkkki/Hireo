import React, { useEffect, useState } from 'react';
import { performDeepResearch } from '../services/gemini';
import { Application, DeepResearchData } from '../types';
import { Building2, Newspaper, Target, Users, Map, Loader2, Info, RefreshCw, CheckCircle2, AlertTriangle, TrendingUp, ShieldAlert, ArrowRight } from 'lucide-react';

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
        <h3 className="text-xl font-bold text-slate-800">Analyzing {app.context.company} & Your Profile</h3>
        <p className="text-slate-500 mt-2 max-w-md text-center">
            Comparing your resume to the job description, scanning Glassdoor for patterns, and identifying skill gaps...
        </p>
      </div>
    );
  }

  if (error) {
      return (
          <div className="flex flex-col items-center justify-center h-full text-center">
              <p className="text-red-500 mb-4">{error}</p>
              <button onClick={handleResearch} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
                  <RefreshCw className="w-4 h-4" /> Retry Analysis
              </button>
          </div>
      );
  }

  if (!app.researchData) return null;

  const { researchData } = app;
  const gapData = researchData.gapAnalysis;

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-20 max-w-5xl mx-auto">
      
      {/* 1. Header Summary Card */}
      <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex justify-between items-start mb-6">
            <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center shrink-0 border border-indigo-100">
                  <Building2 className="w-7 h-7 text-indigo-600" />
                </div>
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{app.context.company}</h2>
                    <p className="text-sm font-medium text-slate-500">Target Role: <span className="text-slate-800">{app.context.role}</span></p>
                </div>
            </div>
            <button 
                onClick={handleResearch} 
                className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-all" 
                title="Refresh Research"
            >
                <RefreshCw className="w-5 h-5" />
            </button>
        </div>
        <p className="text-slate-600 text-base leading-relaxed border-t border-slate-100 pt-6">
            {researchData.companySummary}
        </p>
      </div>

      {/* 2. Gap Analysis Dashboard */}
      {gapData && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Match Score Card */}
            <div className="md:col-span-3 bg-white p-8 rounded-2xl shadow-sm border border-slate-200 flex flex-col items-center justify-center text-center relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-20"></div>
                
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] mb-8">Resume Match Score</h3>
                
                <div className="relative flex items-center justify-center mb-6">
                     {/* SVG Gauge */}
                     <div className="relative w-48 h-48">
                        <svg className="w-full h-full transform -rotate-90">
                            {/* Background Circle */}
                            <circle 
                                cx="96" cy="96" r="88" 
                                stroke="currentColor" strokeWidth="12" fill="transparent" 
                                className="text-slate-100" 
                            />
                            {/* Progress Circle */}
                            <circle 
                                cx="96" cy="96" r="88" 
                                stroke="currentColor" strokeWidth="12" fill="transparent" 
                                className={`${gapData.matchScore > 75 ? 'text-emerald-500' : gapData.matchScore > 50 ? 'text-amber-500' : 'text-rose-500'}`}
                                strokeDasharray={552.92} // 2 * PI * 88
                                strokeDashoffset={552.92 - (552.92 * gapData.matchScore) / 100}
                                strokeLinecap="round"
                                style={{ transition: 'stroke-dashoffset 1.5s ease-out' }}
                            />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-5xl font-extrabold text-slate-900 tracking-tight">{gapData.matchScore}%</span>
                        </div>
                     </div>
                </div>
                
                <p className="text-slate-500 max-w-lg mx-auto text-sm font-medium">
                    Based on semantic comparison between your resume and the provided Job Description.
                </p>
            </div>

            {/* Missing Keywords Card */}
            <div className="md:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-amber-50 rounded-lg border border-amber-100">
                        <AlertTriangle className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-slate-900">Missing Keywords</h3>
                    </div>
                </div>
                
                {gapData.missingKeywords.length > 0 ? (
                    <div className="flex flex-wrap gap-2.5">
                        {gapData.missingKeywords.map((kw, i) => (
                            <span key={i} className="px-3.5 py-1.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg text-sm font-semibold shadow-sm">
                                {kw}
                            </span>
                        ))}
                    </div>
                ) : (
                    <div className="flex items-center gap-3 text-emerald-700 bg-emerald-50 p-4 rounded-xl border border-emerald-100">
                        <CheckCircle2 className="w-5 h-5" />
                        <span className="font-semibold">Match found! No major keywords missing.</span>
                    </div>
                )}
            </div>

            {/* Strategic Pivots Card */}
            <div className="md:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-blue-50 rounded-lg border border-blue-100">
                        <TrendingUp className="w-5 h-5 text-blue-600" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">Pivot Strategy</h3>
                </div>
                <div className="flex-1 overflow-y-auto pr-1 space-y-3 custom-scrollbar max-h-[200px]">
                    {gapData.strategicPivots.length > 0 ? gapData.strategicPivots.map((pivot, i) => (
                        <div key={i} className="text-sm bg-slate-50 p-3 rounded-lg border border-slate-100">
                            <p className="font-bold text-slate-800 mb-1 text-xs uppercase tracking-wide">{pivot.gap}</p>
                            <p className="text-slate-600 leading-snug text-xs">{pivot.advice}</p>
                        </div>
                    )) : (
                        <div className="h-full flex items-center justify-center text-center">
                             <p className="text-slate-400 text-sm">No critical pivots needed.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
      )}

      {/* 3. Core Values & Industry Context */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
             <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-3">
                <div className="p-2 bg-indigo-50 rounded-lg">
                    <Target className="w-5 h-5 text-indigo-600" /> 
                </div>
                Core Values
             </h3>
             <div className="flex flex-wrap gap-2">
                {researchData.coreValues.map((val, idx) => (
                    <span key={idx} className="px-4 py-2 bg-slate-50 text-slate-700 rounded-lg text-sm font-semibold border border-slate-200">
                        {val}
                    </span>
                ))}
            </div>
          </div>
          
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
             <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-3">
                <div className="p-2 bg-blue-50 rounded-lg">
                    <Info className="w-5 h-5 text-blue-600" /> 
                </div>
                Industry Context
             </h3>
             <p className="text-slate-600 leading-relaxed text-sm">{researchData.industryAnalysis}</p>
          </div>
      </div>

      {/* 4. Interview Process Breakdown */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
         <h3 className="text-lg font-bold text-slate-900 mb-8 flex items-center gap-3">
            <div className="p-2 bg-amber-50 rounded-lg">
                <Map className="w-5 h-5 text-amber-600" /> 
            </div>
            Interview Process Breakdown
         </h3>
         <div className="relative">
            {/* Vertical Line */}
            <div className="absolute left-[19px] top-4 bottom-4 w-0.5 bg-slate-100"></div>
            
            <div className="space-y-8 relative">
                {researchData.interviewProcess.map((stage, idx) => (
                    <div key={idx} className="flex gap-6 group">
                         <div className="flex flex-col items-center relative z-10">
                            <div className="w-10 h-10 rounded-xl bg-white text-indigo-600 font-bold flex items-center justify-center shrink-0 border-2 border-indigo-100 shadow-sm group-last:border-emerald-100 group-last:text-emerald-600">
                                {idx + 1}
                            </div>
                         </div>
                         <div className="flex-1 pt-1">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-1">
                                <h4 className="text-lg font-bold text-slate-900">{stage.name}</h4>
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-50 px-2 py-1 rounded self-start sm:self-auto mt-1 sm:mt-0">{stage.focusArea}</span>
                            </div>
                            <p className="text-slate-600 text-sm leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 mt-2">
                                {stage.description}
                            </p>
                         </div>
                    </div>
                ))}
            </div>
         </div>
      </div>

      {/* 5. Recent News */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
        <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-3">
            <div className="p-2 bg-slate-100 rounded-lg">
                <Newspaper className="w-5 h-5 text-slate-600" /> 
            </div>
            Recent Headlines
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
            {researchData.recentNews.map((news, idx) => (
                <a 
                    key={idx} 
                    href={news.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-4 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-100 hover:border-indigo-100 transition-all group"
                >
                    <span className="text-slate-800 text-sm font-medium group-hover:text-indigo-700 line-clamp-2 pr-4">{news.title}</span>
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-400" />
                </a>
            ))}
        </div>
      </div>

    </div>
  );
};

export default Research;