export interface Company {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  application_count: number;
  created_at: string;
  updated_at: string;
}

export interface CompanyInput {
  name: string;
  website?: string;
  industry?: string;
  notes?: string;
}
