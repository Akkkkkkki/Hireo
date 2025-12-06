import React, { useState, useRef } from 'react';
import { evaluateAnswer } from '../services/gemini';
import { Question, UserContext } from '../types';
import { Mic, Square, ChevronLeft, ChevronRight, MessageSquare, Save, Play, RefreshCw, Loader2 } from 'lucide-react';

interface PracticeSessionProps {
  userContext: UserContext;
  questions: Question[];
  updateQuestionNote: (id: string, note: string) => void;
}

const PracticeSession: React.FC<PracticeSessionProps> = ({ userContext, questions, updateQuestionNote }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [feedback, setFeedback] = useState<{score: number; feedback: string; improved: string} | null>(null);
  const [note, setNote] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const currentQuestion = questions[currentIndex];

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      chunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' }); // Chrome/Firefox standard
        await processAudio(blob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setFeedback(null);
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
        const result = await evaluateAnswer(currentQuestion, base64Audio);
        setFeedback({
            score: result.score,
            feedback: result.feedback,
            improved: result.improvedExample
        });
      } catch (e) {
        console.error(e);
        alert("Failed to analyze audio.");
      } finally {
        setAnalyzing(false);
      }
    };
  };

  const handleNext = () => {
    setFeedback(null);
    if (currentIndex < questions.length - 1) setCurrentIndex(prev => prev + 1);
  };

  const handlePrev = () => {
    setFeedback(null);
    if (currentIndex > 0) setCurrentIndex(prev => prev - 1);
  };

  const handleSaveNote = () => {
    if (currentQuestion) {
        updateQuestionNote(currentQuestion.id, note);
    }
  };

  // Sync note when question changes
  React.useEffect(() => {
    if (currentQuestion) setNote(currentQuestion.userNotes || '');
  }, [currentQuestion]);

  if (!questions.length) {
    return <div className="text-center py-20 text-slate-500">No questions available. Go to the Question Bank to generate some!</div>;
  }

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-140px)] flex flex-col animate-in fade-in duration-500">
      
      {/* Progress Bar */}
      <div className="w-full h-1 bg-slate-200 rounded-full mb-6">
        <div 
            className="h-full bg-indigo-600 rounded-full transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
        />
      </div>

      {/* Main Flashcard */}
      <div className="flex-1 bg-white rounded-2xl shadow-xl border border-slate-200 flex flex-col overflow-hidden">
        
        {/* Card Header */}
        <div className="p-8 border-b border-slate-100 bg-slate-50">
            <div className="flex justify-between items-center mb-4">
                <span className="text-sm font-bold text-slate-400 tracking-widest uppercase">
                    Question {currentIndex + 1} / {questions.length}
                </span>
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                    currentQuestion.category === 'Behavioral' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                }`}>
                    {currentQuestion.category}
                </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-slate-900 leading-tight">
                {currentQuestion.text}
            </h2>
             <p className="mt-4 text-slate-500 text-sm italic border-l-4 border-indigo-200 pl-3">
                Focus: {currentQuestion.assessmentCriteria}
            </p>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8 relative">
            {!feedback && !analyzing && (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4 opacity-50">
                    <Mic className="w-16 h-16" />
                    <p>Press record to start your answer</p>
                </div>
            )}

            {analyzing && (
                <div className="h-full flex flex-col items-center justify-center space-y-4">
                    <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
                    <p className="text-slate-600 font-medium">AI Coach is analyzing your answer...</p>
                </div>
            )}

            {feedback && (
                <div className="space-y-6 animate-in slide-in-from-bottom-4">
                    <div className="flex items-center gap-4">
                        <div className={`w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold ${
                            feedback.score >= 8 ? 'bg-emerald-100 text-emerald-700' :
                            feedback.score >= 5 ? 'bg-amber-100 text-amber-700' :
                            'bg-rose-100 text-rose-700'
                        }`}>
                            {feedback.score}
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900">Analysis Complete</h3>
                            <p className="text-sm text-slate-500">Here is how you performed</p>
                        </div>
                    </div>

                    <div className="bg-slate-50 p-4 rounded-xl">
                        <h4 className="font-semibold text-slate-800 mb-2">Feedback</h4>
                        <p className="text-slate-700 leading-relaxed">{feedback.feedback}</p>
                    </div>

                    <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                        <h4 className="font-semibold text-indigo-900 mb-2 flex items-center gap-2">
                            <Play className="w-4 h-4 fill-current" /> Better Example
                        </h4>
                        <p className="text-indigo-800 italic leading-relaxed">"{feedback.improved}"</p>
                    </div>
                </div>
            )}
        </div>

        {/* Note Taking Area (Collapsible or bottom) */}
        <div className="border-t border-slate-100 p-4 bg-slate-50">
            <div className="flex items-center gap-2 mb-2">
                <MessageSquare className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-bold text-slate-500 uppercase">Your Notes</span>
            </div>
            <div className="flex gap-2">
                <input 
                    type="text" 
                    className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
                    placeholder="Jot down key points for this answer..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    onBlur={handleSaveNote}
                />
                <button onClick={handleSaveNote} className="text-indigo-600 hover:bg-indigo-50 p-2 rounded-lg"><Save className="w-5 h-5" /></button>
            </div>
        </div>

        {/* Footer Controls */}
        <div className="p-6 border-t border-slate-200 flex items-center justify-between bg-white">
            <button 
                onClick={handlePrev} 
                disabled={currentIndex === 0}
                className="p-3 rounded-full hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            >
                <ChevronLeft className="w-6 h-6 text-slate-700" />
            </button>

            <div className="flex gap-4">
                {!isRecording ? (
                    <button 
                        onClick={handleStartRecording}
                        className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-bold shadow-lg shadow-indigo-200 transition-all hover:scale-105"
                    >
                        <Mic className="w-5 h-5" />
                        {feedback ? 'Record Again' : 'Start Answer'}
                    </button>
                ) : (
                    <button 
                        onClick={handleStopRecording}
                        className="flex items-center gap-2 px-6 py-3 bg-rose-500 hover:bg-rose-600 text-white rounded-full font-bold shadow-lg shadow-rose-200 transition-all hover:scale-105"
                    >
                        <Square className="w-5 h-5 fill-current" />
                        Stop Recording
                    </button>
                )}
            </div>

            <button 
                onClick={handleNext} 
                disabled={currentIndex === questions.length - 1}
                className="p-3 rounded-full hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            >
                <ChevronRight className="w-6 h-6 text-slate-700" />
            </button>
        </div>
      </div>
    </div>
  );
};

export default PracticeSession;
