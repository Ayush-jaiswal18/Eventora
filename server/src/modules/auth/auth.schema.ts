import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .pipe(z.email())
  .transform((email) => email.toLowerCase());

export const signupSchema = z.object({
  body: z.strictObject({
    name: z.string().trim().min(1, "Name is required"),
    email: emailSchema,
    password: z.string().min(8, "Password must be at least 8 characters"),
  }),
});

export const signinSchema = z.object({
  body: z.strictObject({
    email: emailSchema,
    password: z.string().min(1, "Password is required"),
  }),
});

export type SignupInput = z.output<typeof signupSchema>["body"];
export type SigninInput = z.output<typeof signinSchema>["body"];
