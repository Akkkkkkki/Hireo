import React, { useState, useRef, useEffect } from 'react';
import { evaluateAnswer, generateHolisticFeedback, generateSpeech } from '../services/gemini';
import { Question, UserContext, Answer, HolisticFeedback } from '../types';
import { Mic, Square, ChevronRight, MessageSquare, Save, Play, Loader2, Settings, ArrowRight, Activity, CheckCircle2, ChevronLeft, ArrowLeft, Volume2, StopCircle, Clock, Timer, BarChart2 } from 'lucide-react';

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
  const [currentAnswer, setCurrentAnswer] = useState<Answer | null>(null);
  const [holisticReport, setHolisticReport] = useState<HolisticFeedback | null>(null);
  const [note, setNote] = useState('');

  // Timers
  const [sessionDuration, setSessionDuration] = useState(0); // Total seconds
  const [questionDuration, setQuestionDuration] = useState(0); // Current question seconds
  const sessionTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Audio Playback State
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioSrc, setAudioSrc] = useState<string | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const activeQuestion = selectedQuestions[currentIndex];

  // --- Effects ---

  // Timer Logic
  useEffect(() => {
    if (sessionMode === 'ACTIVE' && !holisticReport) {
        sessionTimerRef.current = setInterval(() => {
            setSessionDuration(prev => prev + 1);
            if (practiceType === 'MOCK_INTERVIEW' || isRecording) {
                 // In Mock mode, time always runs. In Deep Dive, maybe we only care when recording?
                 // Requirement: "Need a timer for each question"
                 setQuestionDuration(prev => prev + 1);
            }
        }, 1000);
    } else {
        if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    }
    return () => {
        if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    };
  }, [sessionMode, practiceType, isRecording, holisticReport]);

  // Reset question timer on index change
  useEffect(() => {
    setQuestionDuration(0);
    stopAudio();
    setAudioSrc(null);
    setCurrentAnswer(null);
  }, [currentIndex]);

  // Sync note
  useEffect(() => {
    if (activeQuestion) setNote(activeQuestion.userNotes || '');
  }, [activeQuestion]);

  // --- Formatters ---
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // --- Actions ---

  const startSession = (type: PracticeType) => {
    if (questions.length === 0) return;
    setPracticeType(type);
    setSelectedQuestions(questions); 
    setSessionMode('ACTIVE');
    setCurrentIndex(0);
    setAnswers([]);
    setCurrentAnswer(null);
    setSessionDuration(0);
  };

  const handlePlayQuestion = async () => {
    if (isPlayingAudio) {
      stopAudio();
      return;
    }

    if (audioSrc) {
      playAudio(audioSrc);
    } else {
      setIsPlayingAudio(true);
      try {
        const src = await generateSpeech(activeQuestion.text);
        if (src) {
          setAudioSrc(src);
          playAudio(src);
        } else {
            setIsPlayingAudio(false);
        }
      } catch (e) {
        console.error("Failed to generate speech", e);
        setIsPlayingAudio(false);
      }
    }
  };

  const playAudio = (src: string) => {
    if (!audioPlayerRef.current) {
        audioPlayerRef.current = new Audio(src);
    } else {
        audioPlayerRef.current.src = src;
    }
    
    audioPlayerRef.current.onended = () => setIsPlayingAudio(false);
    audioPlayerRef.current.play();
    setIsPlayingAudio(true);
  };

  const stopAudio = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
    }
    setIsPlayingAudio(false);
  };

  const handleStartRecording = async () => {
    stopAudio();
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
      // Don't reset question timer here, we want to see how long they think + speak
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
        const result = await evaluateAnswer(activeQuestion, base64Audio);
        
        const finalAnswer: Answer = {
            ...result,
            audioBase64: base64Audio,
            durationSeconds: questionDuration // Approximate
        };

        onSaveAnswer(finalAnswer);
        setCurrentAnswer(finalAnswer);
        
        setAnswers(prev => {
            const existing = prev.filter(a => a.questionId !== activeQuestion.id);
            return [...existing, finalAnswer];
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
    if (note) updateQuestionNote(activeQuestion.id, note);
    setNote('');
    setCurrentAnswer(null);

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
         setCurrentAnswer(null);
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

  // --- Views ---

  if (sessionMode === 'SETUP') {
      return (
          <div className="flex flex-col items-center justify-center h-full p-6 animate-in fade-in">
              <h2 className="text-3xl font-bold text-slate-900 mb-8">Choose Practice Mode</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl w-full">
                  <button 
                    onClick={() => startSession('DEEP_DIVE')}
                    className="p-8 bg-white border border-slate-200 rounded-2xl hover:border-indigo-500 hover:shadow-lg transition-all text-left group relative overflow-hidden"
                  >
                      <div className="absolute top-0 right-0 p-4 bg-indigo-50 rounded-bl-2xl">
                          <BarChart2 className="w-6 h-6 text-indigo-500" />
                      </div>
                      <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                          <Activity className="w-6 h-6 text-indigo-600" />
                      </div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Deep Dive Mode</h3>
                      <p className="text-slate-500 leading-relaxed text-sm">One by one. Immediate detailed metrics (Clarity, Relevance, STAR). Perfect for refining specific answers.</p>
                  </button>
                  <button 
                    onClick={() => startSession('MOCK_INTERVIEW')}
                    className="p-8 bg-white border border-slate-200 rounded-2xl hover:border-indigo-500 hover:shadow-lg transition-all text-left group relative overflow-hidden"
                  >
                      <div className="absolute top-0 right-0 p-4 bg-emerald-50 rounded-bl-2xl">
                          <Clock className="w-6 h-6 text-emerald-500" />
                      </div>
                      <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                          <Play className="w-6 h-6 text-emerald-600 ml-1" />
                      </div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Mock Interview</h3>
                      <p className="text-slate-500 leading-relaxed text-sm">Simulate the pressure. Timed session. No stopping. Get a holistic report card at the end.</p>
                  </button>
              </div>
              <div className="mt-8 text-slate-400 text-sm bg-slate-50 px-4 py-2 rounded-full border border-slate-200">
                  {questions.length} questions queued from your bank
              </div>
          </div>
      );
  }

  if (sessionMode === 'SUMMARY') {
      return (
          <div className="max-w-5xl mx-auto p-6 animate-in fade-in pb-20">
              <div className="flex items-center justify-between mb-8">
                  <h2 className="text-3xl font-bold text-slate-900">Session Report</h2>
                  <button onClick={() => setSessionMode('SETUP')} className="px-6 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors">
                      Back to Setup
                  </button>
              </div>
              
              {/* Holistic Report */}
              {holisticReport && (
                  <div className="mb-10 animate-in slide-in-from-bottom-4">
                      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
                          <div className="flex justify-between items-start mb-6">
                              <div>
                                  <h3 className="text-xl font-bold text-slate-900">Holistic Performance</h3>
                                  <p className="text-slate-500">Duration: {formatTime(sessionDuration)} • {answers.length} Answers</p>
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
                                  <h4 className="font-bold text-emerald-900 mb-3">Key Strengths</h4>
                                  <ul className="space-y-2">
                                      {holisticReport.strengths.map((s, i) => (
                                          <li key={i} className="flex items-start gap-2 text-emerald-800 text-sm">
                                              <CheckCircle2 className="w-4 h-4 mt-0.5" /> {s}
                                          </li>
                                      ))}
                                  </ul>
                              </div>
                              <div className="bg-amber-50 p-6 rounded-xl border border-amber-100">
                                  <h4 className="font-bold text-amber-900 mb-3">Growth Areas</h4>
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

              {/* Answers List */}
              <div className="space-y-4">
                  {answers.map((ans, idx) => (
                      <div key={idx} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                          <div className="flex justify-between items-start mb-4">
                              <div>
                                  <span className="bg-slate-100 text-slate-600 text-xs font-bold px-2 py-1 rounded uppercase mr-2">Q{idx + 1}</span>
                                  <span className="text-lg font-bold text-slate-900">{ans.questionText}</span>
                              </div>
                              <div className={`text-xl font-bold ${
                                  (ans.score || 0) >= 8 ? 'text-emerald-600' : (ans.score || 0) >= 5 ? 'text-amber-600' : 'text-rose-600'
                              }`}>
                                  {ans.score}/10
                              </div>
                          </div>
                          
                          <div className="grid md:grid-cols-2 gap-6 mt-4">
                              <div>
                                  <h5 className="text-xs font-bold text-slate-500 uppercase mb-2">Feedback</h5>
                                  <p className="text-sm text-slate-700 mb-4">{ans.feedback}</p>
                                  {ans.metrics && (
                                      <div className="flex gap-4">
                                          <div className="text-center">
                                              <div className="text-xs text-slate-400 uppercase">Clarity</div>
                                              <div className="font-bold text-slate-700">{ans.metrics.clarity}%</div>
                                          </div>
                                          <div className="text-center">
                                              <div className="text-xs text-slate-400 uppercase">Relevance</div>
                                              <div className="font-bold text-slate-700">{ans.metrics.relevance}%</div>
                                          </div>
                                          <div className="text-center">
                                              <div className="text-xs text-slate-400 uppercase">Structure</div>
                                              <div className="font-bold text-slate-700">{ans.metrics.structure}%</div>
                                          </div>
                                      </div>
                                  )}
                              </div>
                              <div className="bg-indigo-50 p-4 rounded-lg">
                                  <h5 className="text-xs font-bold text-indigo-800 uppercase mb-2">Improved Version</h5>
                                  <p className="text-sm text-indigo-900 italic">"{ans.improvedExample}"</p>
                              </div>
                          </div>
                      </div>
                  ))}
              </div>
          </div>
      )
  }

  // --- Active Session Layout ---
  
  return (
    <div className="flex flex-col h-[calc(100vh-100px)] max-w-5xl mx-auto bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
      
      {/* 1. Header (Question Pinned) */}
      <div className="bg-slate-50 px-8 py-6 border-b border-slate-200 shrink-0">
         <div className="flex justify-between items-center mb-4">
             <div className="flex items-center gap-3">
                 <span className="text-xs font-bold text-white bg-slate-900 px-2 py-1 rounded">
                     {currentIndex + 1} / {selectedQuestions.length}
                 </span>
                 <span className={`text-xs font-bold px-2 py-1 rounded uppercase border ${
                     activeQuestion.source === 'Web-Sourced' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-slate-100 text-slate-500 border-slate-200'
                 }`}>
                     {activeQuestion.source === 'Web-Sourced' ? 'Authentic Question' : activeQuestion.category}
                 </span>
             </div>
             
             {/* Timers */}
             <div className="flex items-center gap-6">
                 <div className="flex items-center gap-2 text-slate-500" title="Session Time">
                     <Clock className="w-4 h-4" />
                     <span className="font-mono font-medium">{formatTime(sessionDuration)}</span>
                 </div>
                 <div className={`flex items-center gap-2 px-3 py-1 rounded-full ${
                     isRecording ? 'bg-red-50 text-red-600 animate-pulse' : 'bg-slate-200 text-slate-600'
                 }`} title="Question Time">
                     <Timer className="w-4 h-4" />
                     <span className="font-mono font-bold">{formatTime(questionDuration)}</span>
                 </div>
             </div>
         </div>
         
         <div className="flex gap-4 items-start">
            <button 
                onClick={handlePlayQuestion}
                className={`mt-1 flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-all ${isPlayingAudio ? 'bg-indigo-600 text-white shadow-lg scale-105' : 'bg-white border border-slate-200 text-slate-500 hover:text-indigo-600'}`}
                title="Read Question Aloud"
            >
                {isPlayingAudio ? <Volume2 className="w-5 h-5 animate-pulse" /> : <Play className="w-5 h-5 ml-1" />}
            </button>
            <div>
                <h2 className="text-2xl font-bold text-slate-900 leading-tight">
                    {activeQuestion.text}
                </h2>
                {activeQuestion.situationalContext && (
                    <p className="mt-2 text-slate-500 text-sm italic border-l-2 border-slate-300 pl-3">
                        Context: {activeQuestion.situationalContext}
                    </p>
                )}
            </div>
         </div>
      </div>

      {/* 2. Main Workspace */}
      <div className="flex-1 overflow-y-auto bg-white relative p-8">
        
        {/* State: Recording */}
        {isRecording && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/95 z-20 backdrop-blur-sm transition-all">
                <div className="w-32 h-32 rounded-full bg-red-50 flex items-center justify-center animate-pulse mb-6 relative">
                    <div className="absolute inset-0 border-4 border-red-100 rounded-full animate-ping"></div>
                    <Mic className="w-12 h-12 text-red-500" />
                </div>
                <h3 className="text-3xl font-bold text-slate-900 mb-2">{formatTime(questionDuration)}</h3>
                <p className="text-slate-500 font-medium">Recording Answer...</p>
                <button 
                    onClick={handleStopRecording}
                    className="mt-8 px-8 py-3 bg-slate-900 text-white rounded-full font-bold hover:bg-slate-800 transition-transform hover:scale-105 flex items-center gap-2"
                >
                    <Square className="w-4 h-4 fill-current" /> Stop & Analyze
                </button>
            </div>
        )}

        {/* State: Analyzing */}
        {analyzing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/95 z-20">
                <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-4" />
                <h3 className="text-xl font-bold text-slate-900">AI is analyzing your delivery...</h3>
                <p className="text-slate-400 text-sm">Checking STAR method, clarity, and tone.</p>
            </div>
        )}

        {/* Content: Feedback or Prompt */}
        {!isRecording && !analyzing && (
            <div className="h-full flex flex-col">
                {currentAnswer ? (
                    /* Detailed Feedback View */
                    <div className="animate-in slide-in-from-bottom-4 pb-8 space-y-6">
                        
                        {/* Score Cards */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col items-center">
                                <div className={`text-2xl font-bold ${
                                    (currentAnswer.score || 0) >= 8 ? 'text-emerald-600' : 'text-slate-900'
                                }`}>{currentAnswer.score}/10</div>
                                <div className="text-xs text-slate-400 uppercase font-bold mt-1">Overall</div>
                            </div>
                             <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col items-center">
                                <div className="text-2xl font-bold text-slate-900">{currentAnswer.metrics?.clarity}%</div>
                                <div className="text-xs text-slate-400 uppercase font-bold mt-1">Clarity</div>
                            </div>
                             <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col items-center">
                                <div className="text-2xl font-bold text-slate-900">{currentAnswer.metrics?.relevance}%</div>
                                <div className="text-xs text-slate-400 uppercase font-bold mt-1">Relevance</div>
                            </div>
                             <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col items-center">
                                <div className="text-2xl font-bold text-slate-900">{currentAnswer.metrics?.structure}%</div>
                                <div className="text-xs text-slate-400 uppercase font-bold mt-1">Structure</div>
                            </div>
                        </div>

                        {/* Main Feedback */}
                        <div className="bg-white border border-slate-200 p-6 rounded-xl shadow-sm">
                            <h3 className="text-lg font-bold text-slate-900 mb-4">Analysis</h3>
                            <p className="text-slate-700 leading-relaxed mb-6">{currentAnswer.feedback}</p>
                            
                            {currentAnswer.keyTakeaways && (
                                <div className="space-y-2">
                                    {currentAnswer.keyTakeaways.map((pt, i) => (
                                        <div key={i} className="flex gap-3 items-start p-2 rounded hover:bg-slate-50">
                                            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2 shrink-0"></div>
                                            <p className="text-sm text-slate-600">{pt}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Improved Example */}
                        <div className="bg-indigo-50 border border-indigo-100 p-6 rounded-xl">
                            <div className="flex items-center gap-2 mb-3">
                                <div className="p-1 bg-indigo-200 rounded text-indigo-700"><Play className="w-3 h-3 fill-current" /></div>
                                <h4 className="font-bold text-indigo-900">Better Phrasing</h4>
                            </div>
                            <p className="text-indigo-900 italic leading-relaxed">"{currentAnswer.improvedExample}"</p>
                        </div>
                    </div>
                ) : (
                    /* Ready Prompt */
                    <div className="flex-1 flex flex-col items-center justify-center text-center opacity-30 hover:opacity-100 transition-opacity">
                        <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-6">
                            <Mic className="w-10 h-10 text-slate-400" />
                        </div>
                        <p className="text-2xl font-bold text-slate-400">Ready to Answer?</p>
                        <p className="text-slate-400 mt-2">Click the mic below when you start speaking.</p>
                    </div>
                )}
            </div>
        )}
      </div>

      {/* 3. Footer Controls */}
      <div className="bg-slate-50 p-4 border-t border-slate-200 shrink-0">
         <div className="flex items-center gap-4 max-w-4xl mx-auto">
             
             {/* Back */}
             <button 
                onClick={handlePrev}
                disabled={currentIndex === 0 || isRecording}
                className="p-3 rounded-full hover:bg-slate-200 text-slate-500 disabled:opacity-30 transition-colors"
             >
                 <ArrowLeft className="w-5 h-5" />
             </button>

             {/* Note Input */}
             <div className="flex-1 relative">
                 <MessageSquare className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                 <input 
                    type="text" 
                    className="w-full pl-9 pr-4 py-3 bg-white border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm"
                    placeholder="Private notes for this question..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                 />
             </div>

             {/* Record / Next Actions */}
             {!currentAnswer ? (
                <button 
                    onClick={handleStartRecording}
                    disabled={isRecording}
                    className="flex items-center gap-3 px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-lg shadow-red-200 transition-all hover:scale-105 disabled:opacity-50 disabled:scale-100"
                >
                    <Mic className="w-5 h-5" /> Record Answer
                </button>
             ) : (
                <button 
                    onClick={handleNext}
                    className="flex items-center gap-3 px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 transition-all hover:scale-105 animate-in slide-in-from-right-4"
                >
                    {currentIndex === selectedQuestions.length - 1 ? 'Finish Session' : 'Next Question'} 
                    <ArrowRight className="w-5 h-5" />
                </button>
             )}

         </div>
      </div>

    </div>
  );
};

export default PracticeSession;