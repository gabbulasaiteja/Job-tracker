import type {
  Application,
  ApplicationDetailResponse,
  ApplicationInput,
} from "../types/application";

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error ?? fallback;
  } catch {
    return fallback;
  }
}

export interface ApplicationFilterParams {
  q?: string;
  status?: string;
  folder_id?: string;
  application_type?: string;
  sort?: "applied_date" | "updated_at" | "expected_response_date";
}

export async function fetchApplications(
  filters?: ApplicationFilterParams
): Promise<Application[]> {
  const params = new URLSearchParams();
  if (filters?.q) params.set("q", filters.q);
  if (filters?.status) params.set("status", filters.status);
  if (filters?.folder_id) params.set("folder_id", filters.folder_id);
  if (filters?.application_type) params.set("application_type", filters.application_type);
  if (filters?.sort) params.set("sort", filters.sort);
  const qs = params.toString();

  const res = await fetch(`/api/applications${qs ? `?${qs}` : ""}`);
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load applications."));
  }
  return res.json() as Promise<Application[]>;
}

export async function fetchApplicationDetail(id: number): Promise<ApplicationDetailResponse> {
  const res = await fetch(`/api/applications/${id}`);
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load application details."));
  }
  return res.json() as Promise<ApplicationDetailResponse>;
}

export async function createApplication(input: ApplicationInput): Promise<Application> {
  const res = await fetch("/api/applications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to create application."));
  }
  return res.json() as Promise<Application>;
}

export async function updateApplication(
  id: number,
  input: ApplicationInput
): Promise<Application> {
  const res = await fetch(`/api/applications/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to update application."));
  }
  return res.json() as Promise<Application>;
}

export async function deleteApplication(id: number): Promise<void> {
  const res = await fetch(`/api/applications/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to delete application."));
  }
}

export async function updateApplicationStatus(
  id: number,
  new_status: string,
  note?: string
): Promise<void> {
  const res = await fetch(`/api/applications/${id}/status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ new_status, note }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to update status."));
  }
}
