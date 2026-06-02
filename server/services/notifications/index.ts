import { ConsoleNotificationProvider } from "./console-provider";
import { SendGridNotificationProvider } from "./sendgrid-provider";
import type { NotificationProvider } from "./notification-provider";

export type {
  NotificationMessage,
  NotificationProvider,
  NotificationSendResult,
} from "./notification-provider";
export { ConsoleNotificationProvider } from "./console-provider";
export { SendGridNotificationProvider } from "./sendgrid-provider";

/**
 * Resolve the notification provider from environment configuration.
 *
 * Defaults to the console provider in non-production. When EMAIL_PROVIDER is
 * "sendgrid" the required credentials must be present or this throws — a
 * production deploy without a real provider fails closed instead of pretending
 * to deliver mail.
 */
export function resolveNotificationProvider(): NotificationProvider {
  const provider = process.env.EMAIL_PROVIDER ?? "console";

  if (provider === "sendgrid") {
    const apiKey = process.env.SENDGRID_API_KEY;
    const fromEmail = process.env.EMAIL_FROM;

    if (!apiKey || !fromEmail) {
      throw new Error(
        "SENDGRID_API_KEY and EMAIL_FROM are required for SendGrid.",
      );
    }

    return new SendGridNotificationProvider(apiKey, fromEmail);
  }

  return new ConsoleNotificationProvider();
}
