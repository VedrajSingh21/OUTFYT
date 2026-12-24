import { useState, useEffect, useRef } from "react";
import { Send, Sparkles, Plus } from "lucide-react";
import {
  api,
  type ChatMessage,
  type ChatSession,
  type Outfit,
} from "@/lib/api";
import { useStyleSync } from "@/context/StyleSyncContext";
import { OutfitCard } from "../components/OutfitCard";
import { toast } from "sonner";
const quickActions = [
  "Generate an outfit",
  "Make more formal",
  "Make more casual",
  "Add layers",
  "Streetwear version",
  "Minimal version",
  "Darker palette",
  "Add pop of color",
];
const welcome: ChatMessage = {
  role: "assistant",
  content:
    "Hey! What are you getting ready for today? Ask for an outfit or name your occasion. I use local wardrobe rules by default.",
  timestamp: new Date().toISOString(),
};
export function AIStylist() {
  const {
    memory,
    lastOutfits,
    setLastOutfits,
    refreshHistory,
    refreshSaved,
    refreshWardrobe,
    savedLooks,
  } = useStyleSync();
  const [messages, setMessages] = useState<ChatMessage[]>([welcome]),
    [sessions, setSessions] = useState<ChatSession[]>([]),
    [sessionId, setSessionId] = useState<string | undefined>(),
    [message, setMessage] = useState(""),
    [thinking, setThinking] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  async function load() {
    try {
      setSessions((await api.chat.sessions()).sessions);
    } catch {
      toast.error("Could not load local chats");
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);
  async function choose(id: string) {
    if (!id) {
      setSessionId(undefined);
      setMessages([welcome]);
      return;
    }
    try {
      const { session } = await api.chat.session(id);
      setSessionId(id);
      setMessages(session.messages);
    } catch {
      toast.error("Could not open chat");
    }
  }
  async function send(text: string) {
    if (!text.trim() || thinking) return;
    setMessage("");
    setThinking(true);
    try {
      const result = await api.chat.send(text, sessionId, lastOutfits[0]);
      setSessionId(result.sessionId);
      setMessages((m) => [...m, ...result.messages]);
      const looks = result.messages[result.messages.length - 1]?.outfits;
      if (looks?.length) setLastOutfits(looks);
      await Promise.all([refreshHistory(), load()]);
    } catch (error) {
      toast.error((error as Error).message);
      setMessage(text);
    } finally {
      setThinking(false);
    }
  }
  async function save(outfit: Outfit) {
    try {
      await api.outfits.save(outfit);
      await Promise.all([refreshSaved(), refreshWardrobe()]);
      toast.success("Look saved");
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  return (
    <div className="h-full flex flex-col">
      <header className="p-5 md:p-6 border-b bg-white shrink-0">
        <h1 className="text-2xl font-semibold text-gray-900">Your stylist</h1>
        <p className="text-sm text-gray-500 mt-1">
          Local styling rules by default. Ask for outfits or refinements.
        </p>
        <div className="flex gap-2 mt-3">
          <select
            aria-label="Previous chats"
            disabled={thinking}
            value={sessionId || ""}
            onChange={(e) => choose(e.target.value)}
            className="p-2 rounded-xl border text-sm max-w-xs"
          >
            <option value="">New conversation</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <button
            disabled={thinking}
            onClick={() => choose("")}
            className="p-2 rounded-xl border inline-flex gap-1 items-center text-sm"
          >
            <Plus className="w-4 h-4" />
            New chat
          </button>
        </div>
        {memory?.insights.map((insight, i) => (
          <p key={i} className="text-xs text-gray-500 mt-2">
            ✨ {insight}
          </p>
        ))}
      </header>
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-2xl ${msg.role === "user" ? "ml-6" : "mr-6"}`}
            >
              {msg.role === "assistant" && (
                <Sparkles className="w-5 h-5 text-[#7C6CFF] mb-2" />
              )}
              <div
                className={`rounded-2xl p-4 text-sm shadow-sm ${msg.role === "user" ? "bg-[#7C6CFF] text-white" : "bg-white border"}`}
              >
                <p>{msg.content}</p>
                {msg.outfits?.map((outfit, j) => (
                  <div className="mt-3" key={`${outfit.id}-${j}`}>
                    <OutfitCard
                      outfit={outfit}
                      saved={savedLooks.some((s) => s.sourceId === outfit.id)}
                      onSave={() => save(outfit)}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
        {thinking && (
          <p className="text-gray-500">Preparing styling suggestions…</p>
        )}
        <div ref={bottomRef} />
      </div>
      <footer className="p-4 bg-white border-t shrink-0">
        <div className="flex flex-wrap gap-2 mb-3">
          {quickActions.map((action) => (
            <button
              key={action}
              disabled={thinking}
              onClick={() => send(action)}
              className="rounded-full px-3 py-2 border text-sm hover:bg-[#7C6CFF]/5"
            >
              {action}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            aria-label="Message stylist"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") send(message);
            }}
            placeholder="Ask your stylist..."
            maxLength={1000}
            className="min-w-0 flex-1 p-4 rounded-2xl bg-gray-50 border"
          />
          <button
            aria-label="Send message"
            disabled={thinking}
            onClick={() => send(message)}
            className="px-5 rounded-2xl bg-[#7C6CFF] text-white disabled:opacity-50"
          >
            <Send />
          </button>
        </div>
      </footer>
    </div>
  );
}
