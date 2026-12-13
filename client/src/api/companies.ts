import { supabase } from "../utils/supabase";
import type { Company, CompanyInput } from "../types/company";

function normalizeOptional(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function fetchCompanies(): Promise<Company[]> {
  const { data, error } = await supabase
    .from("companies")
    .select("*, applications(id)")
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message || "Failed to load companies.");
  }

  return (data ?? []).map((row) => {
    const apps = Array.isArray(row.applications) ? row.applications : [];
    return {
      id: Number(row.id),
      name: row.name as string,
      website: (row.website as string | null) ?? null,
      industry: (row.industry as string | null) ?? null,
      notes: (row.notes as string | null) ?? null,
      application_count: apps.length,
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
    };
  });
}

export async function createCompany(input: CompanyInput): Promise<Company> {
  const name = input.name.trim();
  if (!name) {
    throw new Error("Company name is required.");
  }

  const { data, error } = await supabase
    .from("companies")
    .insert({
      name,
      website: normalizeOptional(input.website),
      industry: normalizeOptional(input.industry),
      notes: normalizeOptional(input.notes),
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(`A company named "${name}" already exists.`);
    }
    throw new Error(error.message || "Failed to create company.");
  }

  return {
    id: Number(data.id),
    name: data.name as string,
    website: (data.website as string | null) ?? null,
    industry: (data.industry as string | null) ?? null,
    notes: (data.notes as string | null) ?? null,
    application_count: 0,
    created_at: data.created_at as string,
    updated_at: data.updated_at as string,
  };
}

export async function updateCompany(id: number, input: CompanyInput): Promise<Company> {
  const name = input.name.trim();
  if (!name) {
    throw new Error("Company name is required.");
  }

  const { data, error } = await supabase
    .from("companies")
    .update({
      name,
      website: normalizeOptional(input.website),
      industry: normalizeOptional(input.industry),
      notes: normalizeOptional(input.notes),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*, applications(id)")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(`A company named "${name}" already exists.`);
    }
    throw new Error(error.message || "Failed to update company.");
  }

  const apps = Array.isArray(data.applications) ? data.applications : [];
  return {
    id: Number(data.id),
    name: data.name as string,
    website: (data.website as string | null) ?? null,
    industry: (data.industry as string | null) ?? null,
    notes: (data.notes as string | null) ?? null,
    application_count: apps.length,
    created_at: data.created_at as string,
    updated_at: data.updated_at as string,
  };
}

export async function deleteCompany(id: number): Promise<void> {
  const { error } = await supabase.from("companies").delete().eq("id", id);

  if (error) {
    if (error.code === "23503") {
      throw new Error("Cannot delete this company because it still has job applications.");
    }
    throw new Error(error.message || "Failed to delete company.");
  }
}
