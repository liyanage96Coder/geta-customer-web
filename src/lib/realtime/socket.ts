/**
 * One STOMP connection per tab, multiplexed. Subscriptions are declared (not imperative): we keep
 * the wanted set and re-subscribe on every (re)connect. Reconnect uses exponential backoff with
 * jitter; after a reconnect the app refetches over REST (never assumes it saw every event).
 * Messages are coalesced per animation frame. No polling fallback for live data.
 */
import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs';
import { parseJson } from '@/lib/api/json';
import { refreshSession } from '@/lib/api/refresh';
import { useLive } from './store';

type Handler = (body: unknown) => void;
interface Want {
  dest: string;
  handlers: Set<Handler>;
  sub?: StompSubscription | undefined;
}

export function backoffDelay(attempt: number, rand = Math.random) {
  const base = Math.min(30_000, 500 * 2 ** Math.min(attempt, 6));
  return Math.round(base / 2 + rand() * (base / 2));
}

class Realtime {
  private client: Client | null = null;
  private wants = new Map<string, Want>();
  private attempt = 0;
  private url: string | null = null;
  private signedIn = false;
  private queue: (() => void)[] = [];
  private scheduled = false;
  onReconnect: (() => void) | null = null;
  private connectedOnce = false;

  configure(url: string | null, signedIn: boolean) {
    const changed = url !== this.url || signedIn !== this.signedIn;
    this.url = url;
    this.signedIn = signedIn;
    if (!url) {
      useLive.getState().setStatus('off');
      return;
    }
    if (changed) void this.restart();
  }

  private async token(): Promise<string | null> {
    if (!this.signedIn) return null;
    let res = await fetch('/api/auth/ws-token', { credentials: 'same-origin' });
    if (res.status === 401 && (await refreshSession())) res = await fetch('/api/auth/ws-token', { credentials: 'same-origin' });
    if (!res.ok) return null;
    return ((await res.json()) as { token: string | null }).token;
  }

  private async restart() {
    await this.client?.deactivate().catch(() => undefined);
    for (const w of this.wants.values()) w.sub = undefined;
    if (!this.url || !this.signedIn) {
      useLive.getState().setStatus('off');
      return;
    }

    const live = useLive.getState();
    live.setStatus(this.connectedOnce ? 'reconnecting' : 'connecting');
    const client = new Client({
      brokerURL: this.url,
      reconnectDelay: 0,
      heartbeatIncoming: 20_000,
      heartbeatOutgoing: 20_000,
      debug: () => undefined,
      beforeConnect: async (c) => {
        const t = await this.token();
        c.connectHeaders = t ? { Authorization: `Bearer ${t}` } : {};
      },
    });
    client.onConnect = () => {
      const wasReconnect = this.connectedOnce;
      this.connectedOnce = true;
      this.attempt = 0;
      useLive.getState().setStatus('open');
      for (const w of this.wants.values()) this.subscribeWant(w);
      if (wasReconnect) this.onReconnect?.();
    };
    const lost = () => {
      if (this.client !== client) return;
      useLive.getState().setStatus('reconnecting');
      this.attempt += 1;
      client.reconnectDelay = backoffDelay(this.attempt);
    };
    client.onWebSocketClose = (event) => {
      console.warn('[realtime] WebSocket closed', {
        code: event.code,
        reason: event.reason,
        wasClean: event.wasClean,
      });

      lost();
    };

    client.onStompError = (frame) => {
      console.error('[realtime] STOMP error', {
        message: frame.headers['message'],
        body: frame.body,
      });

      lost();
    };

    client.onWebSocketError = (event) => {
      console.error('[realtime] WebSocket error', event);
    };
    this.client = client;
    client.reconnectDelay = backoffDelay(0);
    client.activate();
  }

  private subscribeWant(w: Want) {
    if (!this.client?.connected) return;
    w.sub = this.client.subscribe(w.dest, (m: IMessage) => this.deliver(w, m));
  }

  private deliver(w: Want, m: IMessage) {
    let body: unknown;
    try {
      body = parseJson(m.body);
    } catch {
      return;
    }
    this.queue.push(() => w.handlers.forEach((h) => h(body)));
    if (!this.scheduled) {
      this.scheduled = true;
      const flush = () => {
        this.scheduled = false;
        const q = this.queue.splice(0);
        useLive.getState().touch();
        q.forEach((f) => f());
      };
      if (typeof requestAnimationFrame !== 'undefined' && typeof document !== 'undefined' && document.visibilityState === 'visible')
        requestAnimationFrame(flush);
      else setTimeout(flush, 0);
    }
  }

  subscribe(dest: string, h: Handler): () => void {
    let w = this.wants.get(dest);
    if (!w) {
      w = { dest, handlers: new Set() };
      this.wants.set(dest, w);
      this.subscribeWant(w);
    }
    w.handlers.add(h);
    return () => {
      const cur = this.wants.get(dest);
      if (!cur) return;
      cur.handlers.delete(h);
      if (!cur.handlers.size) {
        try {
          cur.sub?.unsubscribe();
        } catch {
          /* socket already gone */
        }
        this.wants.delete(dest);
      }
    };
  }
}

export const realtime = new Realtime();
