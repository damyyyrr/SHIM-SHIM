import { z } from "zod";
export const coachProfileSchema = z.object({
  experience: z.enum(["new", "returning", "regular"]),
  days: z
    .array(z.number().int().min(0).max(6))
    .max(7)
    .refine((v) => new Set(v).size === v.length),
  sessionMinutes: z.number().int().min(10).max(180),
  preferences: z.string().max(1500),
  limitations: z.string().max(1500).optional(),
  tone: z.enum(["gentle", "direct", "technical"]),
});
export type CoachProfile = z.infer<typeof coachProfileSchema>;
export const defaultCoachProfile: CoachProfile = {
  experience: "new",
  days: [],
  sessionMinutes: 60,
  preferences: "",
  tone: "gentle",
};
