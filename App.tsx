import React, { useState } from 'react';
import { AppView, DashboardTab, UserContext, Question, Application, DeepResearchData, Answer } from './types';
import Onboarding from './components/Onboarding';
import Research from './components/Research';
import Preparation from './components/Preparation';
import PracticeSession from './components/PracticeSession';
import LiveInterview from './components/LiveInterview';
import { LayoutDashboard, BookOpen, Mic2, Briefcase, PlusCircle, ChevronDown, Check, Zap } from 'lucide-react';

function App() {
  const [view, setView] = useState<AppView>(AppView.ONBOARDING);
  const [tab, setTab] = useState<DashboardTab>(DashboardTab.RESEARCH);
  
  // State for multiple applications
  const [applications, setApplications] = useState<Application[]>([]);
  const [currentAppId, setCurrentAppId] = useState<string | null>(null);
  const [showAppSwitcher, setShowAppSwitcher] = useState(false);

  const currentApp = applications.find(a => a.id === currentAppId);

  const handleOnboardingComplete = (data: UserContext) => {
    const newApp: Application = {
        id: Date.now().toString(),
        context: data,
        researchData: null,
        questions: [],
        createdAt: Date.now()
    };
    setApplications([...applications, newApp]);
    setCurrentAppId(newApp.id);
    setView(AppView.DASHBOARD);
    setTab(DashboardTab.RESEARCH); // Start with research
  };

  const handleCreateNewApp = () => {
    setView(AppView.ONBOARDING);
    setShowAppSwitcher(false);
  };

  const handleSwitchApp = (id: string) => {
    setCurrentAppId(id);
    setShowAppSwitcher(false);
    setView(AppView.DASHBOARD);
    setTab(DashboardTab.RESEARCH);
  };

  // State Updaters for the Current App
  const updateResearch = (data: DeepResearchData) => {
    if (!currentAppId) return;
    setApplications(prev => prev.map(app => 
        app.id === currentAppId ? { ...app, researchData: data } : app
    ));
  };

  const updateQuestions = (qs: Question[]) => {
    if (!currentAppId) return;
    setApplications(prev => prev.map(app => 
        app.id === currentAppId ? { ...app, questions: qs } : app
    ));
  };

  const updateQuestionNote = (id: string, note: string) => {
    if (!currentAppId || !currentApp) return;
    const updatedQs = currentApp.questions.map(q => q.id === id ? { ...q, userNotes: note } : q);
    updateQuestions(updatedQs);
  };

  const handleSaveAnswer = (answer: Answer) => {
    if (!currentAppId) return;
    setApplications(prev => prev.map(app => {
        if (app.id !== currentAppId) return app;
        return {
            ...app,
            questions: app.questions.map(q => {
                if (q.id !== answer.questionId) return q;
                // Keep last 3 answers, newest first
                const newHistory = [answer, ...(q.answerHistory || [])].slice(0, 3);
                return { ...q, answerHistory: newHistory };
            })
        };
    }));
  };

  if (view === AppView.ONBOARDING) {
    return <Onboarding 
        onComplete={handleOnboardingComplete} 
        onCancel={applications.length > 0 ? () => setView(AppView.DASHBOARD) : undefined}
        isFirstApp={applications.length === 0}
    />;
  }

  if (!currentApp) return null; // Should not happen if logic is correct

  // Dashboard Layout
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 font-sans text-slate-900">
      {/* Sidebar */}
      <div className="w-72 bg-slate-900 flex flex-col hidden md:flex z-10 shadow-xl relative text-slate-300">
        <div className="p-6 border-b border-slate-800">
            <h1 className="text-xl font-extrabold text-white flex items-center gap-2 tracking-tight">
                <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-indigo-900/20">
                    <Briefcase className="w-5 h-5" />
                </div>
                Hireo
            </h1>
        </div>
        
        <div className="p-4 flex-1 overflow-y-auto">
            {/* App Switcher */}
            <div className="mb-8 relative">
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-2 px-1">Current Target</p>
                <button 
                    onClick={() => setShowAppSwitcher(!showAppSwitcher)}
                    className="w-full px-4 py-3 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700/50 flex items-center justify-between group transition-all shadow-sm"
                >
                    <div className="text-left overflow-hidden">
                        <p className="font-bold text-white text-sm truncate">{currentApp.context.company}</p>
                        <p className="text-xs text-slate-400 truncate">{currentApp.context.role}</p>
                    </div>
                    <ChevronDown className="w-4 h-4 text-slate-500 group-hover:text-white" />
                </button>

                {/* Dropdown */}
                {showAppSwitcher && (
                    <div className="absolute top-full left-0 w-full mt-2 bg-slate-800 rounded-xl shadow-2xl border border-slate-700 overflow-hidden z-20 animate-in fade-in zoom-in-95">
                        {applications.map(app => (
                            <button 
                                key={app.id}
                                onClick={() => handleSwitchApp(app.id)}
                                className={`w-full px-4 py-3 text-left flex items-center justify-between hover:bg-slate-700 border-b border-slate-700/50 last:border-0 ${app.id === currentAppId ? 'bg-slate-700/50' : ''}`}
                            >
                                <div>
                                    <p className={`text-sm font-bold ${app.id === currentAppId ? 'text-indigo-400' : 'text-slate-200'}`}>{app.context.company}</p>
                                    <p className="text-xs text-slate-500">{app.context.role}</p>
                                </div>
                                {app.id === currentAppId && <Check className="w-4 h-4 text-indigo-400" />}
                            </button>
                        ))}
                        <button 
                            onClick={handleCreateNewApp}
                            className="w-full px-4 py-3 text-left text-sm font-semibold text-indigo-400 hover:bg-indigo-900/20 flex items-center gap-2"
                        >
                            <PlusCircle className="w-4 h-4" /> New Application
                        </button>
                    </div>
                )}
            </div>

            <nav className="space-y-1">
                <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-2 px-2 pt-2">Preparation</div>
                <button 
                    onClick={() => setTab(DashboardTab.RESEARCH)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${tab === DashboardTab.RESEARCH ? 'bg-indigo-600/10 text-indigo-400' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
                >
                    <BookOpen className="w-4 h-4" /> Research
                </button>
                <button 
                    onClick={() => setTab(DashboardTab.QUESTIONS)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${tab === DashboardTab.QUESTIONS ? 'bg-indigo-600/10 text-indigo-400' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
                >
                    <LayoutDashboard className="w-4 h-4" /> Question Bank
                    <span className="ml-auto text-xs bg-slate-800 text-slate-400 py-0.5 px-2 rounded-full">{currentApp.questions.length}</span>
                </button>

                <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-2 px-2 pt-6">Simulation</div>
                <button 
                    onClick={() => setTab(DashboardTab.PRACTICE)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${tab === DashboardTab.PRACTICE ? 'bg-indigo-600/10 text-indigo-400' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
                >
                    <Mic2 className="w-4 h-4" /> Q&A Drills
                </button>
                <button 
                    onClick={() => setTab(DashboardTab.LIVE_SIM)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${tab === DashboardTab.LIVE_SIM ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
                >
                    <Zap className="w-4 h-4 fill-white" /> Live Interview
                </button>
            </nav>
        </div>
        
        <div className="p-6 border-t border-slate-800">
            <div className="flex items-center gap-3 text-slate-500 text-xs">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                <span>Systems Operational</span>
            </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto bg-slate-50/50">
        {/* Mobile Header */}
        <div className="md:hidden bg-white p-4 border-b border-slate-200 flex justify-between items-center sticky top-0 z-20 shadow-sm">
            <span className="font-bold text-slate-900 text-lg">Hireo</span>
            <div className="flex gap-4">
                <button onClick={() => setTab(DashboardTab.RESEARCH)} className={tab === DashboardTab.RESEARCH ? 'text-indigo-600' : 'text-slate-400'}><BookOpen className="w-6 h-6"/></button>
                <button onClick={() => setTab(DashboardTab.LIVE_SIM)} className={tab === DashboardTab.LIVE_SIM ? 'text-indigo-600' : 'text-slate-400'}><Zap className="w-6 h-6"/></button>
            </div>
        </div>

        <div className="p-6 md:p-10 max-w-7xl mx-auto h-full">
            {tab === DashboardTab.RESEARCH && (
                <Research 
                    key={currentApp.id} // Re-mount on app switch to trigger auto-fetch logic inside Research
                    app={currentApp} 
                    onResearchComplete={updateResearch} 
                />
            )}
            {tab === DashboardTab.QUESTIONS && (
                <Preparation 
                    app={currentApp} 
                    updateQuestions={updateQuestions} 
                />
            )}
            {tab === DashboardTab.PRACTICE && (
                <PracticeSession 
                    userContext={currentApp.context} 
                    questions={currentApp.questions} 
                    updateQuestionNote={updateQuestionNote}
                    onSaveAnswer={handleSaveAnswer}
                />
            )}
            {tab === DashboardTab.LIVE_SIM && (
                <LiveInterview 
                    context={currentApp.context}
                />
            )}
        </div>
      </div>
    </div>
  );
}

export default App;