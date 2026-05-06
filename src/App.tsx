/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { 
  Languages, 
  Mic, 
  MicOff, 
  Volume2, 
  Copy, 
  Share2, 
  Download, 
  History, 
  ArrowRight,
  ChevronDown,
  Trash2,
  X,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { translateToGujarati } from './services/geminiService';
import { TranslationHistoryItem, AppMode } from './types';

export default function App() {
  const [inputText, setInputText] = useState('');
  const [outputResult, setOutputResult] = useState<{
    text: string;
    lang: string;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [mode, setMode] = useState<AppMode>('text');
  const [history, setHistory] = useState<TranslationHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Load and monitor voices
  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      setAvailableVoices(voices);
    };
    
    loadVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // Auto-speak output when it changes
  useEffect(() => {
    if (outputResult && !isLoading) {
      // Small delay to ensure voices are loaded and UI is ready
      const timer = setTimeout(() => playVoice(), 200);
      return () => clearTimeout(timer);
    }
  }, [outputResult, isLoading]);

  // Load history from localStorage
  useEffect(() => {
    const savedHistory = localStorage.getItem('rana_gujarati_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error('Failed to parse history');
      }
    }
  }, []);

  // Save history to localStorage
  useEffect(() => {
    localStorage.setItem('rana_gujarati_history', JSON.stringify(history));
  }, [history]);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;

      recognitionRef.current.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0])
          .map((result: any) => result.transcript)
          .join('');
        setInputText(transcript);
      };

      recognitionRef.current.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setError(`Speech recognition error: ${event.error}`);
        setIsRecording(false);
      };
    }
  }, []);

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
    } else {
      setError(null);
      try {
        recognitionRef.current?.start();
        setIsRecording(true);
      } catch (e) {
        setError('Speech recognition not supported or permission denied.');
      }
    }
  };

  const handleTranslate = async (textToTranslate = inputText) => {
    if (!textToTranslate.trim()) return;
    
    setIsLoading(true);
    setError(null);
    try {
      const result = await translateToGujarati(textToTranslate);
      setOutputResult({
        text: result.translatedText,
        lang: result.detectedLanguage
      });

      const newItem: TranslationHistoryItem = {
        id: crypto.randomUUID(),
        originalText: textToTranslate,
        translatedText: result.translatedText,
        detectedLanguage: result.detectedLanguage,
        timestamp: Date.now()
      };
      setHistory(prev => [newItem, ...prev].slice(0, 50));
    } catch (err: any) {
      setError(err.message || 'Translation failed');
    } finally {
      setIsLoading(false);
    }
  };

  const playVoice = () => {
    if (!outputResult) return;
    
    // Stop any existing speech
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(outputResult.text);
    
    // Improved voice selection
    const voices = availableVoices.length > 0 ? availableVoices : window.speechSynthesis.getVoices();
    
    // Priority: 1. Exact match gu-IN, 2. Starts with gu, 3. Name contains Gujarati
    const gujVoice = voices.find(v => v.lang === 'gu-IN') || 
                     voices.find(v => v.lang.startsWith('gu')) ||
                     voices.find(v => v.name.toLowerCase().includes('gujarati'));
    
    if (gujVoice) {
      utterance.voice = gujVoice;
      console.log('Selected Gujarati voice:', gujVoice.name);
    } else {
      console.warn('Gujarati voice not found on this system. Falling back to default language detection.');
    }
    
    utterance.lang = 'gu-IN';
    utterance.rate = 0.95; // Slightly slower for clarity
    utterance.pitch = 1.0;
    
    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const copyToClipboard = () => {
    if (!outputResult) return;
    navigator.clipboard.writeText(outputResult.text);
    // Simple toast would be nice here
  };

  const shareText = async () => {
    if (!outputResult) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Rana Gujarati AI Translation',
          text: outputResult.text,
        });
      } catch (e) {
        console.error('Share failed');
      }
    } else {
      copyToClipboard();
    }
  };

  const downloadTxt = () => {
    if (!outputResult) return;
    const element = document.createElement("a");
    const file = new Blob([`Original: ${inputText}\nDetected Language: ${outputResult.lang}\n\nGujarati Translation:\n${outputResult.text}`], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = `translation_${Date.now()}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const deleteHistoryItem = (id: string) => {
    setHistory(prev => prev.filter(item => item.id !== id));
  };

  const clearAllHistory = () => {
    if (confirm('Clear all translation history?')) {
      setHistory([]);
    }
  };

  const loadFromHistory = (item: TranslationHistoryItem) => {
    setInputText(item.originalText);
    setOutputResult({
      text: item.translatedText,
      lang: item.detectedLanguage
    });
    setShowHistory(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-bg-base flex flex-col items-center p-4 md:p-8">
      {/* Header */}
      <header className="w-full max-w-4xl flex items-center justify-between mb-12">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center text-white shadow-lg shadow-primary/20">
            <Languages size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-primary tracking-tight">Rana Gujarati AI</h1>
            <p className="text-xs text-text-muted font-medium uppercase tracking-widest">Translate and Speak Gujarati Instantly</p>
          </div>
        </div>
        
        <button 
          onClick={() => setShowHistory(true)}
          className="p-2.5 rounded-full hover:bg-gray-100 transition-colors relative"
          title="History"
        >
          <History size={22} className="text-primary" />
          {history.length > 0 && (
            <span className="absolute top-1 r-1 w-2 h-2 bg-accent rounded-full border-2 border-white"></span>
          )}
        </button>
      </header>

      <main className="w-full max-w-2xl space-y-8 flex-grow">
        {/* Mode Toggle */}
        <div className="flex bg-gray-100 p-1 rounded-2xl self-center w-fit mx-auto shadow-inner">
          <button 
            onClick={() => setMode('text')}
            className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all ${mode === 'text' ? 'bg-white text-primary shadow-sm' : 'text-text-muted hover:text-text-base'}`}
          >
            Text Mode
          </button>
          <button 
            onClick={() => setMode('voice')}
            className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all ${mode === 'voice' ? 'bg-white text-primary shadow-sm' : 'text-text-muted hover:text-text-base'}`}
          >
            Voice Mode
          </button>
        </div>

        {/* Input Section */}
        <section className="relative group">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-sm focus-within:border-primary/30 focus-within:shadow-xl focus-within:shadow-primary/5 transition-all p-6 min-h-[200px] flex flex-col">
            <textarea
              className="flex-grow w-full resize-none bg-transparent outline-none text-lg md:text-xl placeholder:text-gray-300 font-medium"
              placeholder={mode === 'text' ? "Enter text in any language..." : "Click the microphone and speak..."}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              readOnly={isRecording}
            />
            
            <div className="flex items-center justify-between mt-4">
              <div className="flex items-center gap-4">
                <AnimatePresence>
                  {outputResult && (
                    <motion.div 
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      className="text-xs font-semibold px-2.5 py-1 bg-gray-100 text-text-muted rounded-full uppercase tracking-tighter"
                    >
                      {outputResult.lang} detected
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex items-center gap-2">
                {mode === 'voice' && (
                  <button
                    onClick={toggleRecording}
                    className={`p-4 rounded-full transition-all ${isRecording ? 'bg-red-500 text-white animate-pulse' : 'bg-primary text-white hover:bg-primary/90'}`}
                  >
                    {isRecording ? <MicOff size={24} /> : <Mic size={24} />}
                  </button>
                )}
                {inputText.length > 0 && !isRecording && (
                  <button
                    onClick={() => handleTranslate()}
                    disabled={isLoading}
                    className="flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-2xl font-bold hover:bg-primary/90 disabled:opacity-50 transition-all shadow-lg shadow-primary/20"
                  >
                    {isLoading ? "Translating..." : (
                      <>
                        Translate <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
          
          {error && (
            <motion.p 
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute -bottom-6 left-6 text-xs text-red-500 font-medium font-mono"
            >
              {error}
            </motion.p>
          )}
        </section>

        {/* Output Section */}
        <AnimatePresence mode="wait">
          {outputResult && (
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-primary/5 rounded-3xl p-8 border border-primary/10 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                <Languages size={100} className="text-primary rotate-12" />
              </div>

              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-primary/60">Gujarati Output</span>
                  <button 
                    onClick={playVoice}
                    className="p-3 bg-white rounded-full text-primary shadow-sm hover:shadow-md transition-all group"
                    title="Play Audio"
                  >
                    <Volume2 size={24} className="group-active:scale-95 transition-transform" />
                  </button>
                </div>
                
                <h2 className="text-3xl md:text-4xl font-bold text-primary leading-tight gujarati-font">
                  {outputResult.text}
                </h2>

                <div className="flex items-center gap-4 mt-8 pt-6 border-t border-primary/10">
                  <button onClick={copyToClipboard} className="flex items-center gap-2 text-xs font-bold text-primary/80 hover:text-primary transition-colors">
                    <Copy size={16} /> Copy
                  </button>
                  <button onClick={shareText} className="flex items-center gap-2 text-xs font-bold text-primary/80 hover:text-primary transition-colors">
                    <Share2 size={16} /> Share
                  </button>
                  <button onClick={downloadTxt} className="flex items-center gap-2 text-xs font-bold text-primary/80 hover:text-primary transition-colors">
                    <Download size={16} /> Download .TXT
                  </button>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* History Sidebar */}
      <AnimatePresence>
        {showHistory && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHistory(false)}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-white z-50 shadow-2xl flex flex-col"
            >
              <div className="p-6 border-bottom flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-display font-bold text-primary">Translation History</h3>
                  <p className="text-xs text-text-muted font-medium">{history.length} saved entries</p>
                </div>
                <button 
                  onClick={() => setShowHistory(false)}
                  className="p-2 rounded-full hover:bg-gray-100 transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="flex-grow overflow-y-auto p-4 space-y-4">
                {history.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-40">
                    <History size={48} className="mb-4" />
                    <p className="text-sm font-medium">Your translation history will appear here.</p>
                  </div>
                ) : (
                  history.map((item) => (
                    <div 
                      key={item.id}
                      className="group bg-gray-50 rounded-2xl p-4 border border-transparent hover:border-primary/10 hover:bg-white hover:shadow-lg transition-all cursor-pointer relative"
                      onClick={() => loadFromHistory(item)}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted">{item.detectedLanguage}</span>
                        <span className="text-[10px] font-medium text-text-muted">{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-sm font-medium text-text-base line-clamp-1 mb-1">{item.originalText}</p>
                      <p className="text-sm font-bold text-primary line-clamp-1">{item.translatedText}</p>
                      
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteHistoryItem(item.id);
                        }}
                        className="absolute top-2 right-2 p-1.5 opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-500 transition-all hover:scale-110"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {history.length > 0 && (
                <div className="p-4 border-t">
                  <button 
                    onClick={clearAllHistory}
                    className="w-full py-3 rounded-xl text-xs font-bold text-red-500 hover:bg-red-50 transition-colors flex items-center justify-center gap-2"
                  >
                    <Trash2 size={14} /> Clear All History
                  </button>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="w-full max-w-4xl py-12 mt-12 border-t border-gray-100 flex flex-col md:flex-row items-center justify-between gap-4">
        <p className="text-xs font-medium text-text-muted">&copy; 2026 Rana Gujarati AI. All rights reserved.</p>
        <div className="flex items-center gap-6">
          <a href="#" className="text-xs font-bold text-text-muted hover:text-primary transition-colors">Privacy</a>
          <a href="#" className="text-xs font-bold text-text-muted hover:text-primary transition-colors">Terms</a>
          <a href="#" className="text-xs font-bold text-text-muted hover:text-primary transition-colors">v1.2.0</a>
        </div>
      </footer>
    </div>
  );
}
