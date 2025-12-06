import React, { useState, useRef } from 'react';
import { evaluateAnswer, generateHolisticFeedback } from '../services/gemini';
import { Question, UserContext, Answer, HolisticFeedback } from '../types';
import { Mic, Square, ChevronRight, MessageSquare, Save, Play, Loader2, Settings, ArrowRight, Activity, CheckCircle2, ChevronLeft, ArrowLeft } from 'lucide-react';

interface PracticeSessionProps {
  userContext: UserContext;
  questions: Question[];
  updateQuestionNote: (id: string, note: string) => void;
  onSaveAnswer: (answer: Answer) => void;
}

type SessionMode = 'SETUP' | 'ACTIVE' | 'SUMMARY';
type PracticeType = 'DEEP_DIVE' | 'MOCK_INTERVIEW';

const PracticeSession: React.FC<PracticeSessionProps> = ({ userContext, questions, updateQuestionNote, onSaveAnswer }) => {
  // Session State
  const [sessionMode, setSessionMode] = useState<SessionMode>('SETUP');
  const [practiceType, setPracticeType] = useState<PracticeType>('DEEP_DIVE');
  const [selectedQuestions, setSelectedQuestions] = useState<Question[]>([]);
  
  // Active State
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [currentFeedback, setCurrentFeedback] = useState<{score: number; feedback: string; improved: string} | null>(null);
  const [holisticReport, setHolisticReport] = useState<HolisticFeedback | null>(null);
  const [note, setNote] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const activeQuestion = selectedQuestions[currentIndex];

  // --- Actions ---

  const startSession = (type: PracticeType) => {
    if (questions.length === 0) return;
    setPracticeType(type);
    setSelectedQuestions(questions); // In real app, could filter here
    setSessionMode('ACTIVE');
    setCurrentIndex(0);
    setAnswers([]);
    setCurrentFeedback(null);
  };

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      chunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        await processAudio(blob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setCurrentFeedback(null);
    } catch (err) {
      console.error("Mic error", err);
      alert("Microphone access denied.");
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setAnalyzing(true);
    }
  };

  const processAudio = async (blob: Blob) => {
    const reader = new FileReader();
    reader.readAsDataURL(blob);
    reader.onloadend = async () => {
      const base64Audio = reader.result as string;
      try {
        // Always evaluate to get score/feedback for the record
        const result = await evaluateAnswer(activeQuestion, base64Audio);
        
        const newAnswer: Answer = {
            questionId: activeQuestion.id,
            questionText: activeQuestion.text,
            audioBase64: base64Audio,
            feedback: result.feedback,
            score: result.score,
            improvedExample: result.improvedExample,
            timestamp: Date.now()
        };

        // Persist to App History
        onSaveAnswer(newAnswer);

        // If Deep Dive, show feedback immediately
        if (practiceType === 'DEEP_DIVE') {
             setCurrentFeedback({
                score: result.score,
                feedback: result.feedback,
                improved: result.improvedExample
             });
        } 

        setAnswers(prev => {
            const existing = prev.filter(a => a.questionId !== activeQuestion.id);
            return [...existing, newAnswer];
        });

      } catch (e) {
        console.error(e);
        alert("Failed to analyze audio.");
      } finally {
        setAnalyzing(false);
      }
    };
  };

  const handleNext = async () => {
    // Save note if any
    if (note) updateQuestionNote(activeQuestion.id, note);
    setNote('');
    setCurrentFeedback(null);

    if (currentIndex < selectedQuestions.length - 1) {
        setCurrentIndex(prev => prev + 1);
    } else {
        finishSession();
    }
  };

  const handlePrev = () => {
     if (currentIndex > 0) {
         setCurrentIndex(prev => prev - 1);
         setNote('');
         setCurrentFeedback(null);
     }
  };

  const finishSession = async () => {
    setAnalyzing(true);
    if (practiceType === 'MOCK_INTERVIEW') {
        try {
            const report = await generateHolisticFeedback(answers);
            setHolisticReport(report);
        } catch (e) {
            console.error(e);
        }
    }
    setSessionMode('SUMMARY');
    setAnalyzing(false);
  };

  // Sync note
  React.useEffect(() => {
    if (activeQuestion) setNote(activeQuestion.userNotes || '');
  }, [activeQuestion]);


  // --- Views ---

  if (sessionMode === 'SETUP') {
      return (
          <div className="flex flex-col items-center justify-center h-full p-6 animate-in fade-in">
              <h2 className="text-3xl font-bold text-slate-900 mb-8">Choose Practice Mode</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl w-full">
                  <button 
                    onClick={() => startSession('DEEP_DIVE')}
                    className="p-8 bg-white border border-slate-200 rounded-2xl hover:border-indigo-500 hover:shadow-lg transition-all text-left group"
                  >
                      <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                          <Activity className="w-6 h-6 text-indigo-600" />
                      </div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Deep Dive Mode</h3>
                      <p className="text-slate-500 leading-relaxed">Practice one question at a time. Get immediate AI feedback, score, and improved examples after every answer. Best for learning.</p>
                  </button>
                  <button 
                    onClick={() => startSession('MOCK_INTERVIEW')}
                    className="p-8 bg-white border border-slate-200 rounded-2xl hover:border-indigo-500 hover:shadow-lg transition-all text-left group"
                  >
                      <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                          <Play className="w-6 h-6 text-emerald-600 ml-1" />
                      </div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Mock Interview</h3>
                      <p className="text-slate-500 leading-relaxed">Simulate a real flow. Answer questions continuously without interruption. Get a holistic performance report at the end.</p>
                  </button>
              </div>
              <div className="mt-8 text-slate-400 text-sm">
                  {questions.length} questions queued for this session.
              </div>
          </div>
      );
  }

  if (sessionMode === 'SUMMARY') {
      return (
          <div className="max-w-5xl mx-auto p-6 animate-in fade-in pb-20">
              <div className="flex items-center justify-between mb-8">
                  <h2 className="text-3xl font-bold text-slate-900">Session Summary</h2>
                  <button onClick={() => setSessionMode('SETUP')} className="px-6 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors">
                      Start New Session
                  </button>
              </div>
              
              {/* Holistic Report if Mock Mode */}
              {holisticReport && (
                  <div className="mb-10 animate-in slide-in-from-bottom-4">
                      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
                          <div className="flex justify-between items-start mb-6">
                              <div>
                                  <h3 className="text-xl font-bold text-slate-900">Holistic Performance Report</h3>
                                  <p className="text-slate-500">Analysis across {answers.length} answers.</p>
                              </div>
                              <div className={`px-4 py-2 rounded-full font-bold text-lg ${
                                  holisticReport.hiringDecision === 'Strong Hire' ? 'bg-emerald-100 text-emerald-700' :
                                  holisticReport.hiringDecision === 'Hire' ? 'bg-blue-100 text-blue-700' :
                                  'bg-amber-100 text-amber-700'
                              }`}>
                                  {holisticReport.hiringDecision}
                              </div>
                          </div>
                          <p className="text-slate-700 leading-relaxed mb-6 text-lg">{holisticReport.summary}</p>
                          
                          <div className="grid md:grid-cols-2 gap-6">
                              <div className="bg-emerald-50 p-6 rounded-xl border border-emerald-100">
                                  <h4 className="font-bold text-emerald-900 mb-3">Strengths</h4>
                                  <ul className="space-y-2">
                                      {holisticReport.strengths.map((s, i) => (
                                          <li key={i} className="flex items-start gap-2 text-emerald-800 text-sm">
                                              <CheckCircle2 className="w-4 h-4 mt-0.5" /> {s}
                                          </li>
                                      ))}
                                  </ul>
                              </div>
                              <div className="bg-amber-50 p-6 rounded-xl border border-amber-100">
                                  <h4 className="font-bold text-amber-900 mb-3">Areas for Improvement</h4>
                                  <ul className="space-y-2">
                                      {holisticReport.weaknesses.map((w, i) => (
                                          <li key={i} className="flex items-start gap-2 text-amber-800 text-sm">
                                              <Activity className="w-4 h-4 mt-0.5" /> {w}
                                          </li>
                                      ))}
                                  </ul>
                              </div>
                          </div>
                      </div>
                  </div>
              )}

              {/* Individual Question Review */}
              <div>
                  <h3 className="text-xl font-bold text-slate-900 mb-4">Question Breakdown</h3>
                  {answers.length === 0 ? (
                       <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
                          <p className="text-slate-500">No questions were answered in this session.</p>
                      </div>
                  ) : (
                      <div className="space-y-4">
                          {answers.map((ans, idx) => (
                              <div key={idx} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-6">
                                  <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-2">
                                          <span className="bg-slate-100 text-slate-600 text-xs font-bold px-2 py-1 rounded uppercase">Question {idx + 1}</span>
                                      </div>
                                      <h4 className="font-bold text-slate-900 mb-3">{ans.questionText}</h4>
                                      <div className="space-y-3">
                                          <div>
                                              <span className="text-xs font-bold text-slate-500 uppercase">Feedback</span>
                                              <p className="text-sm text-slate-700 mt-1">{ans.feedback}</p>
                                          </div>
                                          <div className="bg-indigo-50 p-3 rounded-lg border border-indigo-100">
                                              <span className="text-xs font-bold text-indigo-800 uppercase flex items-center gap-1"><Play className="w-3 h-3" /> Improved Phrasing</span>
                                              <p className="text-sm text-indigo-900 italic mt-1">"{ans.improvedExample}"</p>
                                          </div>
                                      </div>
                                  </div>
                                  <div className="shrink-0 flex flex-col items-center justify-center p-4 bg-slate-50 rounded-lg min-w-[100px]">
                                      <div className={`text-3xl font-bold mb-1 ${
                                          (ans.score || 0) >= 8 ? 'text-emerald-600' : (ans.score || 0) >= 5 ? 'text-amber-600' : 'text-rose-600'
                                      }`}>
                                          {ans.score}/10
                                      </div>
                                      <span className="text-xs font-bold text-slate-400 uppercase">Score</span>
                                  </div>
                              </div>
                          ))}
                      </div>
                  )}
              </div>
          </div>
      )
  }

  // --- Active Session Layout (Studio Style) ---
  
  return (
    <div className="flex flex-col h-[calc(100vh-100px)] max-w-5xl mx-auto bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
      
      {/* 1. Header (Question Pinned) */}
      <div className="bg-slate-50 px-8 py-6 border-b border-slate-200 shrink-0">
         <div className="flex justify-between items-center mb-2">
             <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                 Question {currentIndex + 1} of {selectedQuestions.length}
             </span>
             <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded uppercase">
                 {activeQuestion.category}
             </span>
         </div>
         <h2 className="text-2xl font-bold text-slate-900 leading-tight">
             {activeQuestion.text}
         </h2>
         {activeQuestion.situationalContext && (
             <p className="mt-2 text-slate-500 text-sm">{activeQuestion.situationalContext}</p>
         )}
      </div>

      {/* 2. Main Workspace (Flexible) */}
      <div className="flex-1 overflow-y-auto bg-white relative p-8">
        
        {/* State: Recording */}
        {isRecording && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 z-10">
                <div className="w-24 h-24 rounded-full bg-red-50 flex items-center justify-center animate-pulse mb-4">
                    <Mic className="w-10 h-10 text-red-500" />
                </div>
                <h3 className="text-2xl font-bold text-slate-900">Recording...</h3>
                <p className="text-slate-500">Speak clearly. Click stop when finished.</p>
            </div>
        )}

        {/* State: Analyzing */}
        {analyzing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 z-10">
                <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-4" />
                <h3 className="text-xl font-bold text-slate-900">Analyzing Answer...</h3>
            </div>
        )}

        {/* Content: Feedback or Prompt */}
        {!isRecording && !analyzing && (
            <div className="h-full flex flex-col">
                {currentFeedback ? (
                    /* Feedback View (Deep Dive) */
                    <div className="space-y-6 animate-in slide-in-from-bottom-4 pb-8">
                         <div className="flex items-center gap-4 mb-6">
                            <div className={`w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold ${
                                currentFeedback.score >= 8 ? 'bg-emerald-100 text-emerald-700' :
                                currentFeedback.score >= 5 ? 'bg-amber-100 text-amber-700' :
                                'bg-rose-100 text-rose-700'
                            }`}>
                                {currentFeedback.score}
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-900 text-lg">AI Feedback</h3>
                                <p className="text-sm text-slate-500">Based on assessment criteria</p>
                            </div>
                        </div>
                        
                        <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
                             <p className="text-slate-800 leading-relaxed text-lg">{currentFeedback.feedback}</p>
                        </div>

                        <div className="bg-indigo-50 p-6 rounded-xl border border-indigo-100">
                            <h4 className="font-bold text-indigo-900 mb-2 flex items-center gap-2">
                                <Play className="w-4 h-4 fill-current" /> Improved Phrasing
                            </h4>
                            <p className="text-indigo-800 italic leading-relaxed">"{currentFeedback.improved}"</p>
                        </div>
                    </div>
                ) : (
                    /* Default Prompt View */
                    <div className="flex-1 flex flex-col items-center justify-center text-center opacity-40">
                        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                            <Mic className="w-8 h-8 text-slate-400" />
                        </div>
                        <p className="text-xl font-medium text-slate-400">Ready to Record</p>
                        {answers.find(a => a.questionId === activeQuestion.id) && (
                            <p className="text-sm text-emerald-600 font-medium mt-2">Answer recorded for this session</p>
                        )}
                    </div>
                )}
            </div>
        )}
      </div>

      {/* 3. Footer (Controls) */}
      <div className="bg-slate-50 p-4 border-t border-slate-200 shrink-0">
         <div className="flex items-center gap-4 max-w-3xl mx-auto">
             
             {/* Back Button */}
             <button 
                onClick={handlePrev}
                disabled={currentIndex === 0 || isRecording}
                className="p-3 rounded-full hover:bg-slate-200 text-slate-500 disabled:opacity-30 disabled:hover:bg-transparent"
                title="Previous Question"
             >
                 <ArrowLeft className="w-5 h-5" />
             </button>

             {/* Note Input */}
             <div className="flex-1 relative">
                 <MessageSquare className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                 <input 
                    type="text" 
                    className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="Add private notes for this question..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                 />
             </div>

             {/* Record Button */}
             {!isRecording ? (
                 <button 
                    onClick={handleStartRecording}
                    className="w-12 h-12 flex items-center justify-center bg-red-500 hover:bg-red-600 text-white rounded-full shadow-lg transition-transform hover:scale-105"
                    title="Start Recording"
                 >
                    <Mic className="w-5 h-5" />
                 </button>
             ) : (
                 <button 
                    onClick={handleStopRecording}
                    className="w-12 h-12 flex items-center justify-center bg-slate-800 hover:bg-slate-900 text-white rounded-full shadow-lg transition-transform hover:scale-105 animate-pulse"
                    title="Stop Recording"
                 >
                    <Square className="w-4 h-4 fill-current" />
                 </button>
             )}

             {/* Next Button */}
             <button 
                onClick={handleNext}
                disabled={isRecording}
                className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50"
             >
                {currentIndex === selectedQuestions.length - 1 ? 'Finish' : 'Next'} 
                <ArrowRight className="w-4 h-4" />
             </button>

         </div>
      </div>

    </div>
  );
};

export default PracticeSession;
