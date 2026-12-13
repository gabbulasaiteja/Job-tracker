export type FolderTone = "yellow" | "grey" | "blue" | "green" | "orange" | "lavender";

export interface Folder {
  id: number;
  name: string;
  parent_folder_id: number | null;
  description: string | null;
  tone: FolderTone;
  path?: string;
  depth?: number;
  subfolder_count: number;
  application_count: number;
  created_at: string;
  updated_at: string;
}

export interface FolderAncestor {
  id: number;
  name: string;
  parent_folder_id: number | null;
}

export interface FolderApplication {
  id: number;
  job_title: string;
  application_type: string;
  current_status: string;
  applied_date: string;
  expected_response_date: string | null;
  job_url: string | null;
  company_id: number;
  company_name: string;
}

export interface FolderDetailResponse {
  folder: Folder;
  ancestors: FolderAncestor[];
  subfolders: Folder[];
  applications: FolderApplication[];
}

export interface FolderInput {
  name: string;
  parent_folder_id?: number | null;
  description?: string;
  tone?: FolderTone;
}
