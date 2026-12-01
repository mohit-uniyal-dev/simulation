/**
 * How a person is drawn. The game stores gender as free text; the art has three looks.
 */
export type Presentation = "female" | "male" | "nonbinary";

/** The look for a stored gender. Anything that is not clearly female or male gets the third look. */
export function presentationOf(gender: string | null | undefined): Presentation {
  const g = (gender ?? "").trim().toLowerCase();
  if (g.startsWith("f") || g.startsWith("wom") || g === "she" || g === "girl") return "female";
  if (g.startsWith("m") || g === "he" || g === "boy") return "male";
  return "nonbinary";
}

/** First names used by the story packs and name suggestions. Names written without a gender in the story are left out. */
const FEMALE = ["ananya", "kavya", "meera", "tanvi", "priya", "maa", "amma", "mummy", "maya", "noor", "ana", "elena", "asha", "diya", "isha", "sara", "nina", "lila"];
const MALE = ["aarav", "rohan", "kabir", "vikram", "raghav", "daniel", "victor", "leo", "appa", "papa", "arjun", "dev", "omar", "tom", "marco", "nikhil", "ben", "noah"];

/** The look for someone known only by name. People the story never genders (Kiran, Sam) get the third look. */
export function presentationForName(name: string): Presentation {
  const first = name.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  if (FEMALE.includes(first)) return "female";
  if (MALE.includes(first)) return "male";
  return "nonbinary";
}

/** The gender to store for a ready-made character with this name. */
export function genderForName(name: string): string {
  return { female: "Female", male: "Male", nonbinary: "Non-binary" }[presentationForName(name)];
}
