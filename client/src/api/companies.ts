import type { Company, CompanyInput } from "../types/company";

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error ?? fallback;
  } catch {
    return fallback;
  }
}

export async function fetchCompanies(): Promise<Company[]> {
  const res = await fetch("/api/companies");
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load companies."));
  }
  return res.json() as Promise<Company[]>;
}

export async function createCompany(input: CompanyInput): Promise<Company> {
  const res = await fetch("/api/companies", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to create company."));
  }
  return res.json() as Promise<Company>;
}

export async function updateCompany(id: number, input: CompanyInput): Promise<Company> {
  const res = await fetch(`/api/companies/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to update company."));
  }
  return res.json() as Promise<Company>;
}

export async function deleteCompany(id: number): Promise<void> {
  const res = await fetch(`/api/companies/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to delete company."));
  }
}
