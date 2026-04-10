import { z } from "zod";

export const UserSchema = z.object({
  id: z.string(),
  username: z.string(),
});

export const ConversationSchema = z.object({
  id: z.number(),
  title: z.string(),
  status: z.string(),
  context: z.any().optional(),
  createdAt: z.string(),
});

export const MessageSchema = z.object({
  id: z.number(),
  conversationId: z.number(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  metadata: z.any().optional(),
  createdAt: z.string(),
});

export type User = z.infer<typeof UserSchema>;
export type Conversation = z.infer<typeof ConversationSchema>;
export type Message = z.infer<typeof MessageSchema>;

export interface FormationData {
  businessName: string;
  businessType: string;
  state: string;
  address: string;
  naicsCode: string;
  email: string;
  directoryListing: string;
  bankAccount: string;
}

export interface WizardState {
  currentStep: number;
  data: Partial<FormationData>;
  completed: boolean[];
}

export interface ApiError {
  message: string;
  status: number;
}

export type DocumentField = {
  name: string;
  label: string;
  type: "text" | "textarea" | "select";
  placeholder?: string;
  required?: boolean;
  options?: string[];
};

export interface DocumentTemplate {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  proOnly: string;
  inputFields: DocumentField[];
}

export interface GeneratedDocument {
  title: string;
  content: string;
}
