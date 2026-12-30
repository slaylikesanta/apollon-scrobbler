/** The message at the foot of the screen: what an action did, with at most one thing to do about it. One at a time. */
import { writable } from "svelte/store";

export interface Message {
  id: number;
  text: string;
  /** In milliseconds; without it, long enough to read, longer with an action. */
  duration: number;
  action?: { label: string; onAction: () => unknown };
}

const READ_MS = 4000;
const ACT_MS = 10_000;

let count = 0;
export const current = writable<Message | null>(null);

export function toast(text: string, options: Partial<Pick<Message, "duration" | "action">> = {}) {
  count += 1;
  const duration = options.duration ?? (options.action ? ACT_MS : READ_MS);
  current.set({ id: count, text, duration, action: options.action });
}
toast.error = (text: string) => toast(text);
