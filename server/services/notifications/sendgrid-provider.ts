import type {
  NotificationMessage,
  NotificationProvider,
  NotificationSendResult,
} from "./notification-provider";

/**
 * Live email provider backed by SendGrid's v3 mail/send API. Throws on a
 * non-2xx response so callers can record a delivery failure rather than
 * assuming success.
 */
export class SendGridNotificationProvider implements NotificationProvider {
  readonly id = "sendgrid";

  constructor(
    private readonly apiKey: string,
    private readonly fromEmail: string,
  ) {}

  async sendEmail(
    message: NotificationMessage,
  ): Promise<NotificationSendResult> {
    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: message.to }] }],
        from: { email: this.fromEmail },
        subject: message.subject,
        content: [
          {
            type: message.html ? "text/html" : "text/plain",
            value: message.html ?? message.text,
          },
        ],
        custom_args: message.metadata
          ? Object.fromEntries(
              Object.entries(message.metadata).map(([key, value]) => [
                key,
                String(value),
              ]),
            )
          : undefined,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`SendGrid failed: ${response.status} ${body}`);
    }

    return {
      provider: this.id,
      providerMessageId: response.headers.get("x-message-id") ?? undefined,
    };
  }
}
