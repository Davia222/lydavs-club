import { z } from "zod";
import { CLUB_IDS } from "@/shared/clubs";

export const INTERESTS = [
  "Afrobeats", "Amapiano", "Hip-hop", "Dancehall", "R&B", "House", "K-pop", "Latin",
  "Rock", "Gaming", "Fashion", "Anime", "Sports", "Travel", "Food", "Movies",
] as const;

export const COUNTRIES = [
  "Nigeria", "Ghana", "Kenya", "South Africa", "United Kingdom", "United States",
  "Canada", "Germany", "France", "Greece", "South Korea", "Brazil", "Other",
] as const;

export const onboardingSchema = z.object({
  interests: z.array(z.enum(INTERESTS)).min(1).max(10),
  country: z.enum(COUNTRIES),
  club: z.enum(CLUB_IDS),
  character: z.enum(["ricky", "suzy"]),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
