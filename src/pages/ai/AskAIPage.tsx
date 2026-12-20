import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, Sparkles, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { aiPhase3Service } from '@/services/firebase/aiPhase3Service';
import { AskAIChatMessage } from '@/types/aiPhase3';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

const SAMPLE_QUESTIONS = [
  'Which product made the most profit this month?',
  'Compare this month with the previous month.',
  'Which items are likely to run out next week?',
  'Which products have the highest return rate?',
  'How much revenue did discounts reduce this month?',
  'Which expenses increased the most?',
  'What happens if I give a 10% discount on a product?',
];

export const AskAIPage: React.FC = () => {
  const { activeBusiness, currentUser } = useAuth();
  const { error: toastError } = useToast();

  const [messages, setMessages] = useState<AskAIChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!activeBusiness || !currentUser) return;
    aiPhase3Service
      .getChatHistory(activeBusiness.id, currentUser.uid)
      .then(setMessages)
      .catch(() => {});
  }, [activeBusiness?.id, currentUser?.uid]);

  const handleAsk = async (qText?: string) => {
    const prompt = (qText ?? question).trim();
    if (!prompt || !activeBusiness || !currentUser) return;

    const tempUserMsg: AskAIChatMessage = {
      id: `temp_${Date.now()}`,
      role: 'user',
      content: prompt,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    if (!qText) setQuestion('');
    setSending(true);

    try {
      const reply = await aiPhase3Service.askBusinessAnalyst({
        businessId: activeBusiness.id,
        userId: currentUser.uid,
        currency: activeBusiness.currency || 'PKR',
        timezone: activeBusiness.timezone || 'Asia/Karachi',
        question: prompt,
        preset: 'last_30_days',
      });
      setMessages((prev) => [...prev, reply]);
    } catch (err: any) {
      toastError(err?.message || 'Failed to answer question.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-[#071B2B] flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-[#167D8D]" />
          <span>Ask AI — Conversational Business Analyst</span>
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Answers strictly using verified business data and approved read-only analysis tools for{' '}
          <strong>{activeBusiness?.name}</strong>
        </p>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5">
        {SAMPLE_QUESTIONS.map((sq) => (
          <button
            key={sq}
            onClick={() => handleAsk(sq)}
            disabled={sending}
            className="text-[11px] px-2.5 py-1.5 rounded-full bg-white border border-slate-200 text-[#071B2B] hover:border-[#167D8D] hover:text-[#167D8D] transition-colors cursor-pointer"
          >
            {sq}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <Card>
        <CardContent className="p-4 space-y-4 min-h-[340px] max-h-[520px] overflow-y-auto bg-[#F8FAFC]">
          {messages.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 space-y-2">
              <Sparkles className="w-7 h-7 text-[#167D8D] mx-auto" />
              <p className="font-semibold text-[#071B2B]">Ask any question about your store&apos;s performance</p>
              <p>Click a sample question above or type your own below.</p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs space-y-2 ${
                    m.role === 'user'
                      ? 'bg-[#071B2B] text-white'
                      : 'bg-white border border-slate-200 text-[#071B2B] shadow-xs'
                  }`}
                >
                  <p className="leading-relaxed whitespace-pre-wrap">{m.content}</p>

                  {m.role === 'assistant' && m.periodAnalyzed && (
                    <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="teal">Period: {m.periodAnalyzed}</Badge>
                        {m.toolsUsed?.map((t) => (
                          <Badge key={t} variant="default">{t}</Badge>
                        ))}
                      </div>
                      {m.supportingMetrics && m.supportingMetrics.length > 0 && (
                        <div className="text-slate-600">
                          <strong>Supporting Metrics:</strong> {m.supportingMetrics.join(' • ')}
                        </div>
                      )}
                      {m.limitations && m.limitations.length > 0 && (
                        <div className="text-amber-700">
                          <strong>Limitations:</strong> {m.limitations.join(' ')}
                        </div>
                      )}
                      {m.suggestedLinks && m.suggestedLinks.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {m.suggestedLinks.map((lnk) => (
                            <Link
                              key={lnk.to}
                              to={lnk.to}
                              className="inline-flex items-center gap-1 text-[#167D8D] font-semibold hover:underline"
                            >
                              <span>{lnk.label}</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 rounded-b-xl"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about profit, top products, stockouts, returns, or discounts..."
            className="flex-1 h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:border-[#167D8D]"
          />
          <Button type="submit" size="sm" isLoading={sending} className="bg-[#167D8D] text-white h-10 px-4">
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </Button>
        </form>
      </Card>
    </div>
  );
};
