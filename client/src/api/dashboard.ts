import type { DashboardResponse } from "../types/reminder";

export async function fetchDashboard(): Promise<DashboardResponse> {
  const res = await fetch("/api/dashboard");
  if (!res.ok) {
    throw new Error("Failed to load dashboard.");
  }
  return res.json() as Promise<DashboardResponse>;
}
