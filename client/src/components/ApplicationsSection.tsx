import { useCallback, useEffect, useState } from "react";
import { fetchApplications } from "../api/applications";
import { fetchFolders } from "../api/folders";
import type { Application } from "../types/application";
import type { Folder } from "../types/folder";
import ApplicationModal from "./ApplicationModal";
import ApplicationDetailModal from "./ApplicationDetailModal";

function statusPillClass(status: string): string {
  switch (status) {
    case "interview":
    case "assessment":
      return "bg-[#f3eddf] text-[#94702e]";
    case "offer":
      return "bg-[#eaf0e7] text-[#55735d]";
    case "rejected":
    case "withdrawn":
      return "bg-[#f4eae7] text-[#a45a4e]";
    default:
      return "bg-[#f1f1eb] text-[#686a60]";
  }
}

export default function ApplicationsSection() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Server-backed search, filters, and sorting
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [folderFilter, setFolderFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [sortBy, setSortBy] = useState<
    "applied_date" | "updated_at" | "expected_response_date"
  >("applied_date");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<Application | null>(null);
  const [detailAppId, setDetailAppId] = useState<number | null>(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchApplications({
        q: search.trim() || undefined,
        status: statusFilter || undefined,
        folder_id: folderFilter || undefined,
        application_type: typeFilter || undefined,
        sort: sortBy,
      });
      setApplications(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load applications.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, folderFilter, typeFilter, sortBy]);

  useEffect(() => {
    void fetchFolders().then(setFolders).catch(() => {});
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  return (
    <section>
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="font-mono-label mb-2 text-[10px] uppercase tracking-[1.7px] text-[#999b91]">
            All tracked roles
          </div>
          <h1 className="font-display text-[34px] font-medium tracking-[-1.6px] text-[#20221f]">
            Applications
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingApp(null);
            setModalOpen(true);
          }}
          className="rounded-[4px] bg-[#20221f] px-4 py-3 text-xs font-semibold text-white hover:bg-[#44463f]"
        >
          ＋&nbsp; Add application
        </button>
      </div>

      {/* Search, filters, and sort toolbar */}
      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[200px] flex-1">
          <span className="pointer-events-none absolute left-3 top-2 text-[#999b91]">⌕</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company or role..."
            className="h-[36px] w-full rounded-[4px] border border-[#dedfd7] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#a9a99d]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-[36px] rounded-[4px] border border-[#dedfd7] bg-white px-2.5 text-xs"
        >
          <option value="">All statuses</option>
          <option value="saved">Saved</option>
          <option value="applied">Applied</option>
          <option value="assessment">Assessment</option>
          <option value="interview">Interview</option>
          <option value="offer">Offer</option>
          <option value="rejected">Rejected</option>
          <option value="withdrawn">Withdrawn</option>
          <option value="on_hold">On hold</option>
        </select>

        <select
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          className="h-[36px] rounded-[4px] border border-[#dedfd7] bg-white px-2.5 text-xs"
        >
          <option value="">All folders</option>
          <option value="none">Uncategorized</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.path ?? f.name}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-[36px] rounded-[4px] border border-[#dedfd7] bg-white px-2.5 text-xs"
        >
          <option value="">All types</option>
          <option value="internship">Internship</option>
          <option value="full_time">Full-time</option>
          <option value="part_time">Part-time</option>
          <option value="contract">Contract</option>
          <option value="other">Other</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) =>
            setSortBy(
              e.target.value as "applied_date" | "updated_at" | "expected_response_date"
            )
          }
          className="h-[36px] rounded-[4px] border border-[#dedfd7] bg-white px-2.5 text-xs"
        >
          <option value="applied_date">Sort: Applied date</option>
          <option value="updated_at">Sort: Recently updated</option>
          <option value="expected_response_date">Sort: Expected response</option>
        </select>

        <small className="font-mono-label ml-auto text-[10px] text-[#a1a299]">
          {String(applications.length).padStart(2, "0")} RECORDS
        </small>
      </div>

      {error && (
        <div className="mb-4 rounded border border-[#e3c8c2] bg-[#f4eae7] px-4 py-3 text-xs text-[#a45a4e]">
          {error}
        </div>
      )}

      <div className="overflow-x-auto border border-[#e7e8e1] bg-white">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[#f0f0e9] font-mono-label text-[10px] uppercase tracking-[1px] text-[#8a8c82]">
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Position</th>
              <th className="px-4 py-3">Folder</th>
              <th className="px-4 py-3">Applied</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-xs text-[#999b91]">
                  Loading applications...
                </td>
              </tr>
            ) : applications.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-xs text-[#999b91]">
                  No applications match your filters.
                </td>
              </tr>
            ) : (
              applications.map((app) => (
                <tr
                  key={app.id}
                  onClick={() => setDetailAppId(app.id)}
                  className="cursor-pointer border-t border-[#efefe9] text-xs transition hover:bg-[#fafaf6]"
                >
                  <td className="px-4 py-3.5 font-semibold text-[#20221f]">
                    {app.company_name}
                  </td>
                  <td className="px-4 py-3.5 text-[#20221f]">{app.job_title}</td>
                  <td className="px-4 py-3.5 text-[#666960]">
                    {app.folder_name ?? "Uncategorized"}
                  </td>
                  <td className="px-4 py-3.5 text-[#666960]">
                    {app.applied_date.slice(0, 10)}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] capitalize ${statusPillClass(
                        app.current_status
                      )}`}
                    >
                      {app.current_status.replace("_", " ")}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ApplicationModal
        open={modalOpen}
        editingApplication={editingApp}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          void loadApplications();
        }}
      />

      <ApplicationDetailModal
        applicationId={detailAppId}
        onClose={() => setDetailAppId(null)}
        onEdit={(app) => {
          setEditingApp(app);
          setModalOpen(true);
        }}
        onUpdated={() => void loadApplications()}
        onDeleted={() => void loadApplications()}
      />
    </section>
  );
}
