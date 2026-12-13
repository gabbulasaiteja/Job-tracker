import { useEffect, useState, type FormEvent } from "react";
import {
  createCompany,
  deleteCompany,
  fetchCompanies,
  updateCompany,
} from "../api/companies";
import type { Company } from "../types/company";

export default function CompaniesSection() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [industry, setIndustry] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadCompanies() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCompanies();
      setCompanies(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load companies.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadCompanies();
  }, []);

  function resetForm() {
    setEditingId(null);
    setName("");
    setWebsite("");
    setIndustry("");
    setNotes("");
  }

  function startEdit(company: Company) {
    setError(null);
    setSuccess(null);
    setEditingId(company.id);
    setName(company.name);
    setWebsite(company.website ?? "");
    setIndustry(company.industry ?? "");
    setNotes(company.notes ?? "");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      if (editingId !== null) {
        const updated = await updateCompany(editingId, {
          name,
          website,
          industry,
          notes,
        });
        setCompanies((prev) =>
          prev
            .map((c) => (c.id === updated.id ? updated : c))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
        setSuccess(`Updated "${updated.name}".`);
      } else {
        const created = await createCompany({
          name,
          website,
          industry,
          notes,
        });
        setCompanies((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
        );
        setSuccess(`Added "${created.name}".`);
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(company: Company) {
    setError(null);
    setSuccess(null);
    try {
      await deleteCompany(company.id);
      setCompanies((prev) => prev.filter((c) => c.id !== company.id));
      if (editingId === company.id) {
        resetForm();
      }
      setSuccess(`Deleted "${company.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete company.");
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-1"
      >
        <h2 className="text-lg font-semibold text-slate-900">
          {editingId !== null ? "Edit Company" : "Add Company"}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Store each company once and link multiple applications to it.
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Company name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Google"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Website
            </label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://careers.example.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Industry
            </label>
            <input
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g., Cloud & AI"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Referral contacts, interview culture, etc."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting
              ? "Saving..."
              : editingId !== null
                ? "Save Changes"
                : "Add Company"}
          </button>
          {editingId !== null && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* List */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Companies ({companies.length})
          </h2>
          <button
            type="button"
            onClick={() => void loadCompanies()}
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            Refresh
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {success}
          </div>
        )}

        {loading ? (
          <p className="mt-6 text-sm text-slate-500">Loading companies...</p>
        ) : companies.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">
            No companies yet. Add your first company using the form.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200">
            {companies.map((company) => (
              <li
                key={company.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-start"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-slate-900">
                      {company.name}
                    </h3>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {company.application_count}{" "}
                      {company.application_count === 1 ? "application" : "applications"}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    {company.industry && <span>{company.industry}</span>}
                    {company.website && (
                      <a
                        href={company.website}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {company.website}
                      </a>
                    )}
                  </div>

                  {company.notes && (
                    <p className="mt-1.5 text-sm text-slate-600">{company.notes}</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(company)}
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(company)}
                    className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
