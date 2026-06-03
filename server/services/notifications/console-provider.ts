import type {
  NotificationMessage,
  NotificationProvider,
  NotificationSendResult,
} from "./notification-provider";

/**
 * Development-only provider. It writes the message to structured logs instead
 * of sending email and refuses to run in production so a missing provider
 * configuration fails closed rather than silently dropping notifications.
 */
export class ConsoleNotificationProvider implements NotificationProvider {
  readonly id = "console";

  async sendEmail(
    message: NotificationMessage,
  ): Promise<NotificationSendResult> {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "ConsoleNotificationProvider is not allowed in production.",
      );
    }

    console.info("[notification:console]", {
      to: message.to,
      subject: message.subject,
      metadata: message.metadata,
    });

    return {
      provider: this.id,
    };
  }
}
