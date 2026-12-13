import type { Activity } from "./activity";

export type ApplicationType =
  | "internship"
  | "full_time"
  | "part_time"
  | "contract"
  | "other";

export type ApplicationStatus =
  | "saved"
  | "applied"
  | "assessment"
  | "interview"
  | "offer"
  | "rejected"
  | "withdrawn"
  | "on_hold";

export interface Application {
  id: number;
  company_id: number;
  company_name: string;
  folder_id: number | null;
  folder_name: string | null;
  job_title: string;
  job_url: string | null;
  application_type: ApplicationType;
  current_status: ApplicationStatus;
  applied_date: string;
  expected_response_date: string | null;
  actual_response_date: string | null;
  job_reference_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface StatusHistoryEntry {
  id: number;
  old_status: ApplicationStatus | null;
  new_status: ApplicationStatus;
  changed_at: string;
  note: string | null;
}

export interface ApplicationDetailResponse {
  application: Application & {
    company_website?: string | null;
    company_industry?: string | null;
  };
  status_history: StatusHistoryEntry[];
  activities: Activity[];
}

export interface ApplicationInput {
  company_id: number;
  folder_id?: number | null;
  job_title: string;
  job_url?: string;
  application_type: ApplicationType;
  current_status: ApplicationStatus;
  applied_date?: string;
  expected_response_date?: string;
  actual_response_date?: string;
  job_reference_id?: string;
  notes?: string;
  status_note?: string;
}
