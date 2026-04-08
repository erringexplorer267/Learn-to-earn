/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { 
  Zap, 
  Mic, 
  Award, 
  Wallet, 
  ChevronRight,
  Share2,
  CheckCircle2,
  Brain,
  Sparkles,
  Binary,
  Trophy,
  ArrowLeft,
  Terminal,
  Activity,
  Send,
  MicOff,
  UserCheck,
  Lock,
  BookOpen,
  ShieldCheck,
  X,
  MessageSquare,
  HelpCircle,
  ExternalLink,
  ListChecks,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Radar, 
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  PolarRadiusAxis, 
  ResponsiveContainer 
} from 'recharts';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { GoogleGenAI, Type } from "@google/genai";
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from 'react-katex';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Gemini Client Setup
const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY || "" });

// Helper for Gemini calls with exponential backoff
async function callGeminiWithRetry(params: any, maxRetries = 3, timeout = 60000) {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      console.log(`Attempt ${i + 1}/${maxRetries} for Gemini API call`);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      const result = await ai.models.generateContent({
        ...params,
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      console.log('Gemini API call successful');
      return result;
    } catch (error: any) {
      console.error(`Gemini API call attempt ${i + 1} failed:`, error);
      lastError = error;
      const errorMsg = error?.message || String(error);
      if (errorMsg.includes('429') || errorMsg.includes('RESOURCE_EXHAUSTED')) {
        if (i < maxRetries - 1) {
          const delay = Math.pow(2, i) * 2000 + Math.random() * 1000;
          console.warn(`Rate limit hit. Retrying in ${Math.round(delay)}ms... (Attempt ${i + 1}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
      }
      // For other errors, don't retry
      break;
    }
  }
  console.error('All Gemini API attempts failed, throwing last error:', lastError);
  throw lastError;
}

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import jsPDF from 'jspdf';

// --- Types ---

type ExamStep = 'intro' | 'domain' | 'quiz' | 'feedback' | 'result';

type QuizQuestion = {
  id: string;
  type: 'mcq' | 'open';
  question: string;
  options?: string[];
  correct?: string;
  answerKey?: string;
  explanation?: string;
  wordLimit?: number;
};

type SolutionDetail = {
  id: string;
  question: string;
  userAnswer: string;
  modelAnswer?: string;
  difference?: string;
  score?: number;
  correct?: string;
  explanation?: string;
};

type CertData = {
  domain: string;
  score: number;
  accuracy: number;
  solEarned: number;
  date: string;
};

type MasterNote = {
  id: string;
  domain: string;
  module: string;
  createdAt: string;
  qa: Array<{ question: string; answer: string }>;
};

// --- Components ---

const MarkdownContent = ({ content }: { content: string }) => {
  return (
    <motion.div 
      initial="hidden"
      animate="visible"
      variants={{
        visible: { transition: { staggerChildren: 0.1 } }
      }}
      className="markdown-content space-y-6"
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <motion.h1 
              variants={{ hidden: { opacity: 0, x: -20 }, visible: { opacity: 1, x: 0 } }}
              className="text-4xl font-display font-black mb-8 mt-12 text-white border-l-8 border-neon-cyan pl-6 tracking-tighter uppercase italic bg-white/5 py-4 rounded-r-xl"
            >
              {children}
            </motion.h1>
          ),
          h2: ({ children }) => (
            <motion.h2 
              variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
              className="text-2xl font-display font-bold mb-6 mt-10 text-neon-cyan flex items-center gap-3 bg-neon-cyan/5 p-4 rounded-xl border border-neon-cyan/20 shadow-[0_0_15px_rgba(0,242,255,0.05)]"
            >
              <Zap className="w-6 h-6 fill-current" /> {children}
            </motion.h2>
          ),
          h3: ({ children }) => (
            <motion.h3 
              variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
              className="text-xl font-bold mb-4 mt-8 text-white/90 border-b-2 border-white/10 pb-2 flex items-center gap-2"
            >
              <ChevronRight className="w-5 h-5 text-electric-purple" /> {children}
            </motion.h3>
          ),
          p: ({ children }) => (
            <motion.p 
              variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
              className="text-white/70 leading-relaxed mb-6 text-base md:text-lg font-sans selection:bg-neon-cyan selection:text-black"
            >
              {children}
            </motion.p>
          ),
          ul: ({ children }) => (
            <motion.ul 
              variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8 mt-4"
            >
              {children}
            </motion.ul>
          ),
          li: ({ children }) => (
            <motion.li 
              variants={{ hidden: { opacity: 0, scale: 0.95 }, visible: { opacity: 1, scale: 1 } }}
              className="flex items-start gap-4 p-4 bg-white/5 border border-white/10 rounded-xl hover:border-neon-cyan/30 transition-all group"
            >
              <div className="mt-1 w-2 h-2 rounded-full bg-neon-cyan group-hover:scale-125 transition-transform shadow-[0_0_10px_rgba(0,242,255,0.6)] shrink-0" />
              <span className="text-white/80 group-hover:text-white transition-colors text-sm leading-snug">{children}</span>
            </motion.li>
          ),
          code: ({ children }) => (
            <code className="bg-neon-cyan/10 text-neon-cyan px-2 py-0.5 rounded font-mono text-sm border border-neon-cyan/20 font-bold">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <motion.div 
              variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
              className="relative group"
            >
              <div className="absolute -top-3 left-4 px-2 py-1 bg-cyber-lime text-black text-[10px] font-black rounded uppercase tracking-widest z-10">
                Source Code
              </div>
              <pre className="bg-[#050505] border border-white/10 rounded-2xl p-8 my-8 overflow-x-auto font-mono text-sm text-cyber-lime shadow-[inset_0_0_30px_rgba(0,0,0,0.5)] scrollbar-thin scrollbar-thumb-white/10">
                {children}
              </pre>
            </motion.div>
          ),
          blockquote: ({ children }) => (
            <motion.blockquote 
              variants={{ hidden: { opacity: 0, x: 10 }, visible: { opacity: 1, x: 0 } }}
              className="border-l-4 border-electric-purple bg-gradient-to-r from-electric-purple/10 to-transparent p-8 my-8 rounded-r-2xl italic text-white/80 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <Brain className="w-16 h-16 text-electric-purple" />
              </div>
              <div className="relative z-10 text-lg leading-relaxed">
                {children}
              </div>
            </motion.blockquote>
          ),
          strong: ({ children }) => (
            <strong className="text-neon-cyan font-black bg-neon-cyan/5 px-1.5 rounded border-b border-neon-cyan/30">
              {children}
            </strong>
          ),
          table: ({ children }) => (
            <div className="my-8 overflow-x-auto rounded-xl border border-white/10 bg-white/5">
              <table className="w-full text-left border-collapse">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-neon-cyan/10 border-b border-white/10">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-neon-cyan">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-6 py-4 text-sm text-white/60 border-b border-white/5">
              {children}
            </td>
          ),
          a: ({ href, children }) => (
            <a 
              href={href} 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-neon-cyan hover:underline inline-flex items-center gap-1 font-bold group"
            >
              {children} <ExternalLink className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </a>
          )
        }}
      >
        {content}
      </ReactMarkdown>
    </motion.div>
  );
};

const MASTERY_DATA = [
  { skill: 'Pedagogy', score: 78 },
  { skill: 'Architecture', score: 84 },
  { skill: 'Ethics', score: 72 },
  { skill: 'Engagement', score: 68 },
  { skill: 'Strategy', score: 80 },
];

const Navbar = () => {
  const isTutorQualified = (() => {
    const flag = localStorage.getItem('tutor_qualified') === 'true';
    if (!flag) return false;
    try {
      const cert = JSON.parse(localStorage.getItem('tutor_cert_data') || 'null');
      return Boolean(cert && typeof cert.score === 'number' && cert.score >= 60);
    } catch {
      return false;
    }
  })();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 px-6 py-4 flex justify-between items-center bg-[#020202]/80 backdrop-blur-md border-b border-white/5">
      <Link to="/" className="flex items-center gap-2">
        <div className="w-8 h-8 bg-neon-cyan rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(0,242,255,0.5)]">
          <Zap className="text-black w-5 h-5 fill-current" />
        </div>
        <span className="font-display font-bold text-xl tracking-tighter">NEXUS 2.0</span>
      </Link>
      <div className="flex items-center gap-8 text-sm font-medium">
        {isTutorQualified && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1 bg-cyber-lime/10 border border-cyber-lime/20 rounded-full">
              <div className="w-1.5 h-1.5 rounded-full bg-cyber-lime animate-pulse" />
              <span className="text-[10px] font-bold text-cyber-lime uppercase tracking-widest">Qualified Tutor</span>
            </div>
            <Link to="/tutor" className="hover:text-cyber-lime transition-colors font-bold">Tutor Portal</Link>
          </div>
        )}
        <Link to="/forge" className="hover:text-neon-cyan transition-colors">Knowledge Forge</Link>
        <Link to="/certification" className="hover:text-neon-cyan transition-colors">Certification</Link>
        <button className="px-4 py-2 bg-white/5 border border-white/10 rounded-full hover:bg-white/10 transition-all flex items-center gap-2">
          <Wallet className="w-4 h-4 text-neon-cyan" />
          <span>Connect Wallet</span>
        </button>
      </div>
    </nav>
  );
};

// --- Pages ---

const LandingPage = () => (
  <div className="min-h-screen flex flex-col lg:flex-row">
    {/* Left Side: Path of the Master */}
    <Link 
      to="/certification"
      className="flex-1 group relative overflow-hidden flex flex-col items-center justify-center p-12 border-r border-white/5 bg-gradient-to-br from-black to-neon-cyan/5 hover:to-neon-cyan/10 transition-all"
    >
      <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20" />
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 text-center"
      >
        <div className="w-20 h-20 bg-neon-cyan/20 rounded-full flex items-center justify-center mx-auto mb-8 border border-neon-cyan/50 shadow-[0_0_30px_rgba(0,242,255,0.2)] group-hover:scale-110 transition-transform">
          <Trophy className="w-10 h-10 text-neon-cyan" />
        </div>
        <h2 className="text-4xl lg:text-5xl font-display font-black mb-4 tracking-tight">PATH OF THE <span className="text-neon-cyan">MASTER</span></h2>
        <p className="text-white/60 max-w-sm mx-auto mb-8">
          Undergo the Socratic Voice Exam. Prove your mastery, mint your cNFT, and become a Shadow Tutor.
        </p>
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-neon-cyan text-black font-bold rounded-xl shadow-[0_0_20px_rgba(0,242,255,0.4)]">
          Start Certification <ChevronRight className="w-5 h-5" />
        </div>
      </motion.div>
    </Link>

    {/* Right Side: Path of the Learner */}
    <Link 
      to="/forge"
      className="flex-1 group relative overflow-hidden flex flex-col items-center justify-center p-12 bg-gradient-to-bl from-black to-electric-purple/5 hover:to-electric-purple/10 transition-all"
    >
      <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20" />
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="relative z-10 text-center"
      >
        <div className="w-20 h-20 bg-electric-purple/20 rounded-full flex items-center justify-center mx-auto mb-8 border border-electric-purple/50 shadow-[0_0_30px_rgba(188,19,254,0.2)] group-hover:scale-110 transition-transform">
          <Brain className="w-10 h-10 text-electric-purple" />
        </div>
        <h2 className="text-4xl lg:text-5xl font-display font-black mb-4 tracking-tight">KNOWLEDGE <span className="text-electric-purple">FORGE</span></h2>
        <p className="text-white/60 max-w-sm mx-auto mb-8">
          Enter any topic and learn through three unique AI personas. From essence to architecture.
        </p>
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-electric-purple text-white font-bold rounded-xl shadow-[0_0_20px_rgba(188,19,254,0.4)]">
          Enter the Forge <ChevronRight className="w-5 h-5" />
        </div>
      </motion.div>
    </Link>
  </div>
);

const KnowledgeForge = () => {
  const [topic, setTopic] = useState('');
  const [activePersona, setActivePersona] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [intensity, setIntensity] = useState(0);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizData, setQuizData] = useState<any[]>([]);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [showConsult, setShowConsult] = useState(false);
  const [consultMessages, setConsultMessages] = useState<{role: string, text: string}[]>([]);
  const [consultInput, setConsultInput] = useState('');
  const [isConsulting, setIsConsulting] = useState(false);

  const [masterNotes, setMasterNotes] = useState<MasterNote[]>(() => {
    const raw = localStorage.getItem('master_notes');
    return raw ? JSON.parse(raw) : [];
  });
  const [forgeNoteSearch, setForgeNoteSearch] = useState('');

  const topicRelevantNotes = topic.trim()
    ? masterNotes.filter((note) =>
        note.domain.toLowerCase().includes(topic.toLowerCase()) ||
        note.module.toLowerCase().includes(topic.toLowerCase())
      )
    : [];

  const filteredForgeNotes = topicRelevantNotes.filter((note) => {
    if (!forgeNoteSearch.trim()) return true;
    const query = forgeNoteSearch.toLowerCase();
    return (
      note.domain.toLowerCase().includes(query) ||
      note.module.toLowerCase().includes(query) ||
      note.qa.some((qa) => qa.question.toLowerCase().includes(query) || qa.answer.toLowerCase().includes(query))
    );
  });

  const personas = [
    { id: 'quick-silver', name: 'Quick-Silver', icon: Sparkles, color: 'text-neon-cyan', bg: 'bg-neon-cyan/10', border: 'border-neon-cyan/30', desc: '5-minute Essence Brief' },
    { id: 'architect', name: 'The Architect', icon: Binary, color: 'text-cyber-lime', bg: 'bg-cyber-lime/10', border: 'border-cyber-lime/30', desc: 'Math & Logic Deep Dive' },
    { id: 'elite-coach', name: 'Elite Coach', icon: Trophy, color: 'text-electric-purple', bg: 'bg-electric-purple/10', border: 'border-electric-purple/30', desc: 'Professional Bootcamp' },
  ];

  const generateLesson = async (personaId: string) => {
    if (!topic) return;
    setActivePersona(personaId);
    setIsGenerating(true);
    setContent('');
    setIntensity(0);

    try {
      const personaRes = await fetch('/api/forge/persona', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, persona: personaId })
      });
      const { systemPrompt } = await personaRes.json();

      const result = await callGeminiWithRetry({
        model: "gemini-2.5-flash",
        contents: [{ role: 'user', parts: [{ text: `Teach me about ${topic}` }] }],
        config: { systemInstruction: systemPrompt }
      });

      setContent(result.text || "No content generated.");
      
      if (personaId === 'elite-coach') {
        // Simulate intensity growth
        let i = 0;
        const interval = setInterval(() => {
          i += 10;
          setIntensity(i);
          if (i >= 100) clearInterval(interval);
        }, 200);
      }
    } catch (error: any) {
      console.error(error);
      if (error?.message?.includes('429')) {
        setContent("The Forge is currently overloaded. Please wait a moment and try again.");
      } else {
        setContent("Forge failed to ignite. Check your connection.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const generateMasterNotePDF = (note: MasterNote) => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    pdf.setFillColor(2, 2, 2);
    pdf.rect(0, 0, 210, 297, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(22);
    pdf.setTextColor(57, 255, 20);
    pdf.text('NEXUS MASTER NOTES', 105, 25, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(12);
    pdf.setTextColor(255, 255, 255);
    pdf.text(`Domain: ${note.domain}`, 20, 40);
    pdf.text(`Module: ${note.module}`, 20, 48);
    pdf.text(`Created: ${new Date(note.createdAt).toLocaleString()}`, 20, 56);

    let y = 70;
    note.qa.forEach((qa, idx) => {
      if (y > 270) {
        pdf.addPage();
        y = 20;
      }
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.text(`${idx + 1}. ${qa.question}`, 20, y);
      y += 6;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      const lines = pdf.splitTextToSize(qa.answer, 170);
      pdf.text(lines, 20, y);
      y += lines.length * 6 + 8;
    });

    pdf.save(`nexus-master-notes-${note.domain.replace(/\s+/g, '_')}.pdf`);
  };

  const generateQuiz = async () => {
    setIsGeneratingQuiz(true);
    setShowQuiz(true);
    try {
      const result = await callGeminiWithRetry({
        model: "gemini-2.5-flash", // Switched to Flash for faster, higher-quota quiz generation
        contents: [{ role: 'user', parts: [{ text: `Based on this lesson content: "${content}", generate a 5-question multiple choice quiz. Return ONLY a JSON array of objects with "question", "options" (array of 4 strings), and "correctIndex" (0-3).` }] }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctIndex: { type: Type.INTEGER }
              },
              required: ["question", "options", "correctIndex"]
            }
          }
        }
      });
      const data = JSON.parse(result.text || "[]");
      setQuizData(data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleConsult = async () => {
    if (!consultInput.trim()) return;
    const userMsg = { role: 'user', text: consultInput };
    setConsultMessages(prev => [...prev, userMsg]);
    setConsultInput('');
    setIsConsulting(true);

    try {
      const result = await callGeminiWithRetry({
        model: "gemini-2.5-flash", // Switched to Flash for chat/consultation
        contents: [
          { role: 'user', parts: [{ text: `Context: ${content}\n\nUser Question: ${consultInput}` }] }
        ],
        config: {
          systemInstruction: "You are the Shadow Tutor Agent. Answer questions specifically about the current lesson content. Be brief, technical, and helpful."
        }
      });
      setConsultMessages(prev => [...prev, { role: 'model', text: result.text || "" }]);
    } catch (error) {
      console.error(error);
    } finally {
      setIsConsulting(false);
    }
  };

  return (
    <div className="pt-32 pb-20 px-6 max-w-7xl mx-auto">
      {!activePersona ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto text-center">
          <h2 className="text-5xl font-display font-black mb-8 tracking-tight">WHAT SHALL WE <span className="text-electric-purple">FORGE?</span></h2>
          <div className="relative mb-12">
            <input 
              type="text" 
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Enter a topic (e.g. Quantum Computing)"
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-8 py-6 text-xl focus:outline-none focus:border-electric-purple transition-all"
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2">
              <Brain className="w-8 h-8 text-white/20" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {personas.map(p => (
              <button 
                key={p.id}
                onClick={() => generateLesson(p.id)}
                disabled={!topic}
                className={cn(
                  "p-6 rounded-2xl border transition-all text-left group disabled:opacity-50",
                  p.bg, p.border, "hover:scale-105"
                )}
              >
                <p.icon className={cn("w-10 h-10 mb-4", p.color)} />
                <h3 className="font-bold text-lg mb-1">{p.name}</h3>
                <p className="text-xs text-white/40">{p.desc}</p>
              </button>
            ))}
          </div>

          {topic.trim() && (
            <div className="glass-card p-8 mt-10 border-electric-purple/30 max-w-2xl mx-auto">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="text-xl font-display font-bold text-electric-purple">Master Notes</h3>
                  <p className="text-sm text-white/60">Notes created by certified tutors for domains related to your topic.</p>
                </div>
                <div className="w-full md:w-72">
                  <input
                    value={forgeNoteSearch}
                    onChange={(e) => setForgeNoteSearch(e.target.value)}
                    placeholder="Filter notes..."
                    className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-electric-purple"
                  />
                </div>
              </div>

              {topicRelevantNotes.length === 0 ? (
                <p className="text-sm text-white/50">No master notes found for this topic yet. Earn a certification to generate notes for your domain.</p>
              ) : (
                <div className="space-y-4">
                  {filteredForgeNotes.map((note) => (
                    <div key={note.id} className="p-5 bg-white/5 border border-white/10 rounded-xl flex flex-col md:flex-row justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold text-white/80">{note.module}</p>
                        <p className="text-xs text-white/40">{note.domain} • {new Date(note.createdAt).toLocaleDateString()}</p>
                        <p className="text-xs text-white/50 mt-2 line-clamp-3">{note.qa.map((qa) => qa.question).join(' • ')}</p>
                      </div>
                      <button
                        onClick={() => generateMasterNotePDF(note)}
                        className="self-start px-6 py-3 bg-electric-purple text-white font-bold rounded-xl shadow-[0_0_20px_rgba(188,19,254,0.3)] hover:scale-105 transition-transform text-xs"
                      >
                        Download PDF
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </motion.div>
      ) : (
        <div className="grid lg:grid-cols-4 gap-8">
          <div className="lg:col-span-3 space-y-8">
            <div className="flex items-center justify-between">
              <button onClick={() => setActivePersona(null)} className="flex items-center gap-2 text-white/40 hover:text-white transition-colors">
                <ArrowLeft className="w-4 h-4" /> Back to Forge
              </button>
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold uppercase tracking-widest text-white/40">Topic:</span>
                <span className="text-xs font-bold uppercase tracking-widest text-electric-purple">{topic}</span>
              </div>
            </div>

            <div className="glass-card p-8 min-h-[500px] relative overflow-hidden flex flex-col">
              {/* Reading Progress Bar */}
              {!isGenerating && content && (
                <div className="absolute top-0 left-0 w-full h-1 bg-white/5 z-20">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: '100%' }}
                    transition={{ duration: 30, ease: "linear" }}
                    className="h-full bg-neon-cyan shadow-[0_0_10px_rgba(0,242,255,0.8)]"
                  />
                </div>
              )}

              {isGenerating ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-4 py-20">
                  <div className="w-16 h-16 border-4 border-neon-cyan border-t-transparent rounded-full animate-spin shadow-[0_0_20px_rgba(0,242,255,0.3)]" />
                  <p className="text-sm font-mono animate-pulse text-neon-cyan uppercase tracking-[0.2em]">Igniting the Forge...</p>
                </div>
              ) : (
                <>
                  <motion.div 
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }} 
                    className="flex-1 max-w-none pb-20"
                  >
                    <MarkdownContent content={content} />
                  </motion.div>

                  {/* Lesson Controls */}
                  {content && (
                    <motion.div 
                      initial={{ y: 50, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      className="sticky bottom-0 left-0 right-0 p-6 bg-[#020202]/90 backdrop-blur-md border-t border-white/10 flex flex-wrap items-center justify-between gap-4 -mx-8 -mb-8 z-30"
                    >
                      <div className="flex items-center gap-4">
                        <button 
                          onClick={generateQuiz}
                          className="flex items-center gap-2 px-4 py-2 bg-electric-purple text-white rounded-lg hover:scale-105 transition-all text-xs font-bold shadow-[0_0_15px_rgba(188,19,254,0.3)]"
                        >
                          <ListChecks className="w-4 h-4" /> Attempt Quiz
                        </button>
                        <button className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-all text-xs font-bold">
                          <Share2 className="w-4 h-4 text-neon-cyan" /> Share Lesson
                        </button>
                        <button 
                          onClick={() => {
                            navigator.clipboard.writeText(content);
                            alert("Lesson copied to clipboard!");
                          }}
                          className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-all text-xs font-bold"
                        >
                          <Terminal className="w-4 h-4 text-cyber-lime" /> Copy Raw
                        </button>
                      </div>
                      <button 
                        onClick={() => setActivePersona(null)}
                        className="flex items-center gap-2 px-6 py-3 bg-neon-cyan text-black font-black rounded-xl shadow-[0_0_20px_rgba(0,242,255,0.4)] hover:scale-105 transition-transform text-sm"
                      >
                        <CheckCircle2 className="w-5 h-5" /> COMPLETE MODULE
                      </button>
                    </motion.div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="space-y-8">
            {activePersona === 'architect' && (
              <div className="glass-card p-6 border-cyber-lime/30 bg-cyber-lime/5">
                <h3 className="font-display font-bold text-sm mb-4 flex items-center gap-2 text-cyber-lime">
                  <Terminal className="w-4 h-4" /> LOGIC ARCHITECTURE
                </h3>
                <div className="space-y-4 text-xs font-mono">
                  <div className="p-4 bg-black/40 rounded-xl border border-cyber-lime/20 relative group overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-cyber-lime/50" />
                    <p className="text-cyber-lime mb-2 font-black tracking-tighter uppercase">01 // AXIOM DEFINITION</p>
                    <p className="text-white/60 leading-relaxed">Establishing the fundamental constraints of the system. Mapping the base layer of the conceptual framework.</p>
                  </div>
                  <div className="p-4 bg-black/40 rounded-xl border border-cyber-lime/20 relative group overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-cyber-lime/50" />
                    <p className="text-cyber-lime mb-2 font-black tracking-tighter uppercase">02 // TRANSFORMATION</p>
                    <p className="text-white/60 leading-relaxed">Applying logical operators to derive secondary states. Synthesizing complex relationships into actionable data.</p>
                  </div>
                </div>
              </div>
            )}

            {activePersona === 'elite-coach' && (
              <div className="glass-card p-6 border-electric-purple/30 bg-gradient-to-b from-electric-purple/5 to-transparent">
                <h3 className="font-display font-bold text-sm mb-4 flex items-center gap-2 text-electric-purple">
                  <Activity className="w-4 h-4" /> INTENSITY METER
                </h3>
                <div className="relative h-6 bg-white/5 rounded-full overflow-hidden mb-2 border border-white/10">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${intensity}%` }}
                    className="h-full bg-gradient-to-r from-electric-purple via-neon-cyan to-cyber-lime shadow-[0_0_15px_rgba(188,19,254,0.5)]"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-[10px] font-black text-white drop-shadow-md">{intensity}% CAPACITY</span>
                  </div>
                </div>
                <div className="flex justify-between text-[10px] font-bold uppercase tracking-tighter text-white/40">
                  <span>Casual</span>
                  <span className={intensity > 80 ? "text-neon-cyan animate-pulse" : ""}>Overdrive</span>
                </div>
              </div>
            )}

            <div className="glass-card p-6">
              <h3 className="font-display font-bold text-sm mb-4">Shadow Tutor</h3>
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
                  <Brain className="w-6 h-6 text-neon-cyan" />
                </div>
                <div>
                  <p className="text-xs font-bold">Agent #X-99</p>
                  <p className="text-[10px] text-white/40">Royalty: 0.01 SOL</p>
                </div>
              </div>
              <button 
                onClick={() => setShowConsult(true)}
                className="w-full py-3 bg-neon-cyan/10 border border-neon-cyan/30 text-neon-cyan rounded-xl text-xs font-bold hover:bg-neon-cyan/20 transition-all flex items-center justify-center gap-2"
              >
                <MessageSquare className="w-4 h-4" /> Consult Agent
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiz Modal */}
      <AnimatePresence>
        {showQuiz && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setShowQuiz(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl glass-card p-8 border-electric-purple/30 max-h-[80vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-2xl font-display font-black text-electric-purple uppercase tracking-tighter flex items-center gap-3">
                  <ListChecks className="w-8 h-8" /> KNOWLEDGE ASSESSMENT
                </h3>
                <button onClick={() => setShowQuiz(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              {isGeneratingQuiz ? (
                <div className="py-20 flex flex-col items-center justify-center gap-4">
                  <div className="w-12 h-12 border-4 border-electric-purple border-t-transparent rounded-full animate-spin" />
                  <p className="text-sm font-mono text-electric-purple animate-pulse">GENERATING ASSESSMENT DATA...</p>
                </div>
              ) : (
                <div className="space-y-8">
                  {quizData.map((q, i) => (
                    <div key={i} className="p-6 bg-white/5 border border-white/10 rounded-2xl">
                      <p className="text-lg font-bold mb-4 flex gap-3">
                        <span className="text-electric-purple">0{i+1}</span> {q.question}
                      </p>
                      <div className="grid grid-cols-1 gap-3">
                        {q.options.map((opt: string, optIdx: number) => (
                          <button 
                            key={optIdx}
                            onClick={() => {
                              if (optIdx === q.correctIndex) alert("Correct!");
                              else alert("Incorrect. Try again.");
                            }}
                            className="p-4 bg-white/5 border border-white/10 rounded-xl text-left text-sm hover:border-neon-cyan hover:bg-neon-cyan/5 transition-all"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Consult Modal */}
      <AnimatePresence>
        {showConsult && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setShowConsult(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ x: 100, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 100, opacity: 0 }}
              className="relative w-full max-w-md glass-card border-neon-cyan/30 flex flex-col h-[600px]"
            >
              <div className="p-6 border-b border-white/10 flex items-center justify-between bg-neon-cyan/5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-neon-cyan/20 flex items-center justify-center border border-neon-cyan">
                    <Brain className="w-6 h-6 text-neon-cyan" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-neon-cyan">SHADOW AGENT X-99</h3>
                    <p className="text-[10px] text-white/40 uppercase tracking-widest">Consultation Active</p>
                  </div>
                </div>
                <button onClick={() => setShowConsult(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-thin scrollbar-thumb-white/10">
                {consultMessages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-40">
                    <HelpCircle className="w-12 h-12 mb-4" />
                    <p className="text-sm">Ask me anything about the current lesson on <span className="text-neon-cyan font-bold">{topic}</span>.</p>
                  </div>
                )}
                {consultMessages.map((m, i) => (
                  <div key={i} className={cn(
                    "p-4 rounded-2xl text-xs leading-relaxed max-w-[85%]",
                    m.role === 'user' ? "ml-auto bg-neon-cyan text-black font-bold" : "bg-white/5 border border-white/10 text-white/80"
                  )}>
                    {m.text}
                  </div>
                ))}
                {isConsulting && (
                  <div className="flex gap-1 p-2">
                    <div className="w-1.5 h-1.5 bg-neon-cyan rounded-full animate-bounce" />
                    <div className="w-1.5 h-1.5 bg-neon-cyan rounded-full animate-bounce [animation-delay:0.2s]" />
                    <div className="w-1.5 h-1.5 bg-neon-cyan rounded-full animate-bounce [animation-delay:0.4s]" />
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-white/10 bg-black/20">
                <div className="flex gap-2">
                  <input 
                    type="text"
                    value={consultInput}
                    onChange={(e) => setConsultInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleConsult()}
                    placeholder="Ask a question..."
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs focus:outline-none focus:border-neon-cyan transition-colors"
                  />
                  <button 
                    onClick={handleConsult}
                    disabled={isConsulting || !consultInput.trim()}
                    className="p-3 bg-neon-cyan text-black rounded-xl hover:scale-105 transition-transform disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

// --- Certification / Exam ---

const Certification = () => {

  const [step, setStep] = useState<ExamStep>('intro');
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string>('');
  const [isPlayingFeedback, setIsPlayingFeedback] = useState(false);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);

  const [certData, setCertData] = useState<CertData | null>(() => {
    const raw = localStorage.getItem('tutor_cert_data');
    return raw ? JSON.parse(raw) : null;
  });

  const [isQualified, setIsQualified] = useState(() => {
    const flag = localStorage.getItem('tutor_qualified') === 'true';
    if (!flag) return false;
    if (!certData) return false;
    return certData.score >= 60;
  });
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimResult, setClaimResult] = useState<{tutorId: string, blinkUrl: string} | null>(null);

  const [wordCounts, setWordCounts] = useState<Record<string, number>>({});

  const generateQuizForDomain = async (domain: string) => {
    setIsGeneratingQuiz(true);
    try {
      console.log('Starting quiz generation for domain:', domain);
      console.log('API Key available:', !!import.meta.env.VITE_GEMINI_API_KEY);
      
      const prompt = `Generate exactly 5 quiz questions for "${domain}" domain: 3 open-ended, 2 MCQ.

Return ONLY a JSON array with no markdown formatting, code blocks, or extra text:

[
  {"id":"o1","type":"open","question":"...","answerKey":"...","wordLimit":150},
  {"id":"o2","type":"open","question":"...","answerKey":"...","wordLimit":150},
  {"id":"o3","type":"open","question":"...","answerKey":"...","wordLimit":150},
  {"id":"m1","type":"mcq","question":"...","options":["A","B","C","D"],"correct":"A","explanation":"..."},
  {"id":"m2","type":"mcq","question":"...","options":["A","B","C","D"],"correct":"A","explanation":"..."}
]

Do not include \`\`\`json or any markdown formatting. Just the raw JSON array.`;

      console.log('Calling Gemini API...');
      const result = await callGeminiWithRetry({
        model: "gemini-2.5-flash",
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: 2048,
          temperature: 0.7
        }
      }, 3, 30000); // 30 second timeout

      console.log('API call result:', result);
      
      if (!result) {
        throw new Error('API call returned undefined');
      }

      // Access text from candidates array (Google GenAI structure)
      let responseText = '';
      if (result.candidates && result.candidates.length > 0) {
        const candidate = result.candidates[0];
        if (candidate.content && candidate.content.parts && candidate.content.parts.length > 0) {
          responseText = candidate.content.parts[0].text || '';
        }
      }

      if (!responseText) {
        throw new Error('No text found in API response candidates');
      }

      console.log('AI Response:', responseText);
      
      let quizData;
      try {
        // First try to parse as-is
        quizData = JSON.parse(responseText);
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
        
        // Try to extract JSON from markdown code blocks
        let cleanResponse = responseText;
        
        // Remove markdown code block markers
        cleanResponse = cleanResponse.replace(/```json\s*/g, '').replace(/```\s*$/g, '');
        cleanResponse = cleanResponse.replace(/```\s*/g, '');
        
        // Remove any leading/trailing whitespace
        cleanResponse = cleanResponse.trim();
        
        try {
          quizData = JSON.parse(cleanResponse);
        } catch (secondError) {
          console.error('Failed to parse cleaned JSON:', secondError);
          
          // Try to extract JSON array with regex as fallback
          const jsonMatch = cleanResponse.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            try {
              quizData = JSON.parse(jsonMatch[0]);
            } catch (thirdError) {
              console.error('Failed to extract JSON with regex:', thirdError);
              throw new Error('Invalid JSON response from AI');
            }
          } else {
            throw new Error('No JSON found in response');
          }
        }
      }
      
      setQuestions(quizData);
    } catch (error) {
      console.error('Failed to generate quiz:', error);
      // Show error message instead of hardcoded questions
      alert(`Failed to generate quiz for ${domain}. Please try again or contact support.`);
      setQuestions([]);
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  useEffect(() => {
    if (step === 'quiz' && selectedDomain && questions.length === 0) {
      generateQuizForDomain(selectedDomain);
    }
    if (step === 'quiz') {
      setAnswers({});
      setScore(null);
      setFeedback('');
      setWordCounts({});
    }
  }, [step, selectedDomain, questions.length]);

  useEffect(() => {
    const qualifiedFlag = localStorage.getItem('tutor_qualified') === 'true';
    setIsQualified(Boolean(qualifiedFlag && certData && certData.score >= 60));
  }, [certData]);

  const startDomainSelection = () => setStep('domain');
  const chooseDomain = (domain: string) => {
    setSelectedDomain(domain);
    setStep('quiz');
  };

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.onend = () => setIsPlayingFeedback(false);
    setIsPlayingFeedback(true);
    window.speechSynthesis.speak(utterance);
  };

  const [solutionDetails, setSolutionDetails] = useState<SolutionDetail[]>([]);

  const saveCertData = (domain: string, score: number) => {
    const accuracy = score;
    const solEarned = Number(((score / 100) * 0.1).toFixed(3));
    const cert: CertData = {
      domain,
      score,
      accuracy,
      solEarned,
      date: new Date().toISOString(),
    };
    localStorage.setItem('tutor_cert_data', JSON.stringify(cert));
    setCertData(cert);
    return cert;
  };

  const createMasterNote = (domain: string, solutions: SolutionDetail[]) => {
    const note: MasterNote = {
      id: `${domain}-${Date.now()}`,
      domain,
      module: `Certification Review (${domain})`,
      createdAt: new Date().toISOString(),
      qa: solutions.map((s) => ({
        question: s.question,
        answer: s.modelAnswer || s.correct || s.explanation || 'Review the official solution.',
      })),
    };

    try {
      const existing: MasterNote[] = JSON.parse(localStorage.getItem('master_notes') || '[]');
      const updated = [note, ...existing].slice(0, 20);
      localStorage.setItem('master_notes', JSON.stringify(updated));
    } catch {
      localStorage.setItem('master_notes', JSON.stringify([note]));
    }
  };

  const evaluateAnswers = async () => {
    setIsSubmitting(true);

    // MCQ scoring: 10 points each
    const mcqQuestions = questions.filter(q => q.type === 'mcq');
    const mcqScore = mcqQuestions.reduce((acc, q) => {
      const answer = answers[q.id]?.trim() || '';
      const correct = q.correct || '';
      const got = (correct && answer.toLowerCase() === correct.toLowerCase()) ? 10 : 0;
      return acc + got;
    }, 0);

    // Build base solution details for MCQs
    const baseSolutions: SolutionDetail[] = mcqQuestions.map(q => {
      const answer = answers[q.id]?.trim() || '';
      const got = (q.correct && answer.toLowerCase() === q.correct.toLowerCase()) ? 10 : 0;
      return {
        id: q.id,
        question: q.question,
        userAnswer: answer,
        correct: q.correct,
        explanation: q.explanation,
        score: got,
      };
    });

    // Open question scoring: 20 points each (via LLM evaluation)
    const openQuestions = questions.filter(q => q.type === 'open');
    let openScore = 0;
    let openFeedback = '';
    let openResults: any[] = [];

    if (openQuestions.length > 0) {
      const evalPrompt = `You are an expert educator evaluating conceptual understanding. Grade the student's answer out of 20 for each question below based on whether they demonstrate understanding of the main concepts and ideas, NOT exact wording or perfect terminology.

Focus on:
- Does the student show they understand the core concepts?
- Are the main ideas present, even if expressed differently?
- Is the answer logically sound and relevant?
- Give partial credit for partially correct understanding

Do NOT penalize for:
- Different wording or terminology
- Missing minor details
- Slightly different structure
- Natural language variations

Return only a valid JSON object with keys: results (array of {id, score, feedback, modelAnswer, difference}) and overall (string).\n\n` +
        openQuestions.map(q => {
          const student = answers[q.id] || '[no answer]';
          const expected = q.answerKey || 'No model answer provided.';
          return `Q: ${q.question}\nExpected Key Concepts: ${expected}\nStudent Answer: ${student}\n`;
        }).join('\n');

      try {
        const result = await callGeminiWithRetry({
          model: 'gemini-2.5-flash',
          contents: [{ role: 'user', parts: [{ text: evalPrompt }] }],
          config: {
            systemInstruction: `You are a conceptual understanding evaluator. Focus on whether students grasp the main ideas and concepts, not exact wording. Be generous with partial credit for logical answers that show understanding. Output valid JSON only with keys: results (array of {id, score, feedback, modelAnswer, difference}) and overall (string).`,
          },
        });

        const raw = result.text || '';
        let parsed: any = null;
        try {
          parsed = JSON.parse(raw.trim());
        } catch (e) {
          const match = raw.match(/\{[\s\S]*\}/);
          if (match) {
            parsed = JSON.parse(match[0]);
          }
        }

        if (parsed && Array.isArray(parsed.results)) {
          openResults = parsed.results;
          parsed.results.forEach((r: any) => {
            const normalized = Number(r.score) || 0;
            openScore += Math.min(Math.max(normalized, 0), 20);
          });
          openFeedback = parsed.overall || '';
        } else {
          openFeedback = raw;
        }
      } catch (err) {
        console.error('LLM grading failed', err);
        openFeedback = 'Unable to generate detailed feedback at the moment; please try again.';
      }
    }

    const openSolutions = openQuestions.map(q => {
      const student = answers[q.id] || '';
      const matched = openResults.find(r => r.id === q.id) || {};
      return {
        id: q.id,
        question: q.question,
        userAnswer: student,
        modelAnswer: matched.modelAnswer || q.answerKey || '',
        difference: matched.difference || '',
        score: Number(matched.score) || 0,
        explanation: matched.feedback || '',
      } as SolutionDetail;
    });

    const solutionList = [...baseSolutions, ...openSolutions];
    setSolutionDetails(solutionList);

    const totalScore = mcqScore + openScore;
    setScore(totalScore);
    setFeedback(`You scored ${totalScore} / 100.\n\n${openFeedback}`);

    const passed = totalScore >= 60;
    if (passed && selectedDomain) {
      localStorage.setItem('tutor_qualified', 'true');
      saveCertData(selectedDomain, totalScore);
      createMasterNote(selectedDomain, solutionList);
      setIsQualified(true);
      setStep('result');
    } else {
      localStorage.removeItem('tutor_qualified');
      localStorage.removeItem('tutor_cert_data');
      setStep('feedback');
    }

    setIsSubmitting(false);
  };

  const handleClaim = async () => {
    setIsClaiming(true);
    try {
      const res = await fetch('/api/shadow/create-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Master Shadow',
          topic: selectedDomain || 'General Mastery',
          wallet: '6vN6...xYp',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setClaimResult({ tutorId: data.tutorId, blinkUrl: data.blinkUrl });
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsClaiming(false);
    }
  };

  const domains = ["Blockchain", "AI / ML", "Web3", "Cybersecurity", "Instructional Design"];

  const isQualifiedNow = localStorage.getItem('tutor_qualified') === 'true';

  return (
    <div className="pt-32 pb-20 px-6 max-w-4xl mx-auto min-h-screen flex flex-col">
      {step === 'intro' && (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex-1 flex flex-col items-center justify-center">
          <div className="w-24 h-24 rounded-2xl bg-neon-cyan/20 flex items-center justify-center mb-8 border-2 border-neon-cyan shadow-[0_0_50px_rgba(0,242,255,0.3)] rotate-3">
            <ShieldCheck className="w-12 h-12 text-neon-cyan" />
          </div>
          <h2 className="text-6xl font-display font-black mb-4 uppercase tracking-tighter text-center">THE <span className="text-neon-cyan">TUTOR</span> PATH</h2>
          <p className="text-white/60 mb-12 max-w-md text-center text-lg">
            Choose the domain you master, answer a few conceptual questions, and earn your Master Tutor certification.
          </p>

          <button 
            onClick={startDomainSelection}
            className="px-16 py-6 bg-neon-cyan text-black font-black rounded-2xl shadow-[0_0_40px_rgba(0,242,255,0.4)] hover:scale-105 transition-transform flex items-center gap-3"
          >
            START EVALUATION <ChevronRight className="w-6 h-6" />
          </button>
        </motion.div>
      )}

      {step === 'domain' && (
        <div className="flex-1 flex flex-col">
          <div className="mb-10">
            <h2 className="text-5xl font-display font-black mb-4">Pick Your Mastery Domain</h2>
            <p className="text-white/60 max-w-2xl">Select the area where you want to demonstrate expertise. The exam will generate questions tailored to this domain.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {domains.map(domain => (
              <button
                key={domain}
                onClick={() => chooseDomain(domain)}
                className="glass-card p-8 text-left hover:border-neon-cyan/30 transition-all border border-white/10 rounded-2xl"
              >
                <h3 className="text-xl font-display font-bold mb-2">{domain}</h3>
                <p className="text-sm text-white/50">Demonstrate deep understanding across key conceptual and practical areas.</p>
              </button>
            ))}
          </div>

          <div className="mt-10 flex justify-between">
            <button
              onClick={() => setStep('intro')}
              className="px-8 py-4 bg-white/5 border border-white/10 rounded-xl font-bold hover:bg-white/10 transition-all"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {step === 'quiz' && (
        <div className="flex-1 flex flex-col">
          <div className="mb-10">
            <h2 className="text-5xl font-display font-black mb-2">{selectedDomain} Quiz</h2>
            <p className="text-white/60 max-w-2xl">
              Answer 3 open questions and 2 multiple-choice questions. Aim for 60% or higher to earn your certification.
            </p>
          </div>

          {isGeneratingQuiz ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 py-20">
              <div className="w-16 h-16 border-4 border-neon-cyan border-t-transparent rounded-full animate-spin shadow-[0_0_20px_rgba(0,242,255,0.3)]" />
              <p className="text-sm font-mono animate-pulse text-neon-cyan uppercase tracking-[0.2em]">Generating Live Quiz...</p>
            </div>
          ) : (
            <div className="space-y-6">
              {questions.map(q => (
                <div key={q.id} className="glass-card p-6 border-white/10">
                  <p className="text-sm font-bold text-white/80 mb-3">{q.question}</p>
                  {q.type === 'open' ? (
                    <div>
                      <textarea
                        value={answers[q.id] || ''}
                        onChange={(e) => {
                          const value = e.target.value;
                          setAnswers(prev => ({ ...prev, [q.id]: value }));
                          const words = value.trim().split(/\s+/).filter(w => w).length;
                          setWordCounts(prev => ({ ...prev, [q.id]: words }));
                        }}
                        placeholder="Type your answer here..."
                        className="w-full min-h-[120px] bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-neon-cyan"
                      />
                      <div className="flex justify-between items-center mt-2 text-xs">
                        <span className="text-white/40">Word limit: {q.wordLimit || 150} words</span>
                        <span className={`font-bold ${wordCounts[q.id] > (q.wordLimit || 150) ? 'text-red-400' : 'text-neon-cyan'}`}>
                          {wordCounts[q.id] || 0} / {q.wordLimit || 150} words
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3">
                      {q.options?.map(option => (
                        <label key={option} className="flex items-center gap-3 p-3 bg-white/5 border border-white/10 rounded-xl cursor-pointer hover:border-neon-cyan">
                          <input
                            type="radio"
                            name={q.id}
                            value={option}
                            checked={answers[q.id] === option}
                            onChange={() => setAnswers(prev => ({ ...prev, [q.id]: option }))}
                            className="w-4 h-4 accent-neon-cyan"
                          />
                          <span className="text-sm text-white/80">{option}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <button
              onClick={() => setStep('domain')}
              className="px-8 py-4 bg-white/5 border border-white/10 rounded-xl font-bold hover:bg-white/10 transition-all"
              disabled={isSubmitting || isGeneratingQuiz}
            >
              Change Domain
            </button>

            <button
              onClick={evaluateAnswers}
              disabled={isSubmitting || isGeneratingQuiz || questions.length === 0}
              className="px-8 py-4 bg-cyber-lime text-black font-black rounded-xl shadow-[0_0_30px_rgba(57,255,20,0.4)] hover:scale-105 transition-transform disabled:opacity-50"
            >
              {isSubmitting ? 'Evaluating...' : 'Submit Answers'}
            </button>
          </div>
        </div>
      )}

      {step === 'feedback' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center">
          <div className="w-40 h-40 bg-red-500/10 rounded-full flex items-center justify-center mb-8 border-4 border-red-500/30 shadow-[0_0_60px_rgba(255,0,0,0.2)]">
            <X className="w-20 h-20 text-red-500" />
          </div>
          <h2 className="text-5xl font-display font-black mb-4 text-white">Almost There</h2>
          <p className="text-white/60 max-w-md mb-8">Your score was <span className="font-bold text-cyber-lime">{score}</span> / 100. Here is feedback to help you level up.</p>

          <div className="glass-card p-8 max-w-2xl text-left">
            <h3 className="text-lg font-bold mb-3">Feedback Summary</h3>
            <pre className="whitespace-pre-wrap text-sm text-white/80">{feedback}</pre>

            {solutionDetails.length > 0 && (
              <div className="mt-8">
                <h4 className="text-sm font-bold uppercase tracking-widest text-white/40 mb-4">Answer Key & Precision Review</h4>
                <div className="space-y-4">
                  {solutionDetails.map(detail => (
                    <div key={detail.id} className="p-4 bg-white/5 border border-white/10 rounded-xl">
                      <p className="text-xs font-bold text-white/50 uppercase tracking-widest">Question</p>
                      <p className="text-sm text-white/80 mb-3">{detail.question}</p>
                      <p className="text-xs font-bold text-white/50">Your Answer</p>
                      <p className="text-sm text-white/80 mb-2">
                        {detail.userAnswer || <span className="text-white/40">No answer provided</span>}
                      </p>
                      {detail.modelAnswer && (
                        <>
                          <p className="text-xs font-bold text-white/50">Model Answer</p>
                          <p className="text-sm text-white/80 mb-2">{detail.modelAnswer}</p>
                        </>
                      )}
                      {detail.difference && (
                        <>
                          <p className="text-xs font-bold text-white/50">Difference</p>
                          <p className="text-sm text-white/80 mb-2">{detail.difference}</p>
                        </>
                      )}
                      {detail.correct && (
                        <>
                          <p className="text-xs font-bold text-white/50">Correct Answer</p>
                          <p className="text-sm text-white/80 mb-2">{detail.correct}</p>
                        </>
                      )}
                      {detail.explanation && (
                        <>
                          <p className="text-xs font-bold text-white/50">Explanation</p>
                          <p className="text-sm text-white/80 mb-2">{detail.explanation}</p>
                        </>
                      )}
                      {typeof detail.score === 'number' && (
                        <p className="mt-3 text-xs font-bold uppercase tracking-widest text-white/40">Score: {detail.score}/20</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-col md:flex-row items-center gap-4">
            <button
              onClick={() => speak(feedback)}
              disabled={isPlayingFeedback}
              className="px-8 py-4 bg-neon-cyan text-black font-black rounded-xl shadow-[0_0_30px_rgba(0,242,255,0.4)] hover:scale-105 transition-transform disabled:opacity-50"
            >
              {isPlayingFeedback ? 'Playing...' : 'Hear Feedback'}
            </button>
            <Link
              to="/forge"
              className="px-8 py-4 bg-white/5 border border-white/10 rounded-xl font-bold hover:bg-white/10 transition-all"
            >
              Improve with Knowledge Forge
            </Link>
          </div>

          <div className="mt-10">
            <button
              onClick={() => setStep('quiz')}
              className="text-sm text-white/40 hover:text-white underline"
            >
              Try again with the same domain
            </button>
          </div>
        </div>
      )}

      {step === 'result' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 flex flex-col items-center justify-center text-center">
          <div className="w-40 h-40 bg-cyber-lime/20 rounded-full flex items-center justify-center mb-8 border-4 border-cyber-lime shadow-[0_0_60px_rgba(57,255,20,0.3)]">
            <Award className="w-20 h-20 text-cyber-lime" />
          </div>
          <h2 className="text-6xl font-display font-black mb-4 text-cyber-lime">QUALIFICATION GRANTED</h2>
          <div className="text-white/60 mb-12 max-w-md space-y-3">
            <p>
              You scored <span className="font-bold text-cyber-lime">{score}</span> / 100 and earned <span className="font-bold text-neon-cyan">{certData?.solEarned ?? '0.00'} SOL</span>.
            </p>
            <p>
              Certified domain: <span className="font-bold text-neon-cyan">{certData?.domain || selectedDomain || 'General'}</span>.
            </p>
            <p>
              Accuracy: <span className="font-bold text-neon-cyan">{certData?.accuracy ?? score}%</span>.
            </p>
          </div>

          {solutionDetails.length > 0 && (
            <div className="glass-card p-8 max-w-3xl text-left mb-10">
              <h3 className="text-lg font-bold mb-4">Answer Key & Precision Review</h3>
              <div className="space-y-4">
                {solutionDetails.map(detail => (
                  <div key={detail.id} className="p-4 bg-white/5 border border-white/10 rounded-xl">
                    <p className="text-xs font-bold text-white/50 uppercase tracking-widest">Question</p>
                    <p className="text-sm text-white/80 mb-3">{detail.question}</p>
                    <p className="text-xs font-bold text-white/50">Your Answer</p>
                    <p className="text-sm text-white/80 mb-2">
                      {detail.userAnswer || <span className="text-white/40">No answer provided</span>}
                    </p>
                    {detail.modelAnswer && (
                      <>
                        <p className="text-xs font-bold text-white/50">Model Answer</p>
                        <p className="text-sm text-white/80 mb-2">{detail.modelAnswer}</p>
                      </>
                    )}
                    {detail.difference && (
                      <>
                        <p className="text-xs font-bold text-white/50">Difference</p>
                        <p className="text-sm text-white/80 mb-2">{detail.difference}</p>
                      </>
                    )}
                    {detail.correct && (
                      <>
                        <p className="text-xs font-bold text-white/50">Correct Answer</p>
                        <p className="text-sm text-white/80 mb-2">{detail.correct}</p>
                      </>
                    )}
                    {detail.explanation && (
                      <>
                        <p className="text-xs font-bold text-white/50">Explanation</p>
                        <p className="text-sm text-white/80 mb-2">{detail.explanation}</p>
                      </>
                    )}
                    {typeof detail.score === 'number' && (
                      <p className="mt-3 text-xs font-bold uppercase tracking-widest text-white/40">Score: {detail.score}/20</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {claimResult ? (
            <div className="glass-card p-8 border-cyber-lime/50 max-w-md text-left">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 rounded-full bg-cyber-lime/20 flex items-center justify-center border border-cyber-lime">
                  <UserCheck className="w-6 h-6 text-cyber-lime" />
                </div>
                <div>
                  <p className="text-xs font-bold text-cyber-lime uppercase tracking-widest">Master ID: {claimResult.tutorId}</p>
                  <p className="text-lg font-display font-bold">Nexus Certified Tutor</p>
                </div>
              </div>
              <p className="text-xs text-white/40 mb-4 font-mono">Your Shadow Agent is now live and ready to earn royalties on your behalf.</p>
              <div className="p-4 bg-black/40 rounded-xl border border-white/5 mb-6">
                <p className="text-[10px] text-white/40 uppercase mb-2">Shadow Agent Blink URL</p>
                <p className="text-xs font-mono break-all text-neon-cyan">{claimResult.blinkUrl}</p>
              </div>
              <Link to="/dashboard" className="w-full block py-4 bg-cyber-lime text-black font-black rounded-xl text-center shadow-[0_0_30px_rgba(57,255,20,0.3)]">
                ENTER TUTOR DASHBOARD
              </Link>
            </div>
          ) : (
            <div className="flex gap-4">
              <Link to="/dashboard" className="px-8 py-4 bg-white/5 border border-white/10 rounded-xl font-bold hover:bg-white/10 transition-all">
                View Dashboard
              </Link>
              <button 
                onClick={handleClaim}
                disabled={isClaiming}
                className="px-8 py-4 bg-cyber-lime text-black font-bold rounded-xl shadow-[0_0_30px_rgba(57,255,20,0.4)] disabled:opacity-50"
              >
                {isClaiming ? 'SYNTHESIZING...' : 'CLAIM SHADOW TUTOR'}
              </button>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};

const Dashboard = () => {
  const isQualified = (() => {
    const flag = localStorage.getItem('tutor_qualified') === 'true';
    if (!flag) return false;
    try {
      const cert = JSON.parse(localStorage.getItem('tutor_cert_data') || 'null');
      return Boolean(cert && typeof cert.score === 'number' && cert.score >= 60);
    } catch {
      return false;
    }
  })();

  return (
    <div className="pt-32 pb-20 px-6 max-w-7xl mx-auto">
      {!isQualified && (
        <div className="mb-12 p-8 glass-card border-neon-cyan/30 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 rounded-2xl bg-neon-cyan/20 flex items-center justify-center border border-neon-cyan shadow-[0_0_30px_rgba(0,242,255,0.2)]">
              <Lock className="w-8 h-8 text-neon-cyan" />
            </div>
            <div>
              <h3 className="text-2xl font-display font-bold">TUTOR MODE LOCKED</h3>
              <p className="text-white/40 text-sm">Complete the Socratic Trial to qualify as a Master Tutor and start earning.</p>
            </div>
          </div>
          <Link to="/certification" className="px-8 py-4 bg-neon-cyan text-black font-black rounded-xl shadow-[0_0_20px_rgba(0,242,255,0.3)]">
            START QUALIFICATION
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <div className="glass-card p-8">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-display font-black">MASTERY <span className="text-neon-cyan">GRAPH</span></h2>
              {isQualified && (
                <div className="flex items-center gap-4">
                  <span className="px-3 py-1 bg-cyber-lime/20 text-cyber-lime text-[10px] font-bold rounded-full border border-cyber-lime/30">QUALIFIED TUTOR</span>
                  <Link to="/tutor" className="px-4 py-2 bg-cyber-lime text-black font-bold rounded-lg hover:scale-105 transition-transform text-sm">
                    View Certificate
                  </Link>
                </div>
              )}
            </div>
            <div className="h-[300px] border border-white/5 rounded-2xl bg-white/5">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={MASTERY_DATA}>
                  <PolarGrid stroke="#ffffff22" />
                  <PolarAngleAxis dataKey="skill" tick={{ fill: '#FFFFFFCC', fontSize: 12 }} />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} tickCount={5} tick={{ fill: '#FFFFFF55' }} />
                  <Radar name="You" dataKey="score" stroke="#39FF14" fill="#39FF1499" fillOpacity={0.6} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-card p-6">
              <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4">Total Earnings</h3>
              <p className="text-4xl font-display font-black text-cyber-lime">1.42 SOL</p>
            </div>
            <div className="glass-card p-6">
              <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4">Shadow Agents</h3>
              <p className="text-4xl font-display font-black text-electric-purple">3 Active</p>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div className="glass-card p-6 border-neon-cyan/30">
            <h3 className="font-display font-bold text-sm mb-6 flex items-center gap-2">
              <Award className="w-4 h-4 text-neon-cyan" /> RECENT CERTIFICATIONS
            </h3>
            <div className="space-y-4">
              {[1, 2].map(i => (
                <div key={i} className="flex items-center gap-4 p-3 bg-white/5 rounded-xl border border-white/10">
                  <div className="w-10 h-10 rounded-lg bg-neon-cyan/20 flex items-center justify-center">
                    <Zap className="w-5 h-5 text-neon-cyan" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">Solana Architect</p>
                    <p className="text-[10px] text-white/40">Minted: 2 days ago</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Tutor Page Component ---

const Tutor = () => {
  const navigate = useNavigate();
  const isQualified = (() => {
    const flag = localStorage.getItem('tutor_qualified') === 'true';
    if (!flag) return false;
    try {
      const cert = JSON.parse(localStorage.getItem('tutor_cert_data') || 'null');
      return Boolean(cert && typeof cert.score === 'number' && cert.score >= 60);
    } catch {
      return false;
    }
  })();
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  const [masterNotes, setMasterNotes] = useState<MasterNote[]>(() => {
    const raw = localStorage.getItem('master_notes');
    return raw ? JSON.parse(raw) : [];
  });
  const [showMasterEditor, setShowMasterEditor] = useState(false);
  const [masterModule, setMasterModule] = useState('');
  const [masterQA, setMasterQA] = useState<Array<{question: string; answer: string}>>(
    Array.from({ length: 5 }, () => ({ question: '', answer: '' }))
  );
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [noteSearch, setNoteSearch] = useState('');

  useEffect(() => {
    if (!isQualified) {
      navigate('/dashboard');
    }
  }, [isQualified, navigate]);

  const certData = (() => {
    try {
      const raw = localStorage.getItem('tutor_cert_data');
      return raw ? (JSON.parse(raw) as CertData) : null;
    } catch {
      return null;
    }
  })();

  const canDownloadCertificate = Boolean(certData && certData.score >= 60);

  const generateCertificate = async () => {
    setIsGeneratingPDF(true);
    try {
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      });

      // Set background color
      pdf.setFillColor(2, 2, 2); // Dark background
      pdf.rect(0, 0, 297, 210, 'F');

      // Add border
      pdf.setDrawColor(0, 242, 255); // Neon cyan
      pdf.setLineWidth(2);
      pdf.rect(10, 10, 277, 190);

      // Title
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(36);
      pdf.setTextColor(0, 242, 255);
      pdf.text('NEXUS 2.0', 148.5, 40, { align: 'center' });

      pdf.setFontSize(24);
      pdf.setTextColor(255, 255, 255);
      pdf.text('MASTER TUTOR CERTIFICATION', 148.5, 60, { align: 'center' });

      // Certificate text
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(16);
      pdf.setTextColor(255, 255, 255);
      pdf.text('This is to certify that', 148.5, 90, { align: 'center' });

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(20);
      pdf.setTextColor(57, 255, 20); // Cyber lime
      pdf.text('QUALIFIED INDIVIDUAL', 148.5, 110, { align: 'center' });

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(14);
      pdf.setTextColor(255, 255, 255);
      pdf.text(`Domain: ${certData?.domain || 'General'}`, 148.5, 125, { align: 'center' });
      pdf.text(`Accuracy: ${certData?.accuracy ?? 0}%`, 148.5, 135, { align: 'center' });
      pdf.text(`Earned: ${certData?.solEarned ?? 0} SOL`, 148.5, 145, { align: 'center' });

      pdf.setFontSize(16);
      pdf.text('has successfully completed the Socratic Trial and demonstrated mastery across core domains.', 148.5, 160, { align: 'center' });

      // Date
      pdf.setFontSize(12);
      pdf.setTextColor(255, 255, 255);
      const today = new Date().toLocaleDateString();
      pdf.text(`Certified on: ${today}`, 148.5, 170, { align: 'center' });

      // Signature line
      pdf.setDrawColor(255, 255, 255);
      pdf.setLineWidth(0.5);
      pdf.line(100, 185, 197, 185);
      pdf.setFontSize(10);
      pdf.text('Headmaster Signature', 148.5, 195, { align: 'center' });

      // Save the PDF
      pdf.save('nexus-master-tutor-certificate.pdf');
    } catch (error) {
      console.error('Error generating PDF:', error);
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const generateMasterNotePDF = (note: MasterNote) => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    pdf.setFillColor(2, 2, 2);
    pdf.rect(0, 0, 210, 297, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(22);
    pdf.setTextColor(57, 255, 20);
    pdf.text('NEXUS MASTER NOTES', 105, 25, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(12);
    pdf.setTextColor(255, 255, 255);
    pdf.text(`Domain: ${note.domain}`, 20, 40);
    pdf.text(`Module: ${note.module}`, 20, 48);
    pdf.text(`Created: ${new Date(note.createdAt).toLocaleString()}`, 20, 56);

    let y = 70;
    note.qa.forEach((qa, idx) => {
      if (y > 270) {
        pdf.addPage();
        y = 20;
      }
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.text(`${idx + 1}. ${qa.question}`, 20, y);
      y += 6;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      const lines = pdf.splitTextToSize(qa.answer, 170);
      pdf.text(lines, 20, y);
      y += lines.length * 6 + 8;
    });

    pdf.save(`nexus-master-notes-${note.domain.replace(/\s+/g, '_')}.pdf`);
  };

  const filteredNotes = masterNotes.filter(note => {
    if (!noteSearch.trim()) return true;
    const search = noteSearch.toLowerCase();
    return (
      note.domain.toLowerCase().includes(search) ||
      note.module.toLowerCase().includes(search) ||
      note.qa.some((qa) => qa.question.toLowerCase().includes(search) || qa.answer.toLowerCase().includes(search))
    );
  });

  if (!isQualified) {
    return null; // Will redirect
  }

  return (
    <div className="pt-32 pb-20 px-6 max-w-4xl mx-auto min-h-screen flex flex-col">
      <motion.div 
        initial={{ opacity: 0, y: 20 }} 
        animate={{ opacity: 1, y: 0 }}
        className="flex-1 flex flex-col items-center justify-center text-center"
      >
        {/* Tutor Badge */}
        <div className="relative mb-12">
          <div className="w-48 h-48 bg-gradient-to-br from-cyber-lime to-neon-cyan rounded-full flex items-center justify-center border-8 border-cyber-lime/30 shadow-[0_0_80px_rgba(57,255,20,0.4)] animate-pulse">
            <div className="w-40 h-40 bg-black rounded-full flex items-center justify-center border-4 border-white/20">
              <Award className="w-24 h-24 text-cyber-lime" />
            </div>
          </div>
          <div className="absolute -top-4 -right-4 w-16 h-16 bg-electric-purple rounded-full flex items-center justify-center border-4 border-white shadow-[0_0_30px_rgba(138,43,226,0.6)]">
            <Trophy className="w-8 h-8 text-white" />
          </div>
        </div>

        <h1 className="text-6xl font-display font-black mb-4 text-cyber-lime uppercase tracking-tighter">
          Master Tutor
        </h1>
        <p className="text-white/60 mb-12 max-w-2xl text-lg leading-relaxed">
          Congratulations! You have achieved the highest honor in the Nexus ecosystem. 
          As a certified Master Tutor, you now have access to exclusive features and the ability to guide others through the Socratic Trial.
        </p>

        {/* Certificate Section */}
        <div className="glass-card p-8 border-cyber-lime/50 max-w-2xl w-full mb-8">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 rounded-full bg-cyber-lime/20 flex items-center justify-center border border-cyber-lime">
              <ShieldCheck className="w-6 h-6 text-cyber-lime" />
            </div>
            <div>
              <h3 className="text-xl font-display font-bold text-cyber-lime">Official Certificate</h3>
              <p className="text-sm text-white/60">Download your Master Tutor certification PDF</p>
            </div>
          </div>

          <button
            onClick={generateCertificate}
            disabled={!canDownloadCertificate || isGeneratingPDF}
            className="w-full py-4 bg-cyber-lime text-black font-black rounded-xl shadow-[0_0_30px_rgba(57,255,20,0.4)] hover:scale-105 transition-transform disabled:opacity-50 disabled:hover:scale-100 flex items-center justify-center gap-3"
          >
            {isGeneratingPDF ? (
              <>
                <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                GENERATING CERTIFICATE...
              </>
            ) : canDownloadCertificate ? (
              <>
                <Download className="w-5 h-5" />
                DOWNLOAD CERTIFICATE PDF
              </>
            ) : (
              "CERTIFICATE LOCKED (60%+ REQUIRED)"
            )}
          </button>
        </div>

        {/* Master Notes */}
        <div className="glass-card p-8 border-cyber-lime/50 max-w-2xl w-full mb-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-6">
            <div>
              <h3 className="text-xl font-display font-bold text-cyber-lime">Master Notes</h3>
              <p className="text-sm text-white/60">Notes generated from your certification mastery are stored here. Search, review, or export them as PDFs.</p>
            </div>
            <div className="w-full md:w-72">
              <input
                value={noteSearch}
                onChange={(e) => setNoteSearch(e.target.value)}
                placeholder="Search notes..."
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-neon-cyan"
              />
            </div>
          </div>

          {filteredNotes.length === 0 ? (
            <p className="text-sm text-white/50">No master notes available yet. Complete the certification to generate notes for your domain.</p>
          ) : (
            <div className="space-y-4">
              {filteredNotes.map(note => (
                <div key={note.id} className="p-5 bg-white/5 border border-white/10 rounded-xl flex flex-col md:flex-row justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-white/80">{note.module}</p>
                    <p className="text-xs text-white/40">{note.domain} • {new Date(note.createdAt).toLocaleDateString()}</p>
                    <p className="text-xs text-white/50 mt-2 line-clamp-3">{note.qa.map((qa) => qa.question).join(' • ')}</p>
                  </div>
                  <button
                    onClick={() => generateMasterNotePDF(note)}
                    className="self-start px-6 py-3 bg-neon-cyan text-black font-bold rounded-xl shadow-[0_0_20px_rgba(0,242,255,0.3)] hover:scale-105 transition-transform text-xs"
                  >
                    Download PDF
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="flex gap-4">
          <Link 
            to="/dashboard" 
            className="px-8 py-4 bg-white/5 border border-white/10 rounded-xl font-bold hover:bg-white/10 transition-all flex items-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Dashboard
          </Link>
          <Link 
            to="/forge" 
            className="px-8 py-4 bg-neon-cyan text-black font-black rounded-xl shadow-[0_0_20px_rgba(0,242,255,0.3)] hover:scale-105 transition-transform flex items-center gap-2"
          >
            <BookOpen className="w-5 h-5" />
            Access Knowledge Forge
          </Link>
        </div>
      </motion.div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  return (
    <Router>
      <div className="min-h-screen bg-[#020202] text-white selection:bg-neon-cyan selection:text-black">
        <Navbar />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/forge" element={<KnowledgeForge />} />
          <Route path="/certification" element={<Certification />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/tutor" element={<Tutor />} />
        </Routes>
        
        {/* Background Gradients */}
        <div className="fixed top-0 left-0 w-full h-full -z-50 pointer-events-none overflow-hidden">
          <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-neon-cyan/5 blur-[150px] rounded-full" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-electric-purple/5 blur-[150px] rounded-full" />
        </div>
      </div>
    </Router>
  );
}
