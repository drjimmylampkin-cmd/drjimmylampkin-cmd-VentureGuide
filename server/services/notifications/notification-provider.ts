export interface NotificationMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationSendResult {
  provider: string;
  providerMessageId?: string;
}

export interface NotificationProvider {
  readonly id: string;
  sendEmail(message: NotificationMessage): Promise<NotificationSendResult>;
}
