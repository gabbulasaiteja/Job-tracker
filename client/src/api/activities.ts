import { supabase } from "../utils/supabase";
import type { Activity, ActivityInput } from "../types/activity";

function normalizeOptional(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const INTERVIEW_TYPES = new Set([
  "technical_interview",
  "hr_interview",
  "managerial_interview",
]);

export async function createActivity(input: ActivityInput): Promise<Activity> {
  const { data, error } = await supabase
    .from("activities")
    .insert({
      application_id: input.application_id,
      activity_type: input.activity_type,
      title: input.title.trim(),
      description: normalizeOptional(input.description),
      scheduled_at: input.scheduled_at,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create activity.");
  }

  const activityId = Number(data.id);

  if (
    INTERVIEW_TYPES.has(input.activity_type) &&
    (input.interviewer_name || input.round_number || input.meeting_link)
  ) {
    await supabase.from("interview_details").insert({
      activity_id: activityId,
      interviewer_name: normalizeOptional(input.interviewer_name),
      round_number: input.round_number ?? null,
      meeting_link: normalizeOptional(input.meeting_link),
    });
  }

  if (
    input.activity_type === "online_assessment" &&
    (input.platform || input.duration_minutes || input.instructions_link)
  ) {
    await supabase.from("assessment_details").insert({
      activity_id: activityId,
      platform: normalizeOptional(input.platform),
      duration_minutes: input.duration_minutes ?? null,
      instructions_link: normalizeOptional(input.instructions_link),
    });
  }

  return {
    id: activityId,
    application_id: Number(data.application_id),
    activity_type: data.activity_type as Activity["activity_type"],
    title: data.title as string,
    description: (data.description as string | null) ?? null,
    scheduled_at: data.scheduled_at as string,
    is_completed: Boolean(data.is_completed),
    completed_at: (data.completed_at as string | null) ?? null,
    result_notes: (data.result_notes as string | null) ?? null,
    interviewer_name: normalizeOptional(input.interviewer_name),
    round_number: input.round_number ?? null,
    meeting_link: normalizeOptional(input.meeting_link),
    platform: normalizeOptional(input.platform),
    duration_minutes: input.duration_minutes ?? null,
    instructions_link: normalizeOptional(input.instructions_link),
  };
}

export async function toggleActivityCompletion(
  id: number,
  is_completed: boolean,
  result_notes?: string
): Promise<Activity> {
  const { data, error } = await supabase
    .from("activities")
    .update({
      is_completed,
      completed_at: is_completed ? new Date().toISOString() : null,
      ...(result_notes !== undefined ? { result_notes: normalizeOptional(result_notes) } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*, interview_details(*), assessment_details(*)")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to update activity.");
  }

  const iv = Array.isArray(data.interview_details)
    ? data.interview_details[0]
    : data.interview_details;
  const asmt = Array.isArray(data.assessment_details)
    ? data.assessment_details[0]
    : data.assessment_details;

  return {
    id: Number(data.id),
    application_id: Number(data.application_id),
    activity_type: data.activity_type as Activity["activity_type"],
    title: data.title as string,
    description: (data.description as string | null) ?? null,
    scheduled_at: data.scheduled_at as string,
    is_completed: Boolean(data.is_completed),
    completed_at: (data.completed_at as string | null) ?? null,
    result_notes: (data.result_notes as string | null) ?? null,
    interviewer_name: (iv?.interviewer_name as string | null) ?? null,
    round_number: iv?.round_number ? Number(iv.round_number) : null,
    meeting_link: (iv?.meeting_link as string | null) ?? null,
    platform: (asmt?.platform as string | null) ?? null,
    duration_minutes: asmt?.duration_minutes ? Number(asmt.duration_minutes) : null,
    instructions_link: (asmt?.instructions_link as string | null) ?? null,
  };
}

export async function deleteActivity(id: number): Promise<void> {
  const { error } = await supabase.from("activities").delete().eq("id", id);
  if (error) {
    throw new Error(error.message || "Failed to delete activity.");
  }
}
