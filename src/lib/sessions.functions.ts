import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type SessionRow = {
  id: string;
  tutor_id: string;
  student_id: string;
  date_time: string;
  duration_minutes: number;
  status: "SCHEDULED" | "COMPLETED" | "CANCELLED";
  billing_status: "UNPAID" | "PAID";
  hourly_rate_snapshot: number;
  notes: string;
  tutor_name: string;
  student_name: string;
};

/** All sessions visible to the current user (RLS scopes per role). */
export const listMySessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SessionRow[]> => {
    const { data, error } = await context.supabase
      .from("sessions")
      .select(
        `id, tutor_id, student_id, date_time, duration_minutes, status, billing_status,
         hourly_rate_snapshot, notes,
         tutor_profiles:tutor_id ( profiles:user_id ( full_name ) ),
         student_profiles:student_id ( student_name )`,
      )
      .order("date_time", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: any) => ({
      id: r.id,
      tutor_id: r.tutor_id,
      student_id: r.student_id,
      date_time: r.date_time,
      duration_minutes: r.duration_minutes,
      status: r.status,
      billing_status: r.billing_status,
      hourly_rate_snapshot: Number(r.hourly_rate_snapshot ?? 0),
      notes: r.notes ?? "",
      tutor_name: r.tutor_profiles?.profiles?.full_name ?? "Tutor",
      student_name: r.student_profiles?.student_name ?? "Student",
    }));
  });

const RequestSessionInput = z.object({
  tutor_id: z.string().uuid(),
  student_id: z.string().uuid(),
  date_time: z.string().min(10),
  duration_minutes: z.number().int().min(15).max(480).default(60),
  notes: z.string().trim().max(500).default(""),
});

/** Parent requests a session with a specific tutor for one of their students. */
export const requestSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RequestSessionInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    // Snapshot tutor rate at time of booking
    const t = await supabase
      .from("tutor_profiles")
      .select("hourly_rate, status")
      .eq("id", data.tutor_id)
      .maybeSingle();
    if (!t.data) throw new Error("Tutor not found");
    if (t.data.status !== "APPROVED") throw new Error("Tutor is not accepting bookings yet");

    const { error } = await supabase.from("sessions").insert({
      tutor_id: data.tutor_id,
      student_id: data.student_id,
      date_time: new Date(data.date_time).toISOString(),
      duration_minutes: data.duration_minutes,
      notes: data.notes,
      hourly_rate_snapshot: t.data.hourly_rate,
      status: "SCHEDULED",
      billing_status: "UNPAID",
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Tutor marks a session COMPLETED — flags it for payment processing. */
export const completeSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ session_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("sessions")
      .update({ status: "COMPLETED" })
      .eq("id", data.session_id)
      .eq("status", "SCHEDULED");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const cancelSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ session_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("sessions")
      .update({ status: "CANCELLED" })
      .eq("id", data.session_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Payout summary for the current tutor: unpaid completed sessions this month. */
export const getMyTutorPayout = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const tp = await supabase.from("tutor_profiles").select("id").eq("user_id", userId).maybeSingle();
    if (!tp.data) return { pending: 0, paid_this_month: 0, total_sessions: 0 };
    const start = new Date();
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    const { data } = await supabase
      .from("sessions")
      .select("duration_minutes, hourly_rate_snapshot, billing_status, status, date_time")
      .eq("tutor_id", tp.data.id)
      .eq("status", "COMPLETED")
      .gte("date_time", start.toISOString());

    let pending = 0;
    let paid = 0;
    let count = 0;
    for (const s of data ?? []) {
      const amt = (Number(s.hourly_rate_snapshot ?? 0) * Number(s.duration_minutes ?? 0)) / 60;
      count++;
      if (s.billing_status === "PAID") paid += amt;
      else pending += amt;
    }
    return { pending, paid_this_month: paid, total_sessions: count };
  });
