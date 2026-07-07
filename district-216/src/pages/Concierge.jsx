import React, { useState, useRef, useEffect, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sparkles, UserCheck, Calendar, Heart, ArrowRight, MessageCircle, Send, Bot, User } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/api/supabaseClient";
import Assessment from "../components/concierge/Assessment";

const TABS = [
  { id: 'chat', label: 'AI Chat', icon: MessageCircle },
  { id: 'journey', label: 'JourneyŌM', icon: Heart },
  { id: 'assess', label: 'Assessment', icon: UserCheck },
];

const QUICK_PROMPTS = [
  { label: '📅 Upcoming Events', prompt: 'What upcoming events does District 216 have?' },
  { label: '🎫 Membership Info', prompt: 'Tell me about District 216 membership tiers and pricing' },
  { label: '🍄 What is D216?', prompt: 'What is District 216 and what do you do?' },
  { label: '🧠 Harm Reduction', prompt: 'What harm reduction resources does District 216 offer?' },
];

export default function Concierge() {
  const [activeTab, setActiveTab] = useState('chat');
  const [assessmentOpen, setAssessmentOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = useCallback(async (text) => {
    if (!text.trim() || loading) return;
    const userMsg = { role: 'user', content: text.trim() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setLoading(true);
    try {
      const { data } = await supabase.functions.invoke('concierge-chat', {
        body: { messages: newMessages.map(m => ({ role: m.role, content: m.content })) },
      });
      const assistantMsg = { role: 'assistant', content: data?.reply || data?.message || 'I appreciate your question! Let me think about that.' };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (err) {
      const errorMsg = { role: 'assistant', content: 'Sorry, I had trouble responding. Please try again or email info@district216.com for support.' };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  }, [messages, loading]);

  const steps = [
    { number: "1", title: "Take Our 5 Minute Assessment", description: "Help us understand your goals, needs, and where you are on your journey", icon: UserCheck },
    { number: "2", title: "Schedule Your Consultation", description: "Connect with our compassionate concierge team for a personalized session", icon: Calendar },
    { number: "3", title: "Begin Your Healing Journey", description: "We pair you with vetted practitioners designed for transformation", icon: Heart },
  ];

  return (
    <div className="d216-page-bottom d216-content-narrow mx-auto">
      {/* Tab Navigation */}
      <div className="px-4 pt-4 pb-2">
        <div className="flex bg-white/5 rounded-xl p-1 border border-white/10">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                if (tab.id === 'assess') { setAssessmentOpen(true); return; }
                setActiveTab(tab.id);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                activeTab === tab.id ? 'bg-[#3210FC] text-white shadow-lg shadow-[#3210FC]/30' : 'text-white/50 hover:text-white/70'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* ==================== AI CHAT TAB ==================== */}
        {activeTab === 'chat' && (
          <motion.div key="chat" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="flex flex-col" style={{ minHeight: 'calc(100vh - 220px)' }}>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 w-full max-w-3xl mx-auto">
              {/* Welcome message */}
              {messages.length === 0 && (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center mx-auto mb-5">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <h2 className="text-xl font-bold text-white mb-2">D216 AI Concierge</h2>
                  <p className="text-[#727CFF] text-sm mb-8 max-w-md mx-auto">
                    Ask me anything about District 216 — events, memberships, psychedelic wellness, or your JourneyŌM experience.
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-lg mx-auto">
                    {QUICK_PROMPTS.map((qp, i) => (
                      <button
                        key={i}
                        onClick={() => sendMessage(qp.prompt)}
                        className="text-left p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-[#3210FC]/30 transition-all duration-200 text-sm text-white/70 hover:text-white"
                      >
                        {qp.label}
                      </button>
                    ))}
                  </div>

                  <p className="text-white/20 text-xs mt-8">
                    Or email <a href="mailto:info@district216.com" className="text-[#727CFF] hover:underline">info@district216.com</a> for human support
                  </p>
                </div>
              )}

              {/* Chat messages */}
              {messages.map((msg, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center flex-shrink-0 mt-1">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                  )}
                  <div className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#3210FC] text-white rounded-br-md'
                      : 'bg-white/10 text-white/90 border border-white/10 rounded-bl-md'
                  }`}>
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                  {msg.role === 'user' && (
                    <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 mt-1">
                      <User className="w-4 h-4 text-white/60" />
                    </div>
                  )}
                </motion.div>
              ))}

              {loading && (
                <div className="flex gap-3 justify-start">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <div className="bg-white/10 rounded-2xl rounded-bl-md px-4 py-3 border border-white/10">
                    <div className="flex gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-[#727CFF] animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-2 h-2 rounded-full bg-[#727CFF] animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-2 h-2 rounded-full bg-[#727CFF] animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar */}
            <div className="px-4 py-3 border-t border-white/10">
              <div className="flex gap-2">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
                  placeholder="Ask the D216 AI Concierge..."
                  className="flex-1 bg-white/5 border-white/10 text-white placeholder:text-white/30 rounded-xl"
                  disabled={loading}
                />
                <Button
                  onClick={() => sendMessage(input)}
                  disabled={loading || !input.trim()}
                  className="bg-[#3210FC] hover:bg-[#2808d4] text-white rounded-xl px-4"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ==================== JOURNEYŌM TAB ==================== */}
        {activeTab === 'journey' && (
          <motion.div key="journey" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            {/* Hero */}
            <div className="px-4 pt-6 pb-8 text-center">
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <Sparkles className="w-12 h-12 text-[#3210FC] mx-auto mb-4" />
                <h1 className="text-3xl font-bold text-white mb-3">
                  The JourneyŌM<br/>Seeker Experience
                </h1>
                <p className="text-[#727CFF] mb-6">
                  Personal access to our wellness concierge team
                </p>
                <div className="bg-gradient-to-r from-[#3210FC]/40 to-[#727CFF]/40 backdrop-blur-sm border border-white/[0.08] rounded-2xl p-6">
                  <p className="text-white/80 italic">
                    Your healing journey starts with one decision—take the step toward the life you deserve.
                  </p>
                </div>
              </motion.div>
            </div>

            {/* Steps */}
            <div className="px-4 mb-8">
              <h2 className="text-xl font-bold text-white mb-6 text-center">Your JourneyŌM Path</h2>
              <div className="space-y-4">
                {steps.map((step, index) => (
                  <motion.div
                    key={step.number}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <Card className="d216-glass rounded-2xl p-4">
                      <div className="flex gap-4">
                        <div className="flex-shrink-0">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center">
                            <step.icon className="w-6 h-6 text-white" />
                          </div>
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <div className="w-6 h-6 rounded-full bg-[#3210FC] flex items-center justify-center">
                              <span className="text-white text-xs font-bold">{step.number}</span>
                            </div>
                            <h3 className="font-semibold text-white text-sm">{step.title}</h3>
                          </div>
                          <p className="text-sm text-[#727CFF]">{step.description}</p>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Features */}
            <div className="px-4 mb-8">
              <h2 className="text-xl font-bold text-white mb-4">What You Get</h2>
              <Card className="d216-glass rounded-2xl p-4 space-y-4">
                {[
                  { title: "Personal Access to Our Team", desc: "Get paired with the right practitioner, guide, event or retreat" },
                  { title: "Design Your Experience", desc: "Tailor your psychedelic journey to meet your specific goals" },
                  { title: "Curated & Vetted Network", desc: "Access recommendations through our trusted network of practitioners" },
                  { title: "Ongoing Support", desc: "Integration guidance and resources to support your healing journey" },
                ].map((f, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-[#3210FC] mt-2" />
                    <div>
                      <h3 className="font-semibold text-white mb-1">{f.title}</h3>
                      <p className="text-sm text-[#727CFF]">{f.desc}</p>
                    </div>
                  </div>
                ))}
              </Card>
            </div>

            {/* CTA */}
            <div className="px-4">
              <Button 
                onClick={() => setAssessmentOpen(true)}
                className="w-full bg-gradient-to-r from-[#3210FC] to-[#727CFF] hover:from-[#2808d4] hover:to-[#5a6ce6] text-white py-6"
              >
                Take Our 5 Minute Assessment
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
              <p className="text-center text-[#727CFF] text-xs mt-3">
                Once we receive your assessment, we'll schedule your consultation
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Assessment Modal */}
      <Assessment isOpen={assessmentOpen} onClose={() => setAssessmentOpen(false)} />
    </div>
  );
}