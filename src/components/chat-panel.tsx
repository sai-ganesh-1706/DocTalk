"use client";

import { FormEvent, useState } from "react";

type ChatMessage = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
};

type LocalMessage = {
  role: "USER" | "ASSISTANT";
  content: string;
};

function toApiRole(role: LocalMessage["role"]): "user" | "assistant" {
  return role === "USER" ? "user" : "assistant";
}

function appendToLastAssistant(
  messages: LocalMessage[],
  delta: string
): LocalMessage[] {
  const nextMessages = [...messages];
  const lastIndex = nextMessages.length - 1;

  if (nextMessages[lastIndex]?.role === "ASSISTANT") {
    nextMessages[lastIndex] = {
      role: "ASSISTANT",
      content: `${nextMessages[lastIndex].content}${delta}`,
    };
  }

  return nextMessages;
}

export function ChatPanel({
  documentId,
  initialMessages,
}: {
  documentId: string;
  initialMessages: ChatMessage[];
}) {
  const [messages, setMessages] = useState<LocalMessage[]>(initialMessages);
  const [question, setQuestion] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || isSending) return;

    setIsSending(true);
    setError(null);
    setQuestion("");
    setMessages((current) => [
      ...current,
      {
        role: "USER",
        content: trimmedQuestion,
      },
    ]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          documentId,
          question: trimmedQuestion,
          history: messages.slice(-6).map((message) => ({
            role: toApiRole(message.role),
            content: message.content,
          })),
        }),
      });

      if (!response.ok) {
        const payload = (await response.json()) as {
          error?: string;
        };
        throw new Error(payload.error ?? "Chat failed");
      }

      setMessages((current) => [
        ...current,
        {
          role: "ASSISTANT",
          content: "",
        },
      ]);

      if (!response.body) {
        throw new Error("Chat response did not include a stream");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, {
          stream: true,
        });

        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const event of events) {
          const dataLine = event
            .split("\n")
            .find((line) => line.startsWith("data:"));

          if (!dataLine) continue;

          const data = dataLine.slice(5).trim();

          if (!data || data === "[DONE]") continue;

          const delta = JSON.parse(data) as string;
          setMessages((current) => appendToLastAssistant(current, delta));
        }
      }
    } catch (chatError) {
      setError(chatError instanceof Error ? chatError.message : "Chat failed");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <section className="flex min-h-[520px] flex-col rounded-lg border border-zinc-200 bg-white">
      <div className="border-b border-zinc-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-zinc-950">Ask this document</h2>
      </div>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Ask a question after the document is ready.
          </p>
        ) : (
          messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={`max-w-[85%] rounded-lg px-3 py-2 text-sm leading-6 ${
                message.role === "USER"
                  ? "ml-auto bg-zinc-950 text-white"
                  : "bg-zinc-100 text-zinc-800"
              }`}
            >
              {message.content}
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex gap-2 border-t border-zinc-200 p-3"
      >
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about the PDF..."
          className="min-w-0 flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none transition focus:border-zinc-500"
        />
        <button
          type="submit"
          disabled={isSending}
          className="rounded-md bg-zinc-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSending ? "Sending" : "Send"}
        </button>
      </form>

      {error ? (
        <p className="border-t border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </section>
  );
}
