export type ReminderStatus = "pending" | "completed" | "dismissed";

export interface Reminder {
  id: number;
  application_id: number;
  activity_id: number | null;
  title: string;
  remind_at: string;
  status: ReminderStatus;
  completed_at: string | null;
  created_at: string;
  job_title: string;
  company_name: string;
  activity_title?: string | null;
}

export interface DashboardResponse {
  total_applications: number;
  status_counts: Record<string, number>;
  upcoming_activities: {
    id: number;
    application_id: number;
    activity_type: string;
    title: string;
    scheduled_at: string;
    job_title: string;
    company_name: string;
  }[];
  due_reminders: Reminder[];
  needs_attention: {
    id: number;
    job_title: string;
    current_status: string;
    expected_response_date: string;
    company_name: string;
  }[];
  recent_applications: {
    id: number;
    job_title: string;
    current_status: string;
    applied_date: string;
    updated_at: string;
    company_name: string;
    folder_name: string | null;
  }[];
}
