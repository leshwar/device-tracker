import { useState, useRef, useEffect, useCallback } from 'react';
import {
  MessageSquare, Send, X, Bot, User, Loader2,
  Sparkles, Trash2, ChevronDown, Settings2,
} from 'lucide-react';
import { api } from '../api';

const SUGGESTIONS = [
  'Which devices should I sell?',
  'Compare my laptops',
  'What should I upgrade next?',
  'Which device has the best value?',
  'Any redundant devices?',
  'What specs should I look for in my next phone?',
];

// Models that are well-suited for device advice, ordered by quality
const RECOMMENDED_MODELS = [
  'gemma3', 'llama3.1', 'llama3.3', 'qwen2.5', 'mistral', 'phi4', 'deepseek-r1', 'command-r',
  'glm-4', 'llama3.2', 'qwen3',
];

export default function AIChatPanel({ category, isOpen, onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(null);
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [showModelPicker, setShowModelPicker] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Check AI status + fetch models on mount
  useEffect(() => {
    api.getAIStatus().then(s => {
      setAiAvailable(s.available && s.hasModel);
      if (s.models) {
        setModels(s.models);
        setSelectedModel(s.activeModel || s.models[0] || '');
      }
    }).catch(() => setAiAvailable(false));
  }, []);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input when panel opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [isOpen]);

  const sendMessage = useCallback(async (text) => {
    const userMsg = text.trim();
    if (!userMsg || loading) return;

    const newMessages = [...messages, { role: 'user', content: userMsg }];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      // Send history (skip system messages) for context
      const history = newMessages.map(m => ({ role: m.role, content: m.content }));
      const data = await api.chatWithAI(userMsg, category, history.slice(0, -1), selectedModel);
      setMessages(prev => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Sorry, I couldn't get a response. ${err.message}`,
        isError: true,
      }]);
    } finally {
      setLoading(false);
    }
  }, [messages, loading, category, selectedModel]);

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const clearChat = () => {
    setMessages([]);
  };

  const catLabel = category && category !== 'all' ? category : 'All Devices';

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={onClose} />

      {/* Chat panel */}
      <div className="relative w-full sm:w-[520px] sm:max-w-[90vw] h-[85vh] sm:h-[600px] bg-white dark:bg-[#1a1d2e] rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col animate-slide-in overflow-hidden border border-gray-200 dark:border-gray-700/50">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700/50 bg-gradient-to-r from-primary-600 to-primary-700 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
              <Bot size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold">AI Assistant</h3>
              <p className="text-[10px] text-primary-200">{catLabel} · {selectedModel || 'Ollama'}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {models.length > 1 && (
              <button
                onClick={() => setShowModelPicker(!showModelPicker)}
                className="p-2 rounded-lg hover:bg-white/20 transition-colors"
                title="Switch AI model"
              >
                <Settings2 size={15} />
              </button>
            )}
            {messages.length > 0 && (
              <button
                onClick={clearChat}
                className="p-2 rounded-lg hover:bg-white/20 transition-colors"
                title="Clear chat"
              >
                <Trash2 size={15} />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-white/20 transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Model picker dropdown */}
        {showModelPicker && (
          <div className="shrink-0 border-b border-gray-200 dark:border-gray-700/50 px-4 py-2.5 bg-gray-50 dark:bg-gray-800/50 animate-slide-in">
            <p className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Select Model</p>
            <div className="flex flex-wrap gap-1.5">
              {models.map((m) => {
                const isActive = m === selectedModel;
                const baseName = m.split(':')[0];
                const isRecommended = RECOMMENDED_MODELS.some(r => baseName.startsWith(r));
                return (
                  <button
                    key={m}
                    onClick={() => { setSelectedModel(m); setShowModelPicker(false); }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all border ${
                      isActive
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-600 hover:border-primary-400'
                    }`}
                  >
                    {m}
                    {isRecommended && !isActive && (
                      <span className="ml-1 text-[9px] text-primary-500">★</span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-[9px] text-gray-400 dark:text-gray-500 mt-2">
              ★ = recommended for device advice. Pull more with <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded">ollama pull gemma3</code>
            </p>
          </div>
        )}

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
          {/* Welcome state */}
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center px-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-100 to-accent-100 dark:from-primary-900/30 dark:to-accent-900/30 flex items-center justify-center mb-4">
                <Sparkles size={26} className="text-primary-500" />
              </div>
              <h4 className="text-base font-bold text-gray-900 dark:text-white mb-1">
                Ask me anything about your devices
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-5 max-w-[280px]">
                I have access to your full {catLabel.toLowerCase()} inventory. Ask about selling, keeping, specs, comparisons, or upgrades.
              </p>

              {aiAvailable === false && (
                <div className="mb-4 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-400">
                  Ollama not detected. Start it with <code className="bg-amber-100 dark:bg-amber-900/40 px-1 rounded">ollama serve</code>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 w-full max-w-sm">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => sendMessage(s)}
                    disabled={loading || aiAvailable === false}
                    className="text-left px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-300 hover:border-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Message bubbles */}
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot size={14} className="text-primary-600 dark:text-primary-400" />
                </div>
              )}
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-primary-600 text-white rounded-br-md'
                    : msg.isError
                    ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-bl-md'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-bl-md'
                }`}
              >
                <MessageContent text={msg.content} />
              </div>
              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-primary-600 flex items-center justify-center shrink-0 mt-0.5">
                  <User size={14} className="text-white" />
                </div>
              )}
            </div>
          ))}

          {/* Loading indicator */}
          {loading && (
            <div className="flex gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center shrink-0">
                <Bot size={14} className="text-primary-600 dark:text-primary-400" />
              </div>
              <div className="bg-gray-100 dark:bg-gray-800 rounded-2xl rounded-bl-md px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                  <Loader2 size={14} className="animate-spin" />
                  Thinking...
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <form onSubmit={handleSubmit} className="shrink-0 border-t border-gray-200 dark:border-gray-700/50 p-3">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your devices..."
              disabled={loading || aiAvailable === false}
              className="flex-1 px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading || aiAvailable === false}
              className="p-2.5 rounded-xl bg-primary-600 text-white hover:bg-primary-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
            >
              <Send size={16} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Render message text with basic formatting (bold, line breaks, lists) */
function MessageContent({ text }) {
  if (!text) return null;

  const lines = text.split('\n');
  return (
    <div className="space-y-1">
      {lines.map((line, i) => {
        // Bold markers
        const formatted = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        // Bullet points
        if (/^[-•]\s/.test(line.trim())) {
          return (
            <div key={i} className="flex gap-1.5 ml-1">
              <span className="text-primary-400 shrink-0">•</span>
              <span dangerouslySetInnerHTML={{ __html: formatted.replace(/^[-•]\s*/, '') }} />
            </div>
          );
        }
        // Numbered lists
        if (/^\d+[.)]\s/.test(line.trim())) {
          const num = line.trim().match(/^(\d+)/)[1];
          return (
            <div key={i} className="flex gap-1.5 ml-1">
              <span className="text-primary-400 shrink-0 font-semibold text-xs mt-0.5">{num}.</span>
              <span dangerouslySetInnerHTML={{ __html: formatted.replace(/^\d+[.)]\s*/, '') }} />
            </div>
          );
        }
        // Empty line = spacer
        if (!line.trim()) return <div key={i} className="h-1" />;
        // Normal paragraph
        return <p key={i} dangerouslySetInnerHTML={{ __html: formatted }} />;
      })}
    </div>
  );
}
