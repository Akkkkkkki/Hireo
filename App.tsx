import React, { useState } from 'react';
import { AppView, DashboardTab, UserContext, Question, Application, DeepResearchData, Answer } from './types';
import Onboarding from './components/Onboarding';
import Research from './components/Research';
import Preparation from './components/Preparation';
import PracticeSession from './components/PracticeSession';
import { LayoutDashboard, BookOpen, Mic2, Briefcase, PlusCircle, ChevronDown, Check } from 'lucide-react';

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
      <div className="w-64 bg-white border-r border-slate-200 flex flex-col hidden md:flex z-10 shadow-sm relative">
        <div className="p-6 border-b border-slate-100">
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2 tracking-tight">
                <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                    <Briefcase className="w-5 h-5" />
                </div>
                Hireo
            </h1>
        </div>
        
        <div className="p-4 flex-1 overflow-y-auto">
            {/* App Switcher */}
            <div className="mb-8 relative">
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-2 px-1">Application</p>
                <button 
                    onClick={() => setShowAppSwitcher(!showAppSwitcher)}
                    className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between group transition-all"
                >
                    <div className="text-left overflow-hidden">
                        <p className="font-bold text-slate-800 text-sm truncate">{currentApp.context.company}</p>
                        <p className="text-xs text-slate-500 truncate">{currentApp.context.role}</p>
                    </div>
                    <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600" />
                </button>

                {/* Dropdown */}
                {showAppSwitcher && (
                    <div className="absolute top-full left-0 w-full mt-2 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-20 animate-in fade-in zoom-in-95">
                        {applications.map(app => (
                            <button 
                                key={app.id}
                                onClick={() => handleSwitchApp(app.id)}
                                className={`w-full px-4 py-3 text-left flex items-center justify-between hover:bg-slate-50 border-b border-slate-50 last:border-0 ${app.id === currentAppId ? 'bg-indigo-50' : ''}`}
                            >
                                <div>
                                    <p className={`text-sm font-bold ${app.id === currentAppId ? 'text-indigo-700' : 'text-slate-700'}`}>{app.context.company}</p>
                                    <p className="text-xs text-slate-500">{app.context.role}</p>
                                </div>
                                {app.id === currentAppId && <Check className="w-4 h-4 text-indigo-600" />}
                            </button>
                        ))}
                        <button 
                            onClick={handleCreateNewApp}
                            className="w-full px-4 py-3 text-left text-sm font-semibold text-indigo-600 hover:bg-indigo-50 flex items-center gap-2"
                        >
                            <PlusCircle className="w-4 h-4" /> New Application
                        </button>
                    </div>
                )}
            </div>

            <nav className="space-y-2">
                <button 
                    onClick={() => setTab(DashboardTab.RESEARCH)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all ${tab === DashboardTab.RESEARCH ? 'bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-indigo-200' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                    <BookOpen className="w-5 h-5" /> Research
                </button>
                <button 
                    onClick={() => setTab(DashboardTab.QUESTIONS)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all ${tab === DashboardTab.QUESTIONS ? 'bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-indigo-200' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                    <LayoutDashboard className="w-5 h-5" /> Question Bank
                    <span className="ml-auto text-xs bg-slate-200 text-slate-600 py-0.5 px-2 rounded-full">{currentApp.questions.length}</span>
                </button>
                <button 
                    onClick={() => setTab(DashboardTab.PRACTICE)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all ${tab === DashboardTab.PRACTICE ? 'bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-indigo-200' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                    <Mic2 className="w-5 h-5" /> Practice Mode
                </button>
            </nav>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto bg-slate-50/50">
        {/* Mobile Header */}
        <div className="md:hidden bg-white p-4 border-b border-slate-200 flex justify-between items-center sticky top-0 z-20 shadow-sm">
            <span className="font-bold text-slate-900 text-lg">Hireo</span>
            <div className="flex gap-4">
                <button onClick={() => setTab(DashboardTab.RESEARCH)} className={tab === DashboardTab.RESEARCH ? 'text-indigo-600' : 'text-slate-400'}><BookOpen className="w-6 h-6"/></button>
                <button onClick={() => setTab(DashboardTab.QUESTIONS)} className={tab === DashboardTab.QUESTIONS ? 'text-indigo-600' : 'text-slate-400'}><LayoutDashboard className="w-6 h-6"/></button>
                <button onClick={() => setTab(DashboardTab.PRACTICE)} className={tab === DashboardTab.PRACTICE ? 'text-indigo-600' : 'text-slate-400'}><Mic2 className="w-6 h-6"/></button>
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
        </div>
      </div>
    </div>
  );
}

export default App;
