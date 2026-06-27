import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type Role = "ADMIN" | "TUTOR" | "PARENT";

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [profileRes, rolesRes, tutorRes] = await Promise.all([
      supabase.from("profiles").select("id, email, full_name").eq("id", userId).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("tutor_profiles").select("id, status").eq("user_id", userId).maybeSingle(),
    ]);
    const roles = (rolesRes.data ?? []).map((r) => r.role as Role);
    return {
      userId,
      profile: profileRes.data,
      roles,
      isAdmin: roles.includes("ADMIN"),
      isTutor: roles.includes("TUTOR"),
      isParent: roles.includes("PARENT"),
      tutorProfile: tutorRes.data,
    };
  });

const TutorProfileInput = z.object({
  headline: z.string().trim().min(3).max(120),
  bio: z.string().trim().min(20).max(2000),
  subjects: z.array(z.string().trim().min(1).max(40)).min(1).max(20),
  locations: z.array(z.string().trim().min(1).max(60)).min(1).max(10),
  availability: z.array(z.string().trim().max(40)).max(20).default([]),
  hourly_rate: z.number().min(0).max(1000),
});

/** Becomes a TUTOR (PENDING admin approval) and creates/updates the tutor profile. */
export const upsertTutorProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => TutorProfileInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const existing = await supabase.from("tutor_profiles").select("id, status").eq("user_id", userId).maybeSingle();
    if (existing.data) {
      const { error } = await supabase
        .from("tutor_profiles")
        .update({ ...data })
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase
        .from("tutor_profiles")
        .insert({ user_id: userId, ...data, status: "PENDING" });
      if (error) throw new Error(error.message);
    }
    // Grant TUTOR role (idempotent)
    await supabase.from("user_roles").upsert(
      { user_id: userId, role: "TUTOR" },
      { onConflict: "user_id,role", ignoreDuplicates: true },
    );
    return { ok: true };
  });
