import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send,
  Bot,
  User,
  Loader2,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import {
  MODEL_OPTIONS,
  MODEL_GROUP_ORDER,
  getModelLabel,
  groupModels,
} from "@/lib/models";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
}

interface ChatInterfaceProps {
  settings: {
    apiKey: string;
    systemPrompt: string;
    temperature: number;
    model: string;
  };
  onModelChange: (model: string) => void;
}

function generateId() {
  return Math.random().toString(36).substring(2, 12);
}

export default function ChatInterface({ settings, onModelChange }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState(MODEL_OPTIONS);
  const [responseTimeMs, setResponseTimeMs] = useState<number | null>(null);
  const [firstTokenMs, setFirstTokenMs] = useState<number | null>(null);
  const [requestStartedAt, setRequestStartedAt] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const streamFrameRef = useRef<number | null>(null);
  const streamContentRef = useRef("");
  const streamMessageIdRef = useRef<string | null>(null);
  const streamLineBufferRef = useRef("");

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const isNearBottom = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return true;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    return distanceFromBottom < 180;
  }, []);

  const flushStream = useCallback(() => {
    if (!streamMessageIdRef.current) return;
    const content = streamContentRef.current;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === streamMessageIdRef.current
          ? { ...m, content, isStreaming: true }
          : m
      )
    );
    if (streamFrameRef.current) {
      window.cancelAnimationFrame(streamFrameRef.current);
      streamFrameRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isNearBottom()) return;
    const raf = window.requestAnimationFrame(() => scrollToBottom());
    return () => window.cancelAnimationFrame(raf);
  }, [messages, scrollToBottom, isNearBottom]);

  useEffect(() => {
    return () => {
      if (streamFrameRef.current) {
        window.cancelAnimationFrame(streamFrameRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadModels = async () => {
      try {
        const response = await fetch("/api/chat/models", { method: "POST" });
        if (!response.ok) return;
        const payload = await response.json();
        const rawModels = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload?.models)
            ? payload.models
            : Array.isArray(payload)
              ? payload
              : [];

        const names = rawModels
          .map((model: { id?: string; model?: string; name?: string; slug?: string }) =>
            model.id ?? model.model ?? model.name ?? model.slug
          )
          .filter((value: unknown): value is string => typeof value === "string" && value.length > 0);

        if (!cancelled && names.length > 0) {
          const next = MODEL_OPTIONS.filter((model) => names.includes(model.value));
          setAvailableModels(next.length > 0 ? next : MODEL_OPTIONS);
        }
      } catch {
        // keep the static list if the endpoint is unavailable
      }
    };

    loadModels();
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = Math.min(textarea.scrollHeight, 200) + "px";
    }
  }, [input]);

  const copyToClipboard = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const currentModelLabel =
    getModelLabel(settings.model);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: generateId(),
      role: "user",
      content: input.trim(),
    };

    const assistantMessage: Message = {
      id: generateId(),
      role: "assistant",
      content: "",
      isStreaming: true,
    };

    const newMessages = [...messages, userMessage, assistantMessage];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);
    setError(null);
    setResponseTimeMs(null);
    setFirstTokenMs(null);
    setRequestStartedAt(performance.now());

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    const conversationMessages = newMessages
      .filter((m) => !m.isStreaming)
      .map((m) => ({ role: m.role, content: m.content }));

    abortControllerRef.current = new AbortController();
    streamMessageIdRef.current = assistantMessage.id;
    streamContentRef.current = "";
    streamLineBufferRef.current = "";

    try {
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: conversationMessages,
          model: settings.model,
          temperature: settings.temperature,
          systemPrompt: settings.systemPrompt || undefined,
          apiKey: settings.apiKey || undefined,
        }),
        signal: abortControllerRef.current.signal,
      });

      const firstByteAt = performance.now();

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("No response body");
      }

      const decoder = new TextDecoder();
      let fullContent = "";
      let sawFirstToken = false;
      const firstTokenTimeout = window.setTimeout(() => {
        if (!sawFirstToken && streamMessageIdRef.current === assistantMessage.id) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessage.id
                ? {
                    ...m,
                    content:
                      "Still waiting for the first token from the model...",
                    isStreaming: true,
                  }
                : m
            )
          );
        }
      }, 20000);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        streamLineBufferRef.current += chunk;
        const lines = streamLineBufferRef.current.split("\n");
        streamLineBufferRef.current = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith("data: ")) {
            const data = trimmed.slice(6);
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                sawFirstToken = true;
                window.clearTimeout(firstTokenTimeout);
                if (firstTokenMs === null && requestStartedAt !== null) {
                  setFirstTokenMs(Math.round(performance.now() - requestStartedAt));
                }
                fullContent += parsed.content;
                streamContentRef.current = fullContent;
                if (!streamFrameRef.current) {
                  streamFrameRef.current = window.requestAnimationFrame(() => {
                    flushStream();
                  });
                }
              }
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }

      window.clearTimeout(firstTokenTimeout);
      if (streamLineBufferRef.current.trim().startsWith("data: ")) {
        const trailing = streamLineBufferRef.current.trim().slice(6);
        if (trailing && trailing !== "[DONE]") {
          try {
            const parsed = JSON.parse(trailing);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              fullContent += content;
              streamContentRef.current = fullContent;
            }
          } catch {
            // ignore trailing partial frame
          }
        }
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMessage.id
            ? { ...m, content: fullContent, isStreaming: false }
            : m
        )
      );
      setResponseTimeMs(Math.round(performance.now() - (requestStartedAt ?? firstByteAt)));
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      const errorMsg =
        err instanceof Error ? err.message : "An error occurred";
      setError(errorMsg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMessage.id
            ? {
                ...m,
                content: `**Error:** ${errorMsg}`,
                isStreaming: false,
              }
            : m
        )
      );
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
      streamMessageIdRef.current = null;
      streamContentRef.current = "";
      streamLineBufferRef.current = "";
      setRequestStartedAt(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const regenerate = async (messageId: string) => {
    // Find the user message before this assistant message
    const messageIndex = messages.findIndex((m) => m.id === messageId);
    if (messageIndex <= 0) return;

    const userMessage = messages[messageIndex - 1];
    if (userMessage.role !== "user") return;

    // Remove the assistant message and re-send the user message
    const newMessages = messages.slice(0, messageIndex);
    setMessages(newMessages);
    setInput(userMessage.content);
  };

  const stopGeneration = () => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
    if (streamFrameRef.current) {
      window.cancelAnimationFrame(streamFrameRef.current);
      streamFrameRef.current = null;
    }
    setMessages((prev) =>
      prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m))
    );
  };

  return (
    <div className="flex flex-col w-full min-h-[100dvh] bg-black">
      {/* Messages Area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-4 lg:px-[15%] py-6 space-y-6"
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full min-h-[40vh] text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#111] border border-white/10 flex items-center justify-center mb-4">
              <Bot className="w-8 h-8 text-[#76b900]" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">
              Start a conversation
            </h3>
            <p className="text-sm text-gray-500 max-w-sm">
              Send a message to chat with the AI. The model will respond in
              real-time.
            </p>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex gap-3 ${
              message.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            {/* Avatar for assistant */}
            {message.role === "assistant" && (
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#76b900]/20 border border-[#76b900]/30 flex items-center justify-center mt-1">
                <Bot className="w-4 h-4 text-[#76b900]" />
              </div>
            )}

            {/* Message Bubble */}
            <div
              className={`group relative max-w-[85%] lg:max-w-[75%] ${
                message.role === "user"
                  ? "bg-[#222] text-white rounded-2xl rounded-br-sm px-5 py-3"
                  : "bg-transparent text-gray-200 py-1"
              }`}
            >
              {message.role === "assistant" ? (
                <div className="prose prose-invert prose-sm max-w-none">
                  {message.content ? (
                    <ReactMarkdown
                      components={{
                        code({
                          node: _node,
                          className,
                          children,
                          ...props
                        }: {
                          node?: unknown;
                          className?: string;
                          children?: React.ReactNode;
                        }) {
                          const match = /language-(\w+)/.exec(className || "");
                          return match ? (
                            <div className="relative">
                              <div className="absolute top-2 right-2 text-xs text-gray-500 font-mono">
                                {match[1]}
                              </div>
                              <pre
                                className={`${className} bg-[#0d0d0d] border border-white/10 rounded-lg p-4 overflow-x-auto`}
                                {...props}
                              >
                                <code>{children}</code>
                              </pre>
                            </div>
                          ) : (
                            <code
                              className="bg-[#1a1a1a] px-1.5 py-0.5 rounded text-sm font-mono text-[#a3d9ff]"
                              {...props}
                            >
                              {children}
                            </code>
                          );
                        },
                        p({ children }) {
                          return <p className="mb-3 last:mb-0">{children}</p>;
                        },
                        ul({ children }) {
                          return (
                            <ul className="list-disc pl-5 mb-3 space-y-1">
                              {children}
                            </ul>
                          );
                        },
                        ol({ children }) {
                          return (
                            <ol className="list-decimal pl-5 mb-3 space-y-1">
                              {children}
                            </ol>
                          );
                        },
                        h1({ children }) {
                          return (
                            <h1 className="text-xl font-bold mb-3 mt-4">
                              {children}
                            </h1>
                          );
                        },
                        h2({ children }) {
                          return (
                            <h2 className="text-lg font-bold mb-2 mt-3">
                              {children}
                            </h2>
                          );
                        },
                        h3({ children }) {
                          return (
                            <h3 className="text-base font-bold mb-2 mt-3">
                              {children}
                            </h3>
                          );
                        },
                        blockquote({ children }) {
                          return (
                            <blockquote className="border-l-2 border-[#76b900] pl-4 italic text-gray-400 mb-3">
                              {children}
                            </blockquote>
                          );
                        },
                        a({ children, href }) {
                          return (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#76b900] hover:underline"
                            >
                              {children}
                            </a>
                          );
                        },
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  ) : (
                    <div className="flex items-center gap-2 text-gray-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm">Thinking...</span>
                    </div>
                  )}
                  {message.isStreaming && (
                    <span className="inline-block w-1.5 h-4 bg-[#76b900] ml-1 animate-pulse align-middle" />
                  )}

                  {/* Action buttons */}
                  {message.content && !message.isStreaming && (
                    <div className="flex items-center gap-2 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() =>
                          copyToClipboard(message.content, message.id)
                        }
                        className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 transition-colors cursor-pointer"
                      >
                        {copiedId === message.id ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedId === message.id ? "Copied" : "Copy"}
                      </button>
                      <button
                        onClick={() => regenerate(message.id)}
                        className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Regenerate
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              )}
            </div>

            {/* Avatar for user */}
            {message.role === "user" && (
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#222] border border-white/10 flex items-center justify-center mt-1">
                <User className="w-4 h-4 text-gray-400" />
              </div>
            )}
          </div>
        ))}

        {error && messages.length === 0 && (
          <div className="flex items-center justify-center gap-2 text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-4 py-3 mx-auto max-w-md">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="sticky bottom-0 w-full bg-gradient-to-t from-black via-black to-transparent pt-4 pb-6 px-4">
        <div className="max-w-3xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span>Using model</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-gray-200">
                {currentModelLabel}
              </span>
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-500">
              <span>Switch</span>
              <select
                value={settings.model}
                onChange={(e) => onModelChange(e.target.value)}
                className="rounded-full border border-white/10 bg-[#111] px-3 py-1 text-xs text-white outline-none focus:border-[#76b900]/50 max-w-[260px] shadow-sm"
              >
                {Array.from(groupModels(availableModels).entries())
                  .sort(([a], [b]) => {
                    const ai = MODEL_GROUP_ORDER.indexOf(a);
                    const bi = MODEL_GROUP_ORDER.indexOf(b);
                    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
                  })
                  .map(([group, models]) => (
                    <optgroup key={group} label={group}>
                      {models.map((model) => (
                        <option key={model.value} value={model.value} className="bg-[#111]">
                          {model.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
              </select>
            </label>
          </div>
          {isLoading && (
            <p className="text-center text-[11px] text-gray-500 mt-2">
              Generating with {currentModelLabel}. Longer reasoning models can take a bit longer to start.
            </p>
          )}
          {!isLoading && responseTimeMs !== null && (
            <p className="text-center text-[11px] text-gray-500 mt-2 space-x-3">
              <span>First token: {(firstTokenMs ?? responseTimeMs) / 1000}s</span>
              <span>Last response time: {(responseTimeMs / 1000).toFixed(2)}s</span>
            </p>
          )}
          <div className="relative flex items-end bg-[#111] border border-white/10 rounded-2xl shadow-2xl focus-within:border-[#76b900]/50 focus-within:ring-1 focus-within:ring-[#76b900]/30 transition-all">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything..."
              rows={1}
              className="flex-1 bg-transparent text-white placeholder-gray-600 px-4 py-3.5 text-sm focus:outline-none resize-none max-h-[200px] min-h-[44px]"
              disabled={isLoading}
            />
            {isLoading ? (
              <button
                onClick={stopGeneration}
                className="flex-shrink-0 m-1.5 w-9 h-9 rounded-full bg-[#222] hover:bg-[#333] flex items-center justify-center text-gray-400 hover:text-white transition-all cursor-pointer"
              >
                <div className="w-3 h-3 bg-current rounded-sm" />
              </button>
            ) : (
              <button
                onClick={sendMessage}
                disabled={!input.trim()}
                className="flex-shrink-0 m-1.5 w-9 h-9 rounded-full bg-[#76b900] hover:bg-[#8cd600] disabled:bg-[#1a2a00] disabled:text-gray-600 flex items-center justify-center text-black transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-center text-xs text-gray-700 mt-2">
            Powered by NVIDIA NIM &middot; Free models via{" "}
            <a
              href="https://build.nvidia.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#76b900]/70 hover:text-[#76b900] hover:underline"
            >
              build.nvidia.com
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
