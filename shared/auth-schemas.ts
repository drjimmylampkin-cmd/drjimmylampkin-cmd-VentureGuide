import { z } from "zod";

/**
 * Single source of truth for auth + email-capture form validation.
 * Consumed by client React Hook Form resolvers and (optionally) by
 * server route handlers via `safeParse`.
 *
 * Keep these aligned with the hardened server auth handlers so the client
 * surfaces the same constraints the server enforces.
 */

const trimmedLower = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase());

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters")
  .max(50, "Username must be 50 characters or fewer")
  .regex(
    /^[a-zA-Z0-9_]+$/,
    "Letters, numbers, and underscores only",
  );

export const emailSchema = trimmedLower.pipe(
  z.string().email("Enter a valid email address"),
);

export const strongPasswordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .regex(/[A-Z]/, "Password must include an uppercase letter")
  .regex(/[a-z]/, "Password must include a lowercase letter")
  .regex(/[0-9]/, "Password must include a number")
  .regex(/[^A-Za-z0-9]/, "Password must include a symbol");

export const loginFormSchema = z.object({
  username: z.string().trim().min(1, "Username or email is required"),
  password: z.string().min(1, "Password is required"),
});
export type LoginFormValues = z.infer<typeof loginFormSchema>;

export const registerFormSchema = z
  .object({
    username: usernameSchema,
    email: emailSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
export type RegisterFormValues = z.infer<typeof registerFormSchema>;

export const forgotPasswordFormSchema = z.object({
  email: emailSchema,
});
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;

export const resetPasswordFormSchema = z
  .object({
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
export type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;

export const emailCaptureFormSchema = z.object({
  email: emailSchema,
});
export type EmailCaptureFormValues = z.infer<typeof emailCaptureFormSchema>;

export const chatMessageFormSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(2000, "Message is too long"),
});
export type ChatMessageFormValues = z.infer<typeof chatMessageFormSchema>;
