import { supabase } from "../utils/supabase";
import type { DashboardResponse, Reminder } from "../types/reminder";

export async function fetchDashboard(): Promise<DashboardResponse> {
  const nowIso = new Date().toISOString();
  const yesterdayIso = new Date(Date.now() - 86_400_000).toISOString();
  const todayDate = nowIso.slice(0, 10);

  const [appsRes, actRes, remRes] = await Promise.all([
    supabase
      .from("applications")
      .select(
        "id, job_title, current_status, applied_date, expected_response_date, updated_at, companies(name), folders(name)"
      )
      .order("updated_at", { ascending: false }),
    supabase
      .from("activities")
      .select(
        "id, application_id, activity_type, title, scheduled_at, applications(job_title, companies(name))"
      )
      .eq("is_completed", false)
      .gte("scheduled_at", yesterdayIso)
      .order("scheduled_at", { ascending: true })
      .limit(8),
    supabase
      .from("reminders")
      .select(
        "id, application_id, activity_id, title, remind_at, status, completed_at, created_at, applications(job_title, companies(name))"
      )
      .eq("status", "pending")
      .lte("remind_at", nowIso)
      .order("remind_at", { ascending: true }),
  ]);

  if (appsRes.error) throw new Error(appsRes.error.message || "Failed to load dashboard.");
  if (actRes.error) throw new Error(actRes.error.message || "Failed to load activities.");
  if (remRes.error) throw new Error(remRes.error.message || "Failed to load reminders.");

  const status_counts: Record<string, number> = {
    saved: 0,
    applied: 0,
    assessment: 0,
    interview: 0,
    offer: 0,
    rejected: 0,
    withdrawn: 0,
    on_hold: 0,
  };

  const apps = appsRes.data ?? [];
  for (const a of apps) {
    const st = a.current_status as string;
    status_counts[st] = (status_counts[st] ?? 0) + 1;
  }

  const activeStatuses = new Set(["applied", "assessment", "interview", "on_hold"]);
  const needs_attention = apps
    .filter(
      (a) =>
        a.expected_response_date &&
        (a.expected_response_date as string) < todayDate &&
        activeStatuses.has(a.current_status as string)
    )
    .sort((a, b) =>
      String(a.expected_response_date).localeCompare(String(b.expected_response_date))
    )
    .slice(0, 8)
    .map((a) => {
      const comp = a.companies as unknown as { name?: string } | null;
      return {
        id: Number(a.id),
        job_title: a.job_title as string,
        current_status: a.current_status as string,
        expected_response_date: a.expected_response_date as string,
        company_name: comp?.name ?? "Unknown",
      };
    });

  const recent_applications = apps.slice(0, 5).map((a) => {
    const comp = a.companies as unknown as { name?: string } | null;
    const fld = a.folders as unknown as { name?: string } | null;
    return {
      id: Number(a.id),
      job_title: a.job_title as string,
      current_status: a.current_status as string,
      applied_date: a.applied_date as string,
      updated_at: a.updated_at as string,
      company_name: comp?.name ?? "Unknown",
      folder_name: fld?.name ?? null,
    };
  });

  const upcoming_activities = (actRes.data ?? []).map((act) => {
    const app = act.applications as unknown as {
      job_title?: string;
      companies?: { name?: string } | null;
    } | null;
    return {
      id: Number(act.id),
      application_id: Number(act.application_id),
      activity_type: act.activity_type as string,
      title: act.title as string,
      scheduled_at: act.scheduled_at as string,
      job_title: app?.job_title ?? "Unknown",
      company_name: app?.companies?.name ?? "Unknown",
    };
  });

  const due_reminders: Reminder[] = (remRes.data ?? []).map((r) => {
    const app = r.applications as unknown as {
      job_title?: string;
      companies?: { name?: string } | null;
    } | null;
    return {
      id: Number(r.id),
      application_id: Number(r.application_id),
      activity_id: r.activity_id !== null ? Number(r.activity_id) : null,
      title: r.title as string,
      remind_at: r.remind_at as string,
      status: r.status as Reminder["status"],
      completed_at: (r.completed_at as string | null) ?? null,
      created_at: r.created_at as string,
      job_title: app?.job_title ?? "Unknown",
      company_name: app?.companies?.name ?? "Unknown",
    };
  });

  return {
    total_applications: apps.length,
    status_counts,
    upcoming_activities,
    due_reminders,
    needs_attention,
    recent_applications,
  };
}
