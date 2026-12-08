import { z } from "zod";

// Same rule as the database trigger: birth date must be 18+ years ago (UTC).
export function isAdult(birthDate: string, now = new Date()): boolean {
  const dob = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(dob.getTime())) return false;
  const cutoff = new Date(
    Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate())
  );
  return dob <= cutoff;
}

export const signupSchema = z.object({
  email: z.email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters."),
  displayName: z.string().trim().min(2, "At least 2 characters.").max(24, "Max 24 characters."),
  birthDate: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date.")
    .refine((v) => isAdult(v), "You must be 18 or older to get in."),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email."),
  password: z.string().min(1, "Enter your password."),
});
