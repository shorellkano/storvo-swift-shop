export const PROFILE_FIELDS = [
  ["name", "Business name"], ["description", "Description"], ["email", "Business email"],
  ["phone", "Public phone"], ["whatsapp", "WhatsApp"], ["address", "Business address"],
  ["hours", "Opening hours"], ["serviceArea", "Service area"], ["instagram", "Instagram"],
  ["facebook", "Facebook"], ["tiktok", "TikTok"], ["linkedin", "LinkedIn"], ["x", "X"],
  ["youtube", "YouTube"], ["snapchat", "Snapchat"], ["color", "Brand colour"],
  ["headline", "Website headline"], ["about", "About the business"],
] as const;
export type ProfileField = typeof PROFILE_FIELDS[number][0];
export type ProfileValues = Partial<Record<ProfileField, string>>;
const aliases: Record<string, ProfileField> = Object.fromEntries(
  PROFILE_FIELDS.flatMap(([key, label]) => [[key.toLowerCase(), key], [label.toLowerCase(), key]])
) as Record<string, ProfileField>;

export function parseProfile(text: string): ProfileValues {
  if (text.length > 20000) throw new Error("Profile is too long (20,000 characters maximum).");
  const parsed: ProfileValues = {};
  for (const [i, original] of text.replace(/^\uFEFF/, "").split(/\r?\n/).entries()) {
    const line = original.trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon < 0) throw new Error("Line " + (i+1) + ": use Field: value.");
    const key = aliases[line.slice(0,colon).trim().toLowerCase()];
    if (!key || !PROFILE_FIELDS.some(([k]) => k === key)) throw new Error("Line " + (i+1) + ": unknown field. Use the template.");
    const value = line.slice(colon+1).trim();
    if (!value) continue;
    if (Object.prototype.hasOwnProperty.call(parsed,key)) throw new Error("Line " + (i+1) + ": duplicate field.");
    parsed[key] = value;
  }
  if (!Object.keys(parsed).length) throw new Error("Enter at least one business detail.");
  return parsed;
}

const socialHosts: Partial<Record<ProfileField, string[]>> = {
  instagram:["instagram.com"], facebook:["facebook.com","fb.com"], tiktok:["tiktok.com"],
  linkedin:["linkedin.com"], x:["x.com","twitter.com"], youtube:["youtube.com","youtu.be"], snapchat:["snapchat.com"],
};
export function validateProfileField(key: ProfileField, input: string): string {
  const value = input.trim();
  if (!value) return "Enter a value or deselect this field.";
  const max = key === "description" || key === "about" ? 3000 : key === "address" ? 500 : 250;
  if (value.length > max) return "Maximum " + max + " characters.";
  if (key === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Enter a valid public business email.";
  if (key === "phone" || key === "whatsapp") {
    if (!/^\+[1-9][0-9]{7,14}$/.test(value.replace(/[ ()-]/g,""))) return "Use international format, e.g. +2348012345678.";
  }
  if (key === "color" && !/^#[0-9a-fA-F]{6}$/.test(value)) return "Use a six-digit hex colour, e.g. #663399.";
  if (socialHosts[key]) {
    if (/^https:\/\//i.test(value)) {
      try {
        const link = new URL(value);
        if (link.username || link.password || link.port || !socialHosts[key]!.some(host => link.hostname === host || link.hostname.endsWith("."+host)) || link.pathname === "/") return "Enter a profile URL on the correct social network.";
      } catch { return "Enter a valid HTTPS profile URL."; }
    } else if (!/^@?[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,99}$/.test(value)) return "Enter a handle or HTTPS profile URL.";
  }
  return "";
}

export function normalizeProfile(key: ProfileField, value: string): string {
  const trimmed = value.trim();
  if (key === "phone" || key === "whatsapp") return trimmed.replace(/[ ()-]/g,"");
  return trimmed;
}
