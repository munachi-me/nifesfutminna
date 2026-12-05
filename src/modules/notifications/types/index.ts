export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  template: string;
}

export interface EmailSendResult {
  ok: boolean;
  providerId?: string;
  error?: string;
}

export interface EmailTransport {
  readonly name: string;
  isConfigured(): boolean;
  send(message: EmailMessage): Promise<EmailSendResult>;
}
