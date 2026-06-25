export type Message = {
  role: "user" | "assistant";
  content: string;
};

const MAX_HISTORY_MESSAGES = 20;
const historyStore = new Map<string, Message[]>();

function historyKey(userId: string, documentId: string): string {
  return `${userId}:${documentId}`;
}

export function getHistory(userId: string, documentId: string): Message[] {
  return historyStore.get(historyKey(userId, documentId)) ?? [];
}

export function setHistory(
  userId: string,
  documentId: string,
  messages: Message[]
): Message[] {
  const cappedMessages = messages.slice(-MAX_HISTORY_MESSAGES);
  historyStore.set(historyKey(userId, documentId), cappedMessages);

  return cappedMessages;
}

export function appendHistory(
  userId: string,
  documentId: string,
  messages: Message[]
): Message[] {
  return setHistory(userId, documentId, [
    ...getHistory(userId, documentId),
    ...messages,
  ]);
}

