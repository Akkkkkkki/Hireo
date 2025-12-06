import React, { useState } from 'react';
import { generateTailoredQuestions } from '../services/gemini';
import { Application, Question } from '../types';
import { HelpCircle, Filter, Loader2, Sparkles, Trash2, Globe, BoxSelect } from 'lucide-react';

interface PreparationProps {
  app: Application;
  updateQuestions: (qs: Question[]) => void;
}

const Preparation: React.FC<PreparationProps> = ({ app, updateQuestions }) => {
  const [loading, setLoading] = useState(false);
  const [filterStage, setFilterStage] = useState<string>('All');
  
  // Generator State
  // Use the first available stage from research as default if available
  const initialStage = app.researchData?.interviewProcess?.[0]?.name || '';
  const [genStage, setGenStage] = useState(initialStage);
  const [genType, setGenType] = useState('');
  const [batchSize, setBatchSize] = useState(5);

  const handleGenerate = async (isBatch = false) => {
    setLoading(true);
    try {
      const count = isBatch ? 10 : batchSize;
      const filters = isBatch 
        ? undefined // Holistic batch
        : { stage: genStage, type: genType || undefined };

      const newQs = await generateTailoredQuestions(
        app, 
        count, 
        filters
      );
      updateQuestions([...app.questions, ...newQs]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };
  
  const uniqueStages = Array.from(new Set(app.questions.map(q => q.stage)));
  const filteredQuestions = filterStage === 'All' ? app.questions : app.questions.filter(q => q.stage === filterStage);
  const availableStages = app.researchData?.interviewProcess.map(s => s.name) || [];

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">
      
      {/* Header & Controls */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <div>
                <h2 className="text-2xl font-bold text-slate-900">Question Bank</h2>
                <p className="text-slate-500 text-sm">Tailored questions based on your resume and web research.</p>
            </div>
            <div className="flex items-center gap-3">
                 <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg">
                    <Filter className="w-4 h-4 text-slate-500" />
                    <select 
                        className="bg-transparent text-sm font-medium text-slate-700 outline-none cursor-pointer"
                        value={filterStage}
                        onChange={(e) => setFilterStage(e.target.value)}
                    >
                        <option value="All">All Stages</option>
                        {uniqueStages.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                 </div>
                 <span className="font-mono text-sm text-slate-400">{app.questions.length} Items</span>
            </div>
        </div>

        {/* Generator Panel */}
        <div className="bg-indigo-50 border border-indigo-100 p-5 rounded-xl">
             <div className="flex flex-col md:flex-row items-end gap-4">
                {app.questions.length === 0 ? (
                    <div className="flex-1 flex items-center justify-between w-full">
                        <div>
                            <h4 className="font-bold text-indigo-900">Quick Start</h4>
                            <p className="text-sm text-indigo-700">Generate a holistic set of questions covering all stages.</p>
                        </div>
                         <button 
                            onClick={() => handleGenerate(true)}
                            disabled={loading}
                            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-sm transition-all flex items-center gap-2"
                        >
                            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <BoxSelect className="w-5 h-5" />}
                            Auto-Generate Batch (10)
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
                            <div>
                                <label className="block text-xs font-semibold text-indigo-900 uppercase tracking-wider mb-2">Target Stage</label>
                                <select 
                                    className="w-full px-4 py-2 rounded-lg border-indigo-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm bg-white"
                                    value={genStage}
                                    onChange={(e) => setGenStage(e.target.value)}
                                >
                                    <option value="">Any Stage</option>
                                    {availableStages.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-indigo-900 uppercase tracking-wider mb-2">Type</label>
                                <select 
                                    className="w-full px-4 py-2 rounded-lg border-indigo-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm bg-white"
                                    value={genType}
                                    onChange={(e) => setGenType(e.target.value)}
                                >
                                    <option value="">Mix (Recommended)</option>
                                    <option value="Behavioral">Behavioral</option>
                                    <option value="Technical">Technical</option>
                                    <option value="Situational">Situational</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-indigo-900 uppercase tracking-wider mb-2">Count</label>
                                <select 
                                    className="w-full px-4 py-2 rounded-lg border-indigo-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm bg-white"
                                    value={batchSize}
                                    onChange={(e) => setBatchSize(Number(e.target.value))}
                                >
                                    <option value={3}>3 Questions</option>
                                    <option value={5}>5 Questions</option>
                                    <option value={10}>10 Questions</option>
                                </select>
                            </div>
                        </div>
                        <button 
                            onClick={() => handleGenerate(false)}
                            disabled={loading}
                            className="w-full md:w-auto px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 h-[38px]"
                        >
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                            Generate
                        </button>
                    </>
                )}
             </div>
        </div>
      </div>

      {/* List */}
      <div className="grid gap-4">
        {filteredQuestions.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-2xl border border-slate-200 border-dashed">
                <p className="text-slate-400 mb-2">No questions generated yet.</p>
                <button onClick={() => handleGenerate(true)} className="text-indigo-600 font-medium hover:underline">
                    Generate an initial batch
                </button>
            </div>
        ) : (
            filteredQuestions.map((q) => (
                <div key={q.id} className="bg-white border border-slate-200 rounded-xl p-6 hover:shadow-md transition-all group relative">
                    <div className="flex justify-between items-start mb-3">
                        <div className="flex gap-2 mb-2">
                            <span className="px-2 py-1 bg-slate-100 text-slate-600 text-xs font-bold rounded uppercase tracking-wider">{q.stage}</span>
                            <span className={`px-2 py-1 text-xs font-bold rounded uppercase tracking-wider ${
                                q.difficulty === 'Hard' ? 'bg-rose-50 text-rose-700' :
                                q.difficulty === 'Medium' ? 'bg-amber-50 text-amber-700' :
                                'bg-emerald-50 text-emerald-700'
                            }`}>{q.difficulty}</span>
                            {q.source === 'Web-Sourced' && (
                                <span className="px-2 py-1 bg-blue-50 text-blue-600 text-xs font-bold rounded uppercase tracking-wider flex items-center gap-1">
                                    <Globe className="w-3 h-3" /> Web
                                </span>
                            )}
                        </div>
                        <button 
                            onClick={() => updateQuestions(app.questions.filter(item => item.id !== q.id))}
                            className="text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                    </div>
                    
                    <h3 className="text-xl font-semibold text-slate-900 mb-2 leading-snug">{q.text}</h3>
                    
                    {q.situationalContext && (
                        <div className="mb-4 text-sm text-slate-500 italic border-l-2 border-slate-200 pl-3">
                            Context: {q.situationalContext}
                        </div>
                    )}

                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 mt-4">
                        <div className="flex items-center gap-2 mb-2">
                            <HelpCircle className="w-4 h-4 text-slate-400" />
                            <span className="text-xs font-bold text-slate-500 uppercase">Assessment Criteria</span>
                        </div>
                        <ul className="list-disc pl-5 space-y-1">
                            {q.assessmentCriteria.map((crit, i) => (
                                <li key={i} className="text-sm text-slate-600">{crit}</li>
                            ))}
                        </ul>
                    </div>
                </div>
            ))
        )}
      </div>
    </div>
  );
};

export default Preparation;
