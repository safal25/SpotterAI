import { profileSchema, type Profile } from "@/lib/profile";

export const profile = (over: Partial<Profile> = {}): Profile =>
  profileSchema.parse({
    age: 28,
    heightCm: 172,
    weightKg: 70,
    goal: "muscle",
    experience: "beginner",
    equipment: "gym",
    injuries: [],
    daysPerWeek: 3,
    hoursPerDay: 1,
    diet: "veg",
    ...over,
  });
