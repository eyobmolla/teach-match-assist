import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const StudentInput = z.object({
  student_name: z.string().trim().min(1).max(80),
  grade_level: z.string().trim().max(40).default(""),
  location: z.string().trim().max(80).default(""),
  subjects_needed: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
});

export const listMyStudents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("student_profiles")
      .select("id, student_name, grade_level, location, subjects_needed, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => StudentInput.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("student_profiles")
      .insert({ ...data, parent_id: context.userId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
