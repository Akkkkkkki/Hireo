import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { UserContext } from '../types';
import { Mic, MicOff, PhoneOff, Activity, Volume2, Info } from 'lucide-react';

interface LiveInterviewProps {
  context: UserContext;
}

const LiveInterview: React.FC<LiveInterviewProps> = ({ context }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'active' | 'error'>('idle');
  const [volumeLevel, setVolumeLevel] = useState(0);

  // Audio References
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const scheduledSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  
  // Canvas for Visualizer
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>(0);

  // API Client
  const clientRef = useRef<GoogleGenAI | null>(null);
  const sessionRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      disconnectSession();
    };
  }, []);

  // --- Audio Utils (From Guidelines) ---
  const decodeAudioData = async (
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number = 24000,
    numChannels: number = 1
  ): Promise<AudioBuffer> => {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
      }
    }
    return buffer;
  };

  const base64ToUint8Array = (base64: string) => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  };

  const createPcmBlob = (data: Float32Array): { data: string; mimeType: string } => {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      int16[i] = data[i] * 32768;
    }
    
    // Manual Encode
    let binary = '';
    const bytes = new Uint8Array(int16.buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const b64 = btoa(binary);

    return {
      data: b64,
      mimeType: 'audio/pcm;rate=16000',
    };
  };

  // --- Visualizer ---
  const drawVisualizer = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Simple simulation of visualizer based on "volumeLevel"
    // In a real production app we would attach an analyser node
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const baseRadius = 50;
    
    // Draw pulsing orb
    const pulse = volumeLevel * 30; // Scale effect
    
    // Outer glow
    const gradient = ctx.createRadialGradient(centerX, centerY, baseRadius, centerX, centerY, baseRadius + 40 + pulse);
    gradient.addColorStop(0, 'rgba(99, 102, 241, 0.8)'); // Indigo 500
    gradient.addColorStop(1, 'rgba(99, 102, 241, 0)');
    
    ctx.beginPath();
    ctx.arc(centerX, centerY, baseRadius + 40 + pulse, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();

    // Core
    ctx.beginPath();
    ctx.arc(centerX, centerY, baseRadius + (pulse * 0.2), 0, Math.PI * 2);
    ctx.fillStyle = '#4f46e5'; // Indigo 600
    ctx.fill();

    animationFrameRef.current = requestAnimationFrame(drawVisualizer);
  };

  // --- Connection Logic ---
  const startSession = async () => {
    try {
      setStatus('connecting');
      
      // 1. Audio Setup
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = audioCtx;
      nextStartTimeRef.current = audioCtx.currentTime;

      // Input handling (16kHz requirement usually handled by resampling or request, here doing basic script proc)
      // Note: Live API expects 16kHz input. We'll use 16kHz context for input if possible, 
      // but simplistic approach here: capture at system rate, let the creation func downsample math handle it
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      
      processor.onaudioprocess = (e) => {
        if (isMuted) return;
        
        const inputData = e.inputBuffer.getChannelData(0);
        
        // Calculate volume for visualizer
        let sum = 0;
        for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
        const rms = Math.sqrt(sum / inputData.length);
        setVolumeLevel(Math.min(rms * 5, 1)); // Amplify for visual

        const blobStruct = createPcmBlob(inputData);
        
        if (sessionRef.current) {
            sessionRef.current.sendRealtimeInput({ media: blobStruct });
        }
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
      
      inputSourceRef.current = source;
      processorRef.current = processor;

      // 2. Gemini Client Setup
      if (!process.env.API_KEY) throw new Error("No API Key");
      
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      clientRef.current = ai;

      // 3. System Instruction
      const sysInstruction = `
        You are a senior hiring manager at ${context.company}. You are interviewing a candidate for a ${context.role} position.
        
        Candidate Context:
        Resume Summary: ${context.resumeText.slice(0, 300)}...
        Experience Level: ${context.experienceLevel}.
        
        Your Goal: Conduct a realistic, spoken interview. 
        - Start by welcoming them and asking a warm-up question.
        - Be professional but conversational. 
        - If they give a short answer, probe deeper ("Can you tell me more about...").
        - Interrupt politely if they ramble.
        - Keep your responses concise (spoken English style). Do not output markdown.
      `;

      // 4. Connect
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
            systemInstruction: sysInstruction,
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } }
            }
        },
        callbacks: {
            onopen: () => {
                setStatus('active');
                setIsConnected(true);
                drawVisualizer();
            },
            onmessage: async (msg: LiveServerMessage) => {
                // Handle Audio Output
                const base64Audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                if (base64Audio) {
                    const ctx = audioContextRef.current;
                    if (!ctx) return;

                    const bytes = base64ToUint8Array(base64Audio);
                    const buffer = await decodeAudioData(bytes, ctx);
                    
                    const source = ctx.createBufferSource();
                    source.buffer = buffer;
                    source.connect(ctx.destination);
                    
                    // Gapless playback logic
                    const currentTime = ctx.currentTime;
                    const startTime = Math.max(nextStartTimeRef.current, currentTime);
                    source.start(startTime);
                    nextStartTimeRef.current = startTime + buffer.duration;
                    
                    scheduledSourcesRef.current.push(source);
                    
                    // Simple viz for output (fake it based on duration)
                    setVolumeLevel(0.8);
                    source.onended = () => {
                        setVolumeLevel(0);
                        // cleanup
                        scheduledSourcesRef.current = scheduledSourcesRef.current.filter(s => s !== source);
                    };
                }

                // Handle Interruption
                if (msg.serverContent?.interrupted) {
                    scheduledSourcesRef.current.forEach(s => s.stop());
                    scheduledSourcesRef.current = [];
                    if (audioContextRef.current) {
                        nextStartTimeRef.current = audioContextRef.current.currentTime;
                    }
                }
            },
            onclose: () => {
                setStatus('idle');
                setIsConnected(false);
            },
            onerror: (err) => {
                console.error(err);
                setStatus('error');
            }
        }
      });
      
      // Store the session promise/object wrapper
      sessionPromise.then(sess => {
          sessionRef.current = sess;
      });

    } catch (e) {
      console.error("Connection failed", e);
      setStatus('error');
    }
  };

  const disconnectSession = () => {
    // 1. Close Gemini Session
    // Note: The SDK doesn't expose a clean .close() on the session object in the prompt docs, 
    // usually we just stop sending and close ws. Assuming implicit cleanup on component unmount or reload for now
    // In a real impl, we'd trigger a close event or rely on the object destructor.
    // Based on provided docs: "Use `session.close()`"
    if (sessionRef.current && sessionRef.current.close) {
        sessionRef.current.close();
    }
    sessionRef.current = null;

    // 2. Stop Audio Context
    if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
    }

    // 3. Stop Mic Stream
    if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach(t => t.stop());
        audioStreamRef.current = null;
    }

    if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
    }

    if (inputSourceRef.current) {
        inputSourceRef.current.disconnect();
        inputSourceRef.current = null;
    }

    if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
    }

    setIsConnected(false);
    setStatus('idle');
    setVolumeLevel(0);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  // --- Render ---

  return (
    <div className="h-full flex flex-col max-w-5xl mx-auto animate-in fade-in duration-500 pb-10">
      
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
            <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-6 h-6 text-indigo-600" /> Live Simulation
            </h2>
            <p className="text-slate-500 text-sm">Real-time voice interview with Gemini Live.</p>
        </div>
        <div className="flex gap-3">
             {status === 'active' && (
                 <div className="flex items-center gap-2 px-3 py-1 bg-red-50 text-red-600 rounded-full text-xs font-bold uppercase tracking-wider animate-pulse">
                     <span className="w-2 h-2 bg-red-600 rounded-full"></span> Live
                 </div>
             )}
        </div>
      </div>

      {/* Main Studio Area */}
      <div className="flex-1 bg-slate-900 rounded-3xl relative overflow-hidden flex flex-col items-center justify-center shadow-2xl border border-slate-800">
          
          {/* Background Grid */}
          <div className="absolute inset-0 opacity-10" 
               style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '40px 40px' }}>
          </div>

          {/* Visualizer Canvas */}
          <div className="relative z-10 w-full max-w-lg aspect-square flex items-center justify-center">
             <canvas 
                ref={canvasRef} 
                width={400} 
                height={400} 
                className="w-full h-full"
             />
             {/* Fallback/Status text when not active */}
             {!isConnected && status !== 'connecting' && (
                 <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                     <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-6 border border-slate-700 shadow-lg">
                        <Mic className="w-8 h-8 text-slate-400" />
                     </div>
                     <h3 className="text-white font-bold text-2xl mb-2">Ready to Interview?</h3>
                     <p className="text-slate-400 max-w-xs leading-relaxed">
                         I've read your resume and the job description for <strong>{context.company}</strong>.
                     </p>
                 </div>
             )}

             {status === 'connecting' && (
                 <div className="absolute inset-0 flex items-center justify-center">
                     <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
                 </div>
             )}
          </div>
          
          {/* Context Pill */}
          {isConnected && (
              <div className="absolute top-8 left-1/2 -translate-x-1/2 bg-slate-800/80 backdrop-blur-md px-6 py-2 rounded-full border border-slate-700 flex items-center gap-3">
                  <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse"></div>
                  <span className="text-slate-200 text-sm font-medium">Interviewing for {context.role}</span>
              </div>
          )}

          {/* Controls Bar */}
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-6">
              
              {!isConnected ? (
                  <button 
                    onClick={startSession}
                    disabled={status === 'connecting'}
                    className="flex items-center gap-3 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full font-bold text-lg shadow-lg shadow-indigo-900/50 transition-all hover:scale-105"
                  >
                      {status === 'connecting' ? 'Connecting...' : 'Start Interview'}
                  </button>
              ) : (
                  <>
                    <button 
                        onClick={toggleMute}
                        className={`w-14 h-14 rounded-full flex items-center justify-center text-xl transition-all ${isMuted ? 'bg-red-500 text-white' : 'bg-slate-800 text-white hover:bg-slate-700'}`}
                        title={isMuted ? "Unmute" : "Mute"}
                    >
                        {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                    </button>

                    <button 
                        onClick={disconnectSession}
                        className="w-20 h-20 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shadow-lg shadow-red-900/50 transition-all hover:scale-105"
                        title="End Call"
                    >
                        <PhoneOff className="w-8 h-8 fill-current" />
                    </button>
                  </>
              )}
          </div>
      </div>

      <div className="mt-6 flex items-start gap-3 p-4 bg-blue-50 border border-blue-100 rounded-xl">
            <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
                <h4 className="font-bold text-blue-900 text-sm">Pro Tip</h4>
                <p className="text-blue-800 text-xs mt-1">
                    This uses Gemini's Multimodal Live API. It is capable of handling interruptions. Feel free to cut the interviewer off if you want to clarify a point, just like a real conversation.
                </p>
            </div>
      </div>
    </div>
  );
};

export default LiveInterview;