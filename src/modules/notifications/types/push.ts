export interface PushPayload {
  title: string;
  body: string;
  url?: string | null;
  notificationId?: string | null;
  category?: string | null;
}

export interface PushTarget {
  token: string;
  endpoint?: string | null;
  p256dh?: string | null;
  auth?: string | null;
}

export interface PushSendResult {
  token: string;
  ok: boolean;
  invalid?: boolean;
  error?: string;
  ticketId?: string;
}

export interface PushProvider {
  readonly name: string;
  isConfigured(): boolean;
  send(targets: PushTarget[], payload: PushPayload): Promise<PushSendResult[]>;
}
