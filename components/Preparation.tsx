import React, { useState } from 'react';
import { generateTailoredQuestions } from '../services/gemini';
import { Application, Question } from '../types';
import { HelpCircle, Filter, Loader2, Sparkles, Trash2, Globe, BoxSelect, ChevronDown, ChevronRight, User, AlertCircle, History } from 'lucide-react';

interface PreparationProps {
  app: Application;
  updateQuestions: (qs: Question[]) => void;
}

const Preparation: React.FC<PreparationProps> = ({ app, updateQuestions }) => {
  const [loading, setLoading] = useState(false);
  const [filterStage, setFilterStage] = useState<string>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  // Generator State
  const initialStage = app.researchData?.interviewProcess?.[0]?.name || '';
  const [genStage, setGenStage] = useState(initialStage);
  const [genType, setGenType] = useState('');
  const [batchSize, setBatchSize] = useState(5);

  const handleGenerate = async (isBatch = false) => {
    setLoading(true);
    try {
      const count = isBatch ? 10 : batchSize;
      const filters = isBatch ? undefined : { stage: genStage, type: genType || undefined };

      const newQs = await generateTailoredQuestions(app, count, filters);
      updateQuestions([...app.questions, ...newQs]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };
  
  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const deleteQuestion = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    updateQuestions(app.questions.filter(item => item.id !== id));
  };

  const uniqueStages = Array.from(new Set(app.questions.map(q => q.stage)));
  const filteredQuestions = filterStage === 'All' ? app.questions : app.questions.filter(q => q.stage === filterStage);
  const availableStages = app.researchData?.interviewProcess.map(s => s.name) || [];

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-500 pb-20">
      
      {/* Header & Controls */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-6">
            <div>
                <h2 className="text-2xl font-bold text-slate-900">Question Bank</h2>
                <p className="text-slate-500 text-sm">Review, organize, and study your targeted questions.</p>
            </div>
            
            {/* Filter */}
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
                 <span className="font-mono text-sm text-slate-400 bg-slate-100 px-2 py-1 rounded">{app.questions.length}</span>
            </div>
        </div>

        {/* Generator Panel */}
        <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-xl">
             <div className="flex flex-col md:flex-row items-center gap-4">
                <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-3 w-full">
                    <div className="col-span-2 md:col-span-1">
                        <select 
                            className="w-full px-3 h-10 rounded-lg border-indigo-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm bg-white"
                            value={genStage}
                            onChange={(e) => setGenStage(e.target.value)}
                        >
                            <option value="">Any Stage</option>
                            {availableStages.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <select 
                        className="w-full px-3 h-10 rounded-lg border-indigo-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm bg-white"
                        value={genType}
                        onChange={(e) => setGenType(e.target.value)}
                    >
                        <option value="">Mix Type</option>
                        <option value="Behavioral">Behavioral</option>
                        <option value="Technical">Technical</option>
                        <option value="Situational">Situational</option>
                    </select>
                    <select 
                        className="w-full px-3 h-10 rounded-lg border-indigo-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm bg-white"
                        value={batchSize}
                        onChange={(e) => setBatchSize(Number(e.target.value))}
                    >
                        <option value={3}>3 Qs</option>
                        <option value={5}>5 Qs</option>
                        <option value={10}>10 Qs</option>
                    </select>
                    <button 
                        onClick={() => handleGenerate(false)}
                        disabled={loading}
                        className="w-full px-4 h-10 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 text-sm"
                    >
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        Generate
                    </button>
                </div>
                
                <div className="hidden md:block w-px h-10 bg-indigo-200"></div>

                <button 
                    onClick={() => handleGenerate(true)}
                    disabled={loading}
                    className="w-full md:w-auto px-4 h-10 bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-semibold rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 text-sm whitespace-nowrap"
                >
                    <BoxSelect className="w-4 h-4" />
                    Auto-Batch (10)
                </button>
             </div>
        </div>
      </div>

      {/* Compact List View */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="grid grid-cols-12 gap-4 p-4 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
            <div className="col-span-1 text-center">#</div>
            <div className="col-span-6 md:col-span-7">Question</div>
            <div className="col-span-3 md:col-span-2">Tags</div>
            <div className="col-span-2 text-right">Actions</div>
        </div>

        {filteredQuestions.length === 0 ? (
             <div className="p-10 text-center text-slate-400 italic">No questions found. Generate some above.</div>
        ) : (
            <div className="divide-y divide-slate-100">
                {filteredQuestions.map((q, idx) => (
                    <div key={q.id} className="group hover:bg-indigo-50/30 transition-colors">
                        <div 
                            onClick={() => toggleExpand(q.id)}
                            className="grid grid-cols-12 gap-4 p-4 items-center cursor-pointer"
                        >
                            <div className="col-span-1 text-center text-slate-400 font-mono text-xs">{idx + 1}</div>
                            
                            <div className="col-span-6 md:col-span-7">
                                <p className="font-medium text-slate-800 text-sm md:text-base line-clamp-1 group-hover:text-indigo-700 transition-colors">
                                    {q.text}
                                </p>
                                {q.rationale && (
                                    <div className="flex items-center gap-1 mt-1">
                                        {q.source === 'Web-Sourced' ? <Globe className="w-3 h-3 text-blue-400" /> : <User className="w-3 h-3 text-purple-400" />}
                                        <p className="text-xs text-slate-400 truncate max-w-md">{q.rationale}</p>
                                    </div>
                                )}
                            </div>

                            <div className="col-span-3 md:col-span-2 flex flex-wrap gap-1">
                                <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-bold rounded uppercase whitespace-nowrap">{q.stage}</span>
                                <span className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase whitespace-nowrap ${
                                    q.difficulty === 'Hard' ? 'bg-rose-50 text-rose-700' :
                                    q.difficulty === 'Medium' ? 'bg-amber-50 text-amber-700' :
                                    'bg-emerald-50 text-emerald-700'
                                }`}>{q.difficulty}</span>
                            </div>

                            <div className="col-span-2 flex items-center justify-end gap-2">
                                <button 
                                    onClick={(e) => deleteQuestion(e, q.id)}
                                    className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors opacity-0 group-hover:opacity-100"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                                {expandedId === q.id ? <ChevronDown className="w-4 h-4 text-indigo-500" /> : <ChevronRight className="w-4 h-4 text-slate-300" />}
                            </div>
                        </div>

                        {expandedId === q.id && (
                            <div className="px-6 md:px-16 pb-8 pt-2 animate-in slide-in-from-top-2 duration-200 cursor-default">
                                <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 shadow-sm relative">
                                    <div className="absolute top-0 left-6 w-0 h-0 border-l-8 border-r-8 border-b-8 border-transparent border-b-slate-200 -mt-2"></div>
                                    
                                    {/* Full Question Text */}
                                    <div className="mb-6">
                                        <h4 className="text-lg font-semibold text-slate-900 leading-snug">{q.text}</h4>
                                    </div>

                                    <div className="space-y-4">
                                        {q.situationalContext && (
                                            <div className="flex gap-3">
                                                <AlertCircle className="w-5 h-5 text-indigo-500 shrink-0" />
                                                <div>
                                                    <h5 className="text-xs font-bold text-indigo-900 uppercase mb-1">Context</h5>
                                                    <p className="text-sm text-slate-700 leading-relaxed">{q.situationalContext}</p>
                                                </div>
                                            </div>
                                        )}
                                        
                                        <div className="flex gap-3">
                                            <HelpCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                                            <div>
                                                <h5 className="text-xs font-bold text-emerald-900 uppercase mb-1">Assessment Criteria</h5>
                                                <ul className="list-disc pl-4 space-y-1">
                                                    {q.assessmentCriteria.map((c, i) => (
                                                        <li key={i} className="text-sm text-slate-700">{c}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>

                                        {q.rationale && (
                                            <div className="pt-3 border-t border-slate-200 mt-2">
                                                <p className="text-xs text-slate-400 italic">Generated rationale: {q.rationale}</p>
                                            </div>
                                        )}
                                        
                                        {/* History Section */}
                                        {q.answerHistory && q.answerHistory.length > 0 && (
                                            <div className="pt-4 border-t border-slate-200 mt-4">
                                                <div className="flex items-center gap-2 mb-3">
                                                    <History className="w-4 h-4 text-slate-400" />
                                                    <h5 className="text-xs font-bold text-slate-500 uppercase">Recent Practice History</h5>
                                                </div>
                                                <div className="grid gap-3">
                                                    {q.answerHistory.map((ans, i) => (
                                                        <div key={i} className="bg-white border border-slate-200 p-3 rounded-lg flex flex-col gap-1">
                                                            <div className="flex justify-between items-center">
                                                                <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                                                                    (ans.score || 0) >= 8 ? 'bg-emerald-100 text-emerald-700' :
                                                                    (ans.score || 0) >= 5 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                                                }`}>
                                                                    Score: {ans.score}/10
                                                                </span>
                                                                <span className="text-xs text-slate-400">
                                                                    {new Date(ans.timestamp).toLocaleDateString()}
                                                                </span>
                                                            </div>
                                                            <p className="text-sm text-slate-600 line-clamp-2">{ans.feedback}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        )}
      </div>
    </div>
  );
};

export default Preparation;
