import { supabase } from "../utils/supabase";
import type { Activity } from "../types/activity";
import type {
  Application,
  ApplicationDetailResponse,
  ApplicationInput,
  ApplicationStatus,
  ApplicationType,
  StatusHistoryEntry,
} from "../types/application";

export interface ApplicationFilterParams {
  q?: string;
  status?: string;
  folder_id?: string;
  application_type?: string;
  sort?: "applied_date" | "updated_at" | "expected_response_date";
}

function normalizeOptional(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function mapApplicationRow(row: Record<string, unknown>): Application {
  const comp = row.companies as { name?: string } | null;
  const fld = row.folders as { name?: string } | null;
  return {
    id: Number(row.id),
    company_id: Number(row.company_id),
    company_name: comp?.name ?? "Unknown",
    folder_id: row.folder_id !== null && row.folder_id !== undefined ? Number(row.folder_id) : null,
    folder_name: fld?.name ?? null,
    job_title: row.job_title as string,
    job_url: (row.job_url as string | null) ?? null,
    application_type: row.application_type as ApplicationType,
    current_status: row.current_status as ApplicationStatus,
    applied_date: row.applied_date as string,
    expected_response_date: (row.expected_response_date as string | null) ?? null,
    actual_response_date: (row.actual_response_date as string | null) ?? null,
    job_reference_id: (row.job_reference_id as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

export async function fetchApplications(
  filters?: ApplicationFilterParams
): Promise<Application[]> {
  let query = supabase
    .from("applications")
    .select("*, companies(name), folders(name)");

  if (filters?.status) {
    query = query.eq("current_status", filters.status);
  }
  if (filters?.application_type) {
    query = query.eq("application_type", filters.application_type);
  }
  if (filters?.folder_id === "none") {
    query = query.is("folder_id", null);
  } else if (filters?.folder_id) {
    query = query.eq("folder_id", Number(filters.folder_id));
  }

  if (filters?.sort === "updated_at") {
    query = query.order("updated_at", { ascending: false });
  } else if (filters?.sort === "expected_response_date") {
    query = query.order("expected_response_date", { ascending: true, nullsFirst: false });
  } else {
    query = query.order("applied_date", { ascending: false }).order("id", { ascending: false });
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || "Failed to load applications.");
  }

  let list = (data ?? []).map((r) => mapApplicationRow(r as Record<string, unknown>));

  if (filters?.q) {
    const q = filters.q.toLowerCase();
    list = list.filter(
      (a) =>
        a.company_name.toLowerCase().includes(q) ||
        a.job_title.toLowerCase().includes(q)
    );
  }

  return list;
}

export async function fetchApplicationDetail(id: number): Promise<ApplicationDetailResponse> {
  const [appRes, histRes, actRes] = await Promise.all([
    supabase
      .from("applications")
      .select("*, companies(name, website, industry), folders(name)")
      .eq("id", id)
      .single(),
    supabase
      .from("status_history")
      .select("*")
      .eq("application_id", id)
      .order("changed_at", { ascending: false })
      .order("id", { ascending: false }),
    supabase
      .from("activities")
      .select("*, interview_details(*), assessment_details(*)")
      .eq("application_id", id)
      .order("scheduled_at", { ascending: true })
      .order("id", { ascending: true }),
  ]);

  if (appRes.error || !appRes.data) {
    throw new Error(appRes.error?.message || "Application not found.");
  }
  if (histRes.error) {
    throw new Error(histRes.error.message || "Failed to load status history.");
  }
  if (actRes.error) {
    throw new Error(actRes.error.message || "Failed to load activities.");
  }

  const row = appRes.data as Record<string, unknown>;
  const comp = row.companies as { name?: string; website?: string; industry?: string } | null;

  const application = {
    ...mapApplicationRow(row),
    company_website: comp?.website ?? null,
    company_industry: comp?.industry ?? null,
  };

  const status_history: StatusHistoryEntry[] = (histRes.data ?? []).map((h) => ({
    id: Number(h.id),
    old_status: (h.old_status as ApplicationStatus | null) ?? null,
    new_status: h.new_status as ApplicationStatus,
    changed_at: h.changed_at as string,
    note: (h.note as string | null) ?? null,
  }));

  const activities: Activity[] = (actRes.data ?? []).map((a) => {
    const iv = Array.isArray(a.interview_details)
      ? a.interview_details[0]
      : a.interview_details;
    const asmt = Array.isArray(a.assessment_details)
      ? a.assessment_details[0]
      : a.assessment_details;

    return {
      id: Number(a.id),
      application_id: Number(a.application_id),
      activity_type: a.activity_type as Activity["activity_type"],
      title: a.title as string,
      description: (a.description as string | null) ?? null,
      scheduled_at: a.scheduled_at as string,
      is_completed: Boolean(a.is_completed),
      completed_at: (a.completed_at as string | null) ?? null,
      result_notes: (a.result_notes as string | null) ?? null,
      interviewer_name: (iv?.interviewer_name as string | null) ?? null,
      round_number: iv?.round_number ? Number(iv.round_number) : null,
      meeting_link: (iv?.meeting_link as string | null) ?? null,
      platform: (asmt?.platform as string | null) ?? null,
      duration_minutes: asmt?.duration_minutes ? Number(asmt.duration_minutes) : null,
      instructions_link: (asmt?.instructions_link as string | null) ?? null,
    };
  });

  return { application, status_history, activities };
}

export async function createApplication(input: ApplicationInput): Promise<Application> {
  const { data, error } = await supabase
    .from("applications")
    .insert({
      company_id: input.company_id,
      folder_id: input.folder_id ?? null,
      job_title: input.job_title.trim(),
      job_url: normalizeOptional(input.job_url),
      application_type: input.application_type,
      current_status: input.current_status,
      applied_date: input.applied_date || new Date().toISOString().slice(0, 10),
      expected_response_date: normalizeOptional(input.expected_response_date),
      actual_response_date: normalizeOptional(input.actual_response_date),
      job_reference_id: normalizeOptional(input.job_reference_id),
      notes: normalizeOptional(input.notes),
    })
    .select("*, companies(name), folders(name)")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create application.");
  }

  await supabase.from("status_history").insert({
    application_id: data.id,
    old_status: null,
    new_status: data.current_status,
    note: normalizeOptional(input.status_note) ?? "Initial application recorded",
  });

  return mapApplicationRow(data as Record<string, unknown>);
}

export async function updateApplication(
  id: number,
  input: ApplicationInput
): Promise<Application> {
  const { data: existing, error: fetchErr } = await supabase
    .from("applications")
    .select("current_status")
    .eq("id", id)
    .single();

  if (fetchErr || !existing) {
    throw new Error("Application not found.");
  }

  const oldStatus = existing.current_status as string;

  const { data, error } = await supabase
    .from("applications")
    .update({
      company_id: input.company_id,
      folder_id: input.folder_id ?? null,
      job_title: input.job_title.trim(),
      job_url: normalizeOptional(input.job_url),
      application_type: input.application_type,
      current_status: input.current_status,
      applied_date: input.applied_date || undefined,
      expected_response_date: normalizeOptional(input.expected_response_date),
      actual_response_date: normalizeOptional(input.actual_response_date),
      job_reference_id: normalizeOptional(input.job_reference_id),
      notes: normalizeOptional(input.notes),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*, companies(name), folders(name)")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to update application.");
  }

  if (oldStatus !== input.current_status) {
    await supabase.from("status_history").insert({
      application_id: id,
      old_status: oldStatus,
      new_status: input.current_status,
      note: normalizeOptional(input.status_note),
    });
  }

  return mapApplicationRow(data as Record<string, unknown>);
}

export async function deleteApplication(id: number): Promise<void> {
  const { error } = await supabase.from("applications").delete().eq("id", id);
  if (error) {
    throw new Error(error.message || "Failed to delete application.");
  }
}

export async function updateApplicationStatus(
  id: number,
  new_status: string,
  note?: string
): Promise<void> {
  const { data: existing, error: fetchErr } = await supabase
    .from("applications")
    .select("current_status")
    .eq("id", id)
    .single();

  if (fetchErr || !existing) {
    throw new Error("Application not found.");
  }

  const oldStatus = existing.current_status as string;
  if (oldStatus === new_status) {
    throw new Error(`Application is already in "${new_status}" status.`);
  }

  const { error: updErr } = await supabase
    .from("applications")
    .update({
      current_status: new_status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (updErr) {
    throw new Error(updErr.message || "Failed to update status.");
  }

  const { error: histErr } = await supabase.from("status_history").insert({
    application_id: id,
    old_status: oldStatus,
    new_status,
    note: normalizeOptional(note),
  });

  if (histErr) {
    throw new Error(histErr.message || "Failed to record status history.");
  }
}
