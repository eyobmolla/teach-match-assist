import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function ensureAdmin(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "ADMIN" });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin only");
}

export const getAdminMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context);
    const sb = context.supabase;
    const [tutors, pending, sessions, completed] = await Promise.all([
      sb.from("tutor_profiles").select("id", { count: "exact", head: true }).eq("status", "APPROVED"),
      sb.from("tutor_profiles").select("id", { count: "exact", head: true }).eq("status", "PENDING"),
      sb.from("sessions").select("id", { count: "exact", head: true }),
      sb
        .from("sessions")
        .select("duration_minutes, hourly_rate_snapshot")
        .eq("status", "COMPLETED"),
    ]);
    const revenue = (completed.data ?? []).reduce(
      (acc: number, r: any) => acc + (Number(r.hourly_rate_snapshot) * Number(r.duration_minutes)) / 60,
      0,
    );
    return {
      approvedTutors: tutors.count ?? 0,
      pendingTutors: pending.count ?? 0,
      totalSessions: sessions.count ?? 0,
      completedRevenue: revenue,
    };
  });

export const listPendingTutors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context);
    const { data, error } = await context.supabase
      .from("tutor_profiles")
      .select("id, user_id, headline, subjects, locations, hourly_rate, created_at, profiles!inner(full_name, email)")
      .eq("status", "PENDING")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: any) => ({
      id: r.id,
      headline: r.headline,
      subjects: r.subjects,
      locations: r.locations,
      hourly_rate: Number(r.hourly_rate),
      created_at: r.created_at,
      full_name: r.profiles?.full_name ?? "",
      email: r.profiles?.email ?? "",
    }));
  });

export const approveTutor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ tutor_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { error } = await context.supabase
      .from("tutor_profiles")
      .update({ status: "APPROVED" })
      .eq("id", data.tutor_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Mark a completed session as PAID (after agency payout). */
export const markSessionPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ session_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { error } = await context.supabase
      .from("sessions")
      .update({ billing_status: "PAID" })
      .eq("id", data.session_id)
      .eq("status", "COMPLETED");
    if (error) throw new Error(error.message);
    return { ok: true };
  });
