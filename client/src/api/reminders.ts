import { supabase } from "../utils/supabase";
import type { Reminder, ReminderStatus } from "../types/reminder";

function mapReminder(row: Record<string, unknown>): Reminder {
  const app = row.applications as {
    job_title?: string;
    companies?: { name?: string } | null;
  } | null;
  const act = row.activities as { title?: string } | null;

  return {
    id: Number(row.id),
    application_id: Number(row.application_id),
    activity_id: row.activity_id !== null && row.activity_id !== undefined ? Number(row.activity_id) : null,
    title: row.title as string,
    remind_at: row.remind_at as string,
    status: row.status as ReminderStatus,
    completed_at: (row.completed_at as string | null) ?? null,
    created_at: row.created_at as string,
    job_title: app?.job_title ?? "Unknown role",
    company_name: app?.companies?.name ?? "Unknown company",
    activity_title: act?.title ?? null,
  };
}

export async function fetchReminders(options?: {
  status?: ReminderStatus;
  due?: boolean;
}): Promise<Reminder[]> {
  let query = supabase
    .from("reminders")
    .select("*, applications(job_title, companies(name)), activities(title)")
    .order("remind_at", { ascending: true })
    .order("id", { ascending: true });

  if (options?.status) {
    query = query.eq("status", options.status);
  }
  if (options?.due) {
    query = query.lte("remind_at", new Date().toISOString());
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || "Failed to load reminders.");
  }

  return (data ?? []).map((r) => mapReminder(r as Record<string, unknown>));
}

export async function createReminder(input: {
  application_id: number;
  activity_id?: number | null;
  title: string;
  remind_at: string;
}): Promise<Reminder> {
  const { data, error } = await supabase
    .from("reminders")
    .insert({
      application_id: input.application_id,
      activity_id: input.activity_id ?? null,
      title: input.title.trim(),
      remind_at: input.remind_at,
    })
    .select("*, applications(job_title, companies(name)), activities(title)")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create reminder.");
  }

  return mapReminder(data as Record<string, unknown>);
}

export async function updateReminderStatus(
  id: number,
  status: ReminderStatus
): Promise<Reminder> {
  const { data, error } = await supabase
    .from("reminders")
    .update({
      status,
      completed_at: status === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", id)
    .select("*, applications(job_title, companies(name)), activities(title)")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to update reminder.");
  }

  return mapReminder(data as Record<string, unknown>);
}

export async function deleteReminder(id: number): Promise<void> {
  const { error } = await supabase.from("reminders").delete().eq("id", id);
  if (error) {
    throw new Error(error.message || "Failed to delete reminder.");
  }
}
