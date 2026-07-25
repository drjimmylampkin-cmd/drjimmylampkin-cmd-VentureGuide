import React, { useState, useEffect, useRef, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useLocation } from "wouter";
import {
  MessageCircle, X, Send, User, Bot, Loader2,
  ChevronDown, UserPlus, Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
} from "@/components/ui/form";
import {
  chatMessageFormSchema,
  type ChatMessageFormValues,
} from "@shared/auth-schemas";

interface Message {
  id: number;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
}

interface ChatContext {
  page: string;
  wizardStep?: number;
  timestamp: string;
}

export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [streamingContent, setStreamingContent] = useState("");
  const [showProactive, setShowProactive] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [location] = useLocation();
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const hoverScale = prefersReducedMotion ? 1 : 1.1;
  const tapScale = prefersReducedMotion ? 1 : 0.95;

  const form = useForm<ChatMessageFormValues>({
    resolver: zodResolver(chatMessageFormSchema),
    defaultValues: { content: "" },
  });

  const getContext = useCallback((): ChatContext => {
    const pageName = location === "/" ? "Home" 
      : location === "/guide" ? "Formation Wizard"
      : location === "/resources" ? "Resources"
      : location === "/funding" ? "Funding"
      : location;
    
    return {
      page: pageName,
      timestamp: new Date().toISOString()
    };
  }, [location]);

  useEffect(() => {
    const shouldOpen =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("assistant") === "open";

    if (!shouldOpen) return;

    setIsOpen(true);
    setShowProactive(false);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(focusTimer);
  }, [location]);

  useEffect(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }
    
    if (location === "/guide" && !isOpen && messages.length === 0) {
      idleTimerRef.current = setTimeout(() => {
        setShowProactive(true);
      }, 30000);
    }

    return () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
      }
    };
  }, [location, isOpen, messages.length]);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingContent, scrollToBottom]);

  const startConversation = async () => {
    try {
      const context = getContext();
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: `Chat from ${context.page}`, context }),
      });
      const data = await res.json();
      setConversationId(data.id);
      return data.id;
    } catch (error) {
      console.error("Failed to start conversation:", error);
      return null;
    }
  };

  const sendMessage = async (rawContent: string) => {
    const content = rawContent.trim();
    if (!content || isLoading) return;

    form.reset({ content: "" });
    setIsLoading(true);
    setStreamingContent("");

    let activeConversationId = conversationId;
    if (!activeConversationId) {
      activeConversationId = await startConversation();
      if (!activeConversationId) {
        setIsLoading(false);
        return;
      }
    }

    const userMessage: Message = {
      id: Date.now(),
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);

    try {
      const context = getContext();
      const response = await fetch(`/api/conversations/${activeConversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, context }),
      });

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");

      const decoder = new TextDecoder();
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                fullContent += data.content;
                setStreamingContent(fullContent);
              }
              if (data.done) {
                const finalContent = fullContent;
                setMessages((prev) => [
                  ...prev,
                  {
                    id: Date.now() + 1,
                    role: "assistant",
                    content: finalContent,
                    createdAt: new Date().toISOString(),
                  },
                ]);
                setTimeout(() => setStreamingContent(""), 50);
              }
            } catch (parseError) {
              console.warn("chat-widget: dropped malformed SSE chunk", parseError);
            }
          }
        }
      }
    } catch (error) {
      console.error("Failed to send message:", error);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: "Sorry, I encountered an error. Please try again.",
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const requestHumanHandoff = async () => {
    if (!conversationId) return;
    
    try {
      const res = await fetch(`/api/conversations/${conversationId}/handoff`, {
        method: "POST",
      });
      const data = await res.json();
      
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          role: "system",
          content: data.message,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (error) {
      console.error("Failed to request handoff:", error);
    }
  };

  const parseQuickReplies = (content: string): { text: string; replies: string[] } => {
    const match = content.match(/\[QUICK_REPLIES:\s*([^\]]+)\]/);
    if (match) {
      const replies = match[1].split("|").map((r) => r.trim());
      const text = content.replace(/\[QUICK_REPLIES:[^\]]+\]/, "").trim();
      return { text, replies };
    }
    return { text: content, replies: [] };
  };

  const handleOpen = () => {
    setIsOpen(true);
    setShowProactive(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  return (
    <>
      <AnimatePresence>
        {showProactive && !isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            className="fixed bottom-24 right-6 z-50 max-w-xs"
          >
            <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-4">
              <button
                onClick={() => setShowProactive(false)}
                aria-label="Dismiss chat invitation"
                className="absolute top-2 right-2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="h-5 w-5 text-brand-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900 mb-1">
                    Need help with your formation?
                  </p>
                  <p className="text-xs text-slate-500 mb-3">
                    I can answer questions about business names, state selection, and more.
                  </p>
                  <Button size="sm" onClick={handleOpen} className="w-full">
                    Chat with me
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 right-6 z-50 w-96 max-w-[calc(100vw-3rem)]"
          >
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col h-[500px]">
              <div className="bg-gradient-to-r from-brand-600 to-brand-700 p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                    <Bot className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">VentureGuide Assistant</h3>
                    <p className="text-xs text-brand-200">Ask me anything about business formation</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  aria-label="Minimize chat"
                  className="text-white/80 hover:text-white transition-colors"
                  data-testid="button-close-chat"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4" ref={scrollRef}>
                {messages.length === 0 && !streamingContent && (
                  <div className="text-center py-8">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-brand-50 flex items-center justify-center">
                      <MessageCircle className="h-8 w-8 text-brand-600" />
                    </div>
                    <h4 className="font-medium text-slate-900 mb-2">How can I help you today?</h4>
                    <p className="text-sm text-slate-500 mb-4">
                      Ask about business formation, naming, state selection, or anything else.
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {["How do I choose a business name?", "Which state should I form in?", "What's a NAICS code?"].map((q) => (
                        <button
                          key={q}
                          onClick={() => sendMessage(q)}
                          className="text-xs px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-full text-slate-700 transition-colors"
                          data-testid={`button-quick-${q.slice(0, 10)}`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  {messages.map((message) => {
                    const { text, replies } = parseQuickReplies(message.content);
                    return (
                      <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[85%] ${message.role === "user" ? "order-2" : ""}`}>
                          <div className="flex items-end gap-2">
                            {message.role !== "user" && (
                              <div className="w-6 h-6 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0">
                                {message.role === "system" ? (
                                  <UserPlus className="h-3 w-3 text-brand-600" />
                                ) : (
                                  <Bot className="h-3 w-3 text-brand-600" />
                                )}
                              </div>
                            )}
                            <div
                              className={`px-4 py-2 rounded-2xl text-sm ${
                                message.role === "user"
                                  ? "bg-brand-600 text-white rounded-br-md"
                                  : message.role === "system"
                                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                                  : "bg-slate-100 text-slate-900 rounded-bl-md"
                              }`}
                            >
                              {text}
                            </div>
                            {message.role === "user" && (
                              <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0">
                                <User className="h-3 w-3 text-slate-600" />
                              </div>
                            )}
                          </div>
                          {replies.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-2 ml-8">
                              {replies.map((reply) => (
                                <button
                                  key={reply}
                                  onClick={() => sendMessage(reply)}
                                  className="text-xs px-3 py-1.5 bg-brand-50 hover:bg-brand-100 rounded-full text-brand-700 transition-colors border border-brand-200"
                                >
                                  {reply}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {streamingContent && (
                    <div className="flex justify-start">
                      <div className="flex items-end gap-2 max-w-[85%]">
                        <div className="w-6 h-6 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0">
                          <Bot className="h-3 w-3 text-brand-600" />
                        </div>
                        <div className="px-4 py-2 rounded-2xl rounded-bl-md bg-slate-100 text-slate-900 text-sm">
                          {streamingContent}
                          <span className="inline-block w-1.5 h-4 bg-brand-600 ml-1 animate-pulse" />
                        </div>
                      </div>
                    </div>
                  )}

                  {isLoading && !streamingContent && (
                    <div className="flex justify-start">
                      <div className="flex items-end gap-2">
                        <div className="w-6 h-6 rounded-full bg-brand-100 flex items-center justify-center">
                          <Bot className="h-3 w-3 text-brand-600" />
                        </div>
                        <div className="px-4 py-3 rounded-2xl rounded-bl-md bg-slate-100">
                          <div className="flex gap-1">
                            <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                            <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                            <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {messages.length > 0 && (
                <div className="px-4 py-2 border-t border-slate-100">
                  <button
                    onClick={requestHumanHandoff}
                    className="w-full text-xs text-slate-500 hover:text-brand-600 flex items-center justify-center gap-1"
                  >
                    <UserPlus className="h-3 w-3" />
                    Talk to a human instead
                  </button>
                </div>
              )}

              <div className="p-4 border-t border-slate-100">
                <Form {...form}>
                  <form
                    onSubmit={form.handleSubmit((values) => sendMessage(values.content))}
                    className="flex gap-2"
                    noValidate
                  >
                    <FormField
                      control={form.control}
                      name="content"
                      render={({ field }) => (
                        <FormItem className="flex-1 space-y-0">
                          <FormControl>
                            <Input
                              {...field}
                              ref={(el) => {
                                field.ref(el);
                                inputRef.current = el;
                              }}
                              placeholder="Type your message..."
                              disabled={isLoading}
                              aria-label="Message input"
                              data-testid="input-chat-message"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <Button
                      type="submit"
                      size="icon"
                      aria-label="Send message"
                      disabled={isLoading || !form.watch("content").trim()}
                      className="bg-brand-600 hover:bg-brand-700"
                      data-testid="button-send-message"
                    >
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </form>
                </Form>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        onClick={handleOpen}
        aria-label={isOpen ? "Close chat" : "Open chat"}
        aria-expanded={isOpen}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-brand-600 hover:bg-brand-700 text-white shadow-lg shadow-brand-600/30 flex items-center justify-center transition-all hover:scale-110"
        whileHover={{ scale: hoverScale }}
        whileTap={{ scale: tapScale }}
        data-testid="button-open-chat"
      >
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div
              key="close"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
            >
              <X className="h-6 w-6" />
            </motion.div>
          ) : (
            <motion.div
              key="open"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
            >
              <MessageCircle className="h-6 w-6" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>
    </>
  );
}
