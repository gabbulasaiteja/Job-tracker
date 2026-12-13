export type ActivityType =
  | "online_assessment"
  | "technical_interview"
  | "hr_interview"
  | "managerial_interview"
  | "follow_up"
  | "other";

export interface Activity {
  id: number;
  application_id: number;
  activity_type: ActivityType;
  title: string;
  description: string | null;
  scheduled_at: string;
  is_completed: boolean;
  completed_at: string | null;
  result_notes: string | null;
  // Interview subtype fields (from LEFT JOIN interview_details)
  interviewer_name: string | null;
  round_number: number | null;
  meeting_link: string | null;
  // Assessment subtype fields (from LEFT JOIN assessment_details)
  platform: string | null;
  duration_minutes: number | null;
  instructions_link: string | null;
}

export interface ActivityInput {
  application_id: number;
  activity_type: ActivityType;
  title: string;
  description?: string;
  scheduled_at: string;
  interviewer_name?: string;
  round_number?: number;
  meeting_link?: string;
  platform?: string;
  duration_minutes?: number;
  instructions_link?: string;
}
