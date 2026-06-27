import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

/** Public Supabase client (anon key, no session) — for SSR public reads. */
function publicClient() {
  return createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

const ListInput = z
  .object({
    subject: z.string().trim().max(80).optional().default(""),
    location: z.string().trim().max(80).optional().default(""),
    maxRate: z.number().int().min(0).max(10000).optional(),
  })
  .partial();

export type PublicTutor = {
  id: string;
  headline: string;
  bio: string;
  subjects: string[];
  locations: string[];
  availability: string[];
  hourly_rate: number;
  full_name: string;
};

/** SSR-safe public list of APPROVED tutors with simple matching filters. */
export const listPublicTutors = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => ListInput.parse(d ?? {}))
  .handler(async ({ data }): Promise<PublicTutor[]> => {
    const sb = publicClient();
    let q = sb
      .from("tutor_profiles")
      .select("id, headline, bio, subjects, locations, availability, hourly_rate, user_id, profiles!inner(full_name)")
      .eq("status", "APPROVED")
      .order("hourly_rate", { ascending: true })
      .limit(60);

    if (data.subject) q = q.contains("subjects", [data.subject]);
    if (data.location) q = q.contains("locations", [data.location]);
    if (typeof data.maxRate === "number") q = q.lte("hourly_rate", data.maxRate);

    const { data: rows, error } = await q;
    if (error) {
      console.error("[listPublicTutors]", error);
      return [];
    }
    return (rows ?? []).map((r) => ({
      id: r.id,
      headline: r.headline ?? "",
      bio: r.bio ?? "",
      subjects: r.subjects ?? [],
      locations: r.locations ?? [],
      availability: r.availability ?? [],
      hourly_rate: Number(r.hourly_rate ?? 0),
      // @ts-expect-error embedded relation
      full_name: r.profiles?.full_name ?? "Tutor",
    }));
  });

export const getPublicTutor = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<PublicTutor | null> => {
    const sb = publicClient();
    const { data: row, error } = await sb
      .from("tutor_profiles")
      .select("id, headline, bio, subjects, locations, availability, hourly_rate, profiles!inner(full_name)")
      .eq("status", "APPROVED")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !row) return null;
    return {
      id: row.id,
      headline: row.headline ?? "",
      bio: row.bio ?? "",
      subjects: row.subjects ?? [],
      locations: row.locations ?? [],
      availability: row.availability ?? [],
      hourly_rate: Number(row.hourly_rate ?? 0),
      // @ts-expect-error embedded
      full_name: row.profiles?.full_name ?? "Tutor",
    };
  });

/** Distinct subjects/locations for filter dropdowns. */
export const getDirectoryFacets = createServerFn({ method: "GET" }).handler(async () => {
  const sb = publicClient();
  const { data } = await sb
    .from("tutor_profiles")
    .select("subjects, locations")
    .eq("status", "APPROVED")
    .limit(500);
  const subjects = new Set<string>();
  const locations = new Set<string>();
  for (const r of data ?? []) {
    (r.subjects ?? []).forEach((s: string) => subjects.add(s));
    (r.locations ?? []).forEach((l: string) => locations.add(l));
  }
  return { subjects: Array.from(subjects).sort(), locations: Array.from(locations).sort() };
});
