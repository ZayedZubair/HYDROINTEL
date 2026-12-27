import React, { useEffect, useRef, useState } from 'react';
import { Send, Trash2, AlertCircle, Info, Square, RotateCcw } from 'lucide-react';
import { RiskLabel } from '../components/RiskBadge';
import { api, type AssistantWeatherContext } from '../lib/api';
import type { ChatMessage, PredictionResult, WeatherData } from '../types';

interface AssistantPageProps {
  latestPrediction: PredictionResult | null;
  latestWeather: WeatherData | null;
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  geminiConfigured: boolean | null;
  autoPrompt?: string | null;
  onAutoPromptConsumed?: () => void;
  onSaveGuidanceForReport?: (text: string) => void;
}

const SUGGESTED_QUESTIONS = [
  'Explain my flood risk.',
  'How do I prepare for heavy rainfall?',
  'What should I keep in an emergency kit?',
  'What should I do during flooding?',
  "Explain today's weather forecast.",
];

export const AssistantPage: React.FC<AssistantPageProps> = ({
  latestPrediction,
  latestWeather,
  messages,
  setMessages,
  geminiConfigured,
  autoPrompt,
  onAutoPromptConsumed,
  onSaveGuidanceForReport,
}) => {
  const [input, setInput] = useState('');
  const [attachContext, setAttachContext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [lastQuery, setLastQuery] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);
  const inFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [messages.length, loading]);

  const weatherCtx: AssistantWeatherContext | null =
    attachContext && latestWeather
      ? {
          locationName: latestWeather.locationName,
          temperatureC: latestWeather.current.temperatureC,
          condition: latestWeather.current.condition,
          rainMm: latestWeather.current.rainMm,
          humidityPct: latestWeather.current.humidityPct,
          maxForecastRainMm: Math.max(...latestWeather.daily.map((d) => d.precipitationMm), 0),
        }
      : null;

  const stopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightRef.current = false;
    setLoading(false);
  };

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || inFlightRef.current) return;

    inFlightRef.current = true;
    setLoading(true);
    setLastQuery(query);
    setInput('');

    const assistantMsgId = `${Date.now()}-a`;
    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: query,
      timestamp: new Date().toISOString(),
      contextLocation: attachContext && latestPrediction ? latestPrediction.input.location : undefined,
      contextRisk: attachContext && latestPrediction ? latestPrediction.riskCategory : undefined,
    };

    const historySlice = messages
      .filter((m) => !m.error && m.content.trim().length > 0)
      .slice(-4)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));

    // Append user message and empty streaming assistant placeholder immediately
    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
      },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let accumulated = '';
      await api.streamAssistant(
        {
          message: query,
          history: historySlice,
          predictionContext: attachContext ? latestPrediction : null,
          weatherContext: weatherCtx,
        },
        (chunk) => {
          accumulated += chunk;
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, content: accumulated } : m))
          );
        },
        controller.signal
      );

      if (accumulated.trim() && onSaveGuidanceForReport) {
        onSaveGuidanceForReport(accumulated);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId && !m.content
              ? { ...m, content: 'Response stopped.', error: false }
              : m
          )
        );
      } else {
        const errMsg = err instanceof Error ? err.message : 'Unable to reach Gemini AI right now.';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, content: errMsg, error: true } : m
          )
        );
      }
    } finally {
      inFlightRef.current = false;
      abortRef.current = null;
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoPrompt) {
      sendMessage(autoPrompt);
      onAutoPromptConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrompt]);

  // Safe inline bold parser using React JSX nodes (never uses dangerouslySetInnerHTML)
  const renderInlineBold = (inputText: string): React.ReactNode => {
    const parts = inputText.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={idx}>{part.replace(/\*\*/g, '')}</React.Fragment>;
    });
  };

  // Safe text renderer (never uses dangerouslySetInnerHTML)
  const renderFormattedText = (text: string) => {
    if (!text) {
      return (
        <span className="inline-flex items-center gap-1.5 py-1" aria-label="Generating response">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7] dark:bg-[#28A7E8] animate-bounce [animation-delay:-0.2s]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7] dark:bg-[#28A7E8] animate-bounce [animation-delay:-0.1s]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7] dark:bg-[#28A7E8] animate-bounce" />
          <span className="ml-1.5 text-xs text-slate-500 dark:text-[#94A3B8]">Generating guidance…</span>
        </span>
      );
    }
    const lines = text.split('\n');
    return (
      <div className="space-y-1.5 text-sm leading-relaxed">
        {lines.map((line, i) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={i} className="h-1" />;
          if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
            return (
              <h4 key={i} className="font-display font-bold text-slate-900 dark:text-white pt-1">
                {trimmed.replace(/^#{2,3}\s+/, '').replace(/\*\*/g, '')}
              </h4>
            );
          }
          if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            return (
              <div key={i} className="flex items-start gap-2 pl-1">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#0284C7] dark:bg-[#28A7E8] shrink-0" />
                <span>{renderInlineBold(trimmed.slice(2))}</span>
              </div>
            );
          }
          return <p key={i}>{renderInlineBold(trimmed)}</p>;
        })}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Main Streaming Chat Panel */}
      <div className="xl:col-span-8 rounded-xl bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 flex flex-col h-[calc(100vh-220px)] min-h-[520px]">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold">Environmental AI Assistant</h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Fast streaming mode · Concise guidance distinguished from official NDMA, PDMA KP, PMD &amp; Rescue 1122 alerts
            </p>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                stopStreaming();
                setMessages([]);
              }}
              title="Clear conversation"
              className="p-2 rounded-lg text-slate-500 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {geminiConfigured === false && (
          <div className="mx-5 mt-4 rounded-lg p-3 bg-amber-500/12 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Setup Required:</strong> <span className="font-mono">GEMINI_API_KEY</span> is not configured on the server. Add it in <strong>Settings &gt; Secrets</strong> to activate live streaming responses.
            </span>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 && (
            <div className="py-10 text-center max-w-lg mx-auto">
              <p className="font-display text-lg font-bold">Fast Flood Preparedness Guidance</p>
              <p className="mt-2 text-xs sm:text-sm text-slate-500 dark:text-[#94A3B8] leading-relaxed">
                Click any quick question below or type your own. Responses stream progressively in concise plain language.
              </p>
              <div className="mt-6 flex flex-col gap-2 text-left">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="p-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B1525] hover:border-[#28A7E8] text-xs font-medium transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 ${
                  m.role === 'user'
                    ? 'bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F]'
                    : m.error
                    ? 'bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300'
                    : 'bg-slate-100 dark:bg-[#0B1525] text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-white/5'
                }`}
              >
                <p className={`text-[10px] font-semibold uppercase tracking-wider mb-1.5 ${
                  m.role === 'user'
                    ? 'text-white/80 dark:text-[#06111F]/70'
                    : 'text-slate-500 dark:text-slate-400'
                }`}>
                  {m.role === 'user' ? 'You' : 'Environmental AI Assistant · AI-Generated Guidance'}
                </p>
                {m.contextLocation && (
                  <p className="text-[11px] opacity-80 mb-1">
                    Context: {m.contextLocation} ({m.contextRisk} Risk)
                  </p>
                )}
                {m.role === 'user' ? (
                  <p className="text-sm leading-relaxed">{m.content}</p>
                ) : (
                  renderFormattedText(m.content)
                )}
                <div className="mt-2 flex items-center justify-between gap-3 text-[10px] opacity-65">
                  <span>
                    {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {m.error && lastQuery && (
                    <button
                      type="button"
                      onClick={() => sendMessage(lastQuery)}
                      className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Retry
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-slate-100 dark:border-white/10 flex gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a flood or weather preparedness question..."
            aria-label="Ask a flood or weather preparedness question"
            className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
          />
          {loading ? (
            <button
              type="button"
              onClick={stopStreaming}
              className="px-4 py-2.5 rounded-lg bg-slate-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Square className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="px-4 py-2.5 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-sm font-semibold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          )}
        </form>
      </div>

      {/* Right Context Panel */}
      <div className="xl:col-span-4 space-y-4">
        <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-sm font-bold">Attached Context</h3>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={attachContext}
                onChange={(e) => setAttachContext(e.target.checked)}
                className="accent-[#28A7E8]"
              />
              <span>Include</span>
            </label>
          </div>
          {latestPrediction ? (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">{latestPrediction.input.location}</span>
                <RiskLabel level={latestPrediction.riskCategory} compact />
              </div>
              <p className="text-slate-500 dark:text-[#94A3B8]">
                Rain <strong className="font-mono text-slate-900 dark:text-white">{latestPrediction.input.rainfallMm} mm</strong> · River <strong className="font-mono text-slate-900 dark:text-white">{latestPrediction.input.riverWaterLevelM.toFixed(1)} m</strong> · Soil <strong className="font-mono text-slate-900 dark:text-white">{latestPrediction.input.soilMoisturePct}%</strong>
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              No prediction attached yet. Run a prediction to get a tailored breakdown.
            </p>
          )}
          {latestWeather && (
            <p className="mt-3 pt-3 border-t border-slate-100 dark:border-white/10 text-xs text-slate-500 dark:text-[#94A3B8]">
              Live weather: <strong className="text-slate-900 dark:text-white">{latestWeather.locationName}</strong> ({latestWeather.current.temperatureC}°C, {latestWeather.current.condition})
            </p>
          )}
        </div>

        <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
          <h3 className="font-display text-sm font-bold mb-2.5">Quick Questions</h3>
          <div className="flex flex-col gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => sendMessage(q)}
                className="text-left px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl p-4 bg-slate-100/80 dark:bg-[#0B1525] border border-slate-200 dark:border-white/10 flex items-start gap-2.5 text-[11px] text-slate-600 dark:text-[#94A3B8] leading-relaxed">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0284C7] dark:text-[#28A7E8]" />
          <span>
            Uses Gemini low-latency streaming via your server route. Only recent turns are sent to keep responses fast.
          </span>
        </div>
      </div>
    </div>
  );
};
