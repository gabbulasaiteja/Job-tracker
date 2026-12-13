import type { Activity, ActivityInput } from "../types/activity";

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error ?? fallback;
  } catch {
    return fallback;
  }
}

export async function createActivity(input: ActivityInput): Promise<Activity> {
  const res = await fetch("/api/activities", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to create activity."));
  }
  return res.json() as Promise<Activity>;
}

export async function toggleActivityCompletion(
  id: number,
  is_completed: boolean,
  result_notes?: string
): Promise<Activity> {
  const res = await fetch(`/api/activities/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ is_completed, result_notes }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to update activity."));
  }
  return res.json() as Promise<Activity>;
}

export async function deleteActivity(id: number): Promise<void> {
  const res = await fetch(`/api/activities/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to delete activity."));
  }
}
