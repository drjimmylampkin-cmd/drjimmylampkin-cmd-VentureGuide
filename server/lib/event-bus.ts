/**
 * In-process typed event bus for VentureGuide.
 *
 * Decouples producers (routes/services) from consumers (analytics, logging,
 * future queue integrations). Events are synchronously dispatched via Node's
 * built-in EventEmitter — no additional infrastructure required.
 *
 * Usage:
 *   // Emit
 *   eventBus.emit("user.registered", { userId: "...", email: "...", role: "user" });
 *
 *   // Subscribe
 *   eventBus.on("document.generated", (payload) => {
 *     console.log("Document generated for user:", payload.userId);
 *   });
 */
import { EventEmitter } from "events";

// ─── Event Catalogue ─────────────────────────────────────────────────────────

export interface EventMap {
<<<<<<< HEAD
  "user.registered":    { userId: string; email: string; role: string };
  "user.loggedIn":      { userId: string };
  "user.passwordResetRequested": { userId: string; email: string; token: string };
  "document.generated": { userId: string | null; templateSlug: string; category: string };
  "agent.refresh":      { agentType?: "funding" | "compliance" | "resources"; source?: string; endpoint?: string; recovered?: boolean; alert?: boolean; consecutiveFailures?: number };
  "partner.clicked":    { partnerId: number; referrerPage: string };
  "email.captured":     { email: string; source: string };
=======
  "user.registered": { userId: string; email: string; role: string };
  "user.loggedIn": { userId: string };
  "user.passwordResetRequested": {
    userId: string;
    email: string;
    delivery: "email" | "admin-review";
  };
  "document.generated": {
    userId: string | null;
    templateSlug: string;
    category: string;
  };
  "agent.refresh": {
    agentType?: "funding" | "compliance" | "resources";
    source?: string;
    endpoint?: string;
    recovered?: boolean;
    alert?: boolean;
    consecutiveFailures?: number;
  };
  "partner.clicked": { partnerId: number; referrerPage: string };
  "email.captured": { email: string; source: string };
>>>>>>> 32253deb (WIP: local changes before syncing with origin)
  "conversation.created": { conversationId: number };
  "handoff.requested": { conversationId: number; userId: string | null };
  "stripe.event": { type: string; objectId: string };
  "app.error": {
    source: string;
    message: string;
    requestId?: string;
    status?: number;
  };
  "client.error": {
    message: string;
    url?: string;
    userAgent?: string;
    kind?: string;
  };
}

// ─── Typed EventEmitter ───────────────────────────────────────────────────────

class VentureGuideEventBus extends EventEmitter {
  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): boolean {
    return super.emit(event as string, payload);
  }

  on<K extends keyof EventMap>(
    event: K,
    listener: (payload: EventMap[K]) => void,
  ): this {
    return super.on(event as string, listener);
  }

  once<K extends keyof EventMap>(
    event: K,
    listener: (payload: EventMap[K]) => void,
  ): this {
    return super.once(event as string, listener);
  }

  off<K extends keyof EventMap>(
    event: K,
    listener: (payload: EventMap[K]) => void,
  ): this {
    return super.off(event as string, listener);
  }
}

export const eventBus = new VentureGuideEventBus();
eventBus.setMaxListeners(50);

// ─── Built-in Listeners ───────────────────────────────────────────────────────
// Structured log for every event in development / staging

if (process.env.NODE_ENV !== "production") {
  const LOGGABLE_EVENTS = Object.keys({} as EventMap) as (keyof EventMap)[];
  // Listen broadly via the prototype workaround
  const originalEmit = eventBus.emit.bind(eventBus);
  eventBus.emit = function <K extends keyof EventMap>(
    event: K,
    payload: EventMap[K],
  ): boolean {
    // eslint-disable-next-line no-console
    console.log(`[event-bus] ${event}`, JSON.stringify(payload));
    return originalEmit(event, payload);
  };
  void LOGGABLE_EVENTS; // prevent unused-var lint
}
