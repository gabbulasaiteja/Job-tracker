import type { Reminder, ReminderStatus } from "../types/reminder";

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error ?? fallback;
  } catch {
    return fallback;
  }
}

export async function fetchReminders(options?: {
  status?: ReminderStatus;
  due?: boolean;
}): Promise<Reminder[]> {
  const params = new URLSearchParams();
  if (options?.status) params.set("status", options.status);
  if (options?.due) params.set("due", "true");
  const qs = params.toString();
  const res = await fetch(`/api/reminders${qs ? `?${qs}` : ""}`);
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load reminders."));
  }
  return res.json() as Promise<Reminder[]>;
}

export async function createReminder(input: {
  application_id: number;
  activity_id?: number | null;
  title: string;
  remind_at: string;
}): Promise<Reminder> {
  const res = await fetch("/api/reminders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to create reminder."));
  }
  return res.json() as Promise<Reminder>;
}

export async function updateReminderStatus(
  id: number,
  status: ReminderStatus
): Promise<Reminder> {
  const res = await fetch(`/api/reminders/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to update reminder."));
  }
  return res.json() as Promise<Reminder>;
}

export async function deleteReminder(id: number): Promise<void> {
  const res = await fetch(`/api/reminders/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to delete reminder."));
  }
}
