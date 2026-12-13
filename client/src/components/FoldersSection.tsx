import { useEffect, useState, type FormEvent } from "react";
import {
  createFolder,
  deleteFolder,
  fetchFolderDetail,
  fetchFolders,
  updateFolder,
} from "../api/folders";
import type { Application } from "../types/application";
import type {
  Folder,
  FolderDetailResponse,
  FolderTone,
} from "../types/folder";
import ApplicationModal from "./ApplicationModal";
import ApplicationDetailModal from "./ApplicationDetailModal";

const TONE_OPTIONS: { value: FolderTone; label: string }[] = [
  { value: "yellow", label: "Sunshine" },
  { value: "grey", label: "Stone" },
  { value: "blue", label: "Mist" },
  { value: "green", label: "Sage" },
  { value: "orange", label: "Apricot" },
  { value: "lavender", label: "Lilac" },
];

function formatDate(isoDate: string): string {
  const datePart = isoDate.slice(0, 10);
  const [y, m, d] = datePart.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthName = months[Number(m) - 1] ?? m;
  return `${d} ${monthName} ${y}`;
}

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

interface FoldersSectionProps {
  onBreadcrumbChange: (crumb: string) => void;
}

export default function FoldersSection({ onBreadcrumbChange }: FoldersSectionProps) {
  const [allFolders, setAllFolders] = useState<Folder[]>([]);
  const [detail, setDetail] = useState<FolderDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tone, setTone] = useState<FolderTone>("yellow");
  const [parentId, setParentId] = useState<string>("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Application modals inside folder detail
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<Application | null>(null);
  const [detailAppId, setDetailAppId] = useState<number | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 2400);
  }

  async function loadAllFolders() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchFolders();
      setAllFolders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load folders.");
    } finally {
      setLoading(false);
    }
  }

  async function openFolder(id: number) {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchFolderDetail(id);
      setDetail(data);
      const crumb = data.ancestors.map((a) => a.name.toUpperCase()).join(" / ");
      onBreadcrumbChange(crumb || data.folder.name.toUpperCase());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to open folder.");
    } finally {
      setLoading(false);
    }
  }

  function showOverview() {
    setDetail(null);
    onBreadcrumbChange("FOLDERS");
    void loadAllFolders();
  }

  useEffect(() => {
    onBreadcrumbChange("FOLDERS");
    void loadAllFolders();
  }, [onBreadcrumbChange]);

  function openCreateModal(defaultParentId: number | null = null) {
    setEditingFolder(null);
    setName("");
    setDescription("");
    setTone("yellow");
    setParentId(defaultParentId ? String(defaultParentId) : "");
    setModalError(null);
    setModalOpen(true);
  }

  function openEditModal(folder: Folder) {
    setEditingFolder(folder);
    setName(folder.name);
    setDescription(folder.description ?? "");
    setTone(folder.tone ?? "yellow");
    setParentId(folder.parent_folder_id ? String(folder.parent_folder_id) : "");
    setModalError(null);
    setModalOpen(true);
  }

  async function handleSaveFolder(e: FormEvent) {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);

    const payload = {
      name,
      description,
      tone,
      parent_folder_id: parentId ? Number(parentId) : null,
    };

    try {
      if (editingFolder) {
        const updated = await updateFolder(editingFolder.id, payload);
        showToast(`Updated "${updated.name}".`);
        setModalOpen(false);
        await loadAllFolders();
        if (detail && detail.folder.id === updated.id) {
          await openFolder(updated.id);
        }
      } else {
        const created = await createFolder(payload);
        showToast(`Created "${created.name}".`);
        setModalOpen(false);
        await loadAllFolders();
        if (detail) {
          await openFolder(detail.folder.id);
        }
      }
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Failed to save folder.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteFolder() {
    if (!editingFolder) return;
    setModalError(null);
    setSubmitting(true);
    try {
      await deleteFolder(editingFolder.id);
      showToast(`Deleted "${editingFolder.name}".`);
      setModalOpen(false);
      if (detail && detail.folder.id === editingFolder.id) {
        if (editingFolder.parent_folder_id) {
          await openFolder(editingFolder.parent_folder_id);
        } else {
          showOverview();
        }
      } else {
        await loadAllFolders();
      }
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Failed to delete folder.");
    } finally {
      setSubmitting(false);
    }
  }

  const rootFolders = allFolders.filter((f) => f.parent_folder_id === null);
  const query = search.trim().toLowerCase();
  const visibleOverviewFolders = (query ? allFolders : rootFolders).filter((f) =>
    `${f.name} ${f.description ?? ""} ${f.path ?? ""}`.toLowerCase().includes(query)
  );

  return (
    <div>
      {error && (
        <div className="mb-6 rounded border border-[#e3c8c2] bg-[#f4eae7] px-4 py-3 text-xs text-[#a45a4e]">
          {error}
        </div>
      )}

      {!detail ? (
        /* OVERVIEW */
        <section>
          <div className="mb-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <div className="font-mono-label mb-3 text-[10px] uppercase tracking-[1.7px] text-[#999b91]">
                A calmer way to keep track
              </div>
              <h1 className="font-display text-[36px] font-medium leading-[1.08] tracking-[-2px] text-[#20221f] sm:text-[46px]">
                Your career,
                <br />
                in good order.
              </h1>
              <p className="mt-3 text-[13px] text-[#888a80]">
                Organize applications into nested folders, backed by PostgreSQL.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCreateModal(null)}
              className="rounded-[4px] bg-[#20221f] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#44463f]"
            >
              ＋&nbsp; New folder
            </button>
          </div>

          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold tracking-[-0.2px] text-[#20221f]">
              {query ? "Matching folders" : "Top-level folders"}
            </h2>
            <small className="font-mono-label text-[10px] text-[#a1a299]">
              {String(allFolders.length).padStart(2, "0")} TOTAL FOLDERS
            </small>
          </div>

          <div className="mb-6 flex flex-wrap items-center gap-3">
            <div className="relative max-w-[310px] flex-1">
              <span className="pointer-events-none absolute left-3 top-2 text-[#999b91]">⌕</span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find a folder..."
                className="h-[38px] w-full rounded-[4px] border border-[#dedfd7] bg-transparent pl-9 pr-3 text-xs outline-none focus:border-[#a9a99d]"
              />
            </div>

            <div className="ml-auto flex gap-0.5 rounded-[4px] border border-[#e7e8e1] p-[3px]">
              <button
                type="button"
                onClick={() => setView("grid")}
                className={`rounded-[2px] px-2.5 py-1 text-[11px] ${
                  view === "grid" ? "bg-[#e9e9e1] text-[#20221f]" : "text-[#8d8f85]"
                }`}
              >
                Grid
              </button>
              <button
                type="button"
                onClick={() => setView("list")}
                className={`rounded-[2px] px-2.5 py-1 text-[11px] ${
                  view === "list" ? "bg-[#e9e9e1] text-[#20221f]" : "text-[#8d8f85]"
                }`}
              >
                List
              </button>
            </div>
          </div>

          {loading ? (
            <p className="py-12 text-center text-xs text-[#999b91]">Loading folders...</p>
          ) : (
            <div
              className={`grid gap-[17px] ${
                view === "list"
                  ? "grid-cols-1"
                  : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
              }`}
            >
              {visibleOverviewFolders.map((folder) => (
                <article
                  key={folder.id}
                  onClick={() => void openFolder(folder.id)}
                  className="group min-h-[180px] cursor-pointer rounded-[5px] border border-[#e7e8e1] bg-white p-5 pb-4 transition hover:-translate-y-[3px] hover:border-[#d1c9a8] hover:shadow-[0_12px_26px_rgba(36,37,27,0.04)]"
                >
                  <div className="flex items-start justify-between">
                    <div className={`folder-art tone-${folder.tone} mb-5`} />
                    <span className="font-mono-label text-[10px] text-[#9a9b92]">
                      {String(folder.application_count).padStart(2, "0")} APPS ·{" "}
                      {String(folder.subfolder_count).padStart(2, "0")} SUB
                    </span>
                  </div>
                  <h3 className="font-display mb-1 text-[15px] font-semibold tracking-[-0.35px] text-[#20221f]">
                    {folder.name}
                  </h3>
                  <p className="m-0 text-[11px] text-[#92948a]">
                    {query && folder.path
                      ? folder.path
                      : folder.description || "Open to view subfolders and applications"}
                  </p>
                  <div className="font-mono-label mt-5 flex items-center justify-between border-t border-[#f0f0eb] pt-3 text-[10px] text-[#999b91]">
                    <span>Updated {formatDate(folder.updated_at)}</span>
                    <span className="text-[15px] text-[#b0b1a8] transition group-hover:text-[#20221f]">
                      ↗
                    </span>
                  </div>
                </article>
              ))}

              <article
                onClick={() => openCreateModal(null)}
                className="flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-[5px] border border-dashed border-[#cfd0c7] bg-transparent p-5 text-[#77796f] transition hover:border-[#999b91] hover:bg-[#f9f9f5]"
              >
                <div className="mb-3 grid h-8 w-8 place-items-center rounded-full border border-[#d8d9d1] text-xl font-light">
                  +
                </div>
                <b className="font-display text-xs font-semibold">Create a folder</b>
                <small className="mt-1 text-[10px] text-[#a0a197]">
                  Make space for another path
                </small>
              </article>
            </div>
          )}
        </section>
      ) : (
        /* FOLDER DETAIL */
        <section>
          <div className="font-mono-label mb-6 flex flex-wrap items-center gap-2 text-[11px] text-[#888a80]">
            <button
              type="button"
              onClick={showOverview}
              className="hover:text-[#20221f]"
            >
              ← ALL FOLDERS
            </button>
            {detail.ancestors.map((ancestor) => (
              <span key={ancestor.id} className="flex items-center gap-2">
                <span>/</span>
                <button
                  type="button"
                  onClick={() => void openFolder(ancestor.id)}
                  className={
                    ancestor.id === detail.folder.id
                      ? "font-medium text-[#20221f]"
                      : "hover:text-[#20221f]"
                  }
                >
                  {ancestor.name.toUpperCase()}
                </button>
              </span>
            ))}
          </div>

          <div className="mb-8 flex flex-wrap items-center gap-5">
            <div className={`folder-art tone-${detail.folder.tone} scale-110`} />
            <div>
              <h1 className="font-display text-[32px] font-medium tracking-[-1.4px] text-[#20221f]">
                {detail.folder.name}
              </h1>
              <p className="mt-1 text-xs text-[#92948a]">
                {detail.folder.description || "Subfolders and applications in this collection"}
              </p>
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openEditModal(detail.folder)}
                className="rounded-[4px] border border-[#e7e8e1] bg-white px-3 py-2 text-[11px] text-[#55574f] hover:border-[#cfd0c7]"
              >
                Folder settings
              </button>
              <button
                type="button"
                onClick={() => openCreateModal(detail.folder.id)}
                className="rounded-[4px] border border-[#e7e8e1] bg-white px-3 py-2 text-[11px] text-[#55574f] hover:border-[#cfd0c7]"
              >
                ＋ New subfolder
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingApp(null);
                  setAppModalOpen(true);
                }}
                className="rounded-[4px] bg-[#20221f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#44463f]"
              >
                ＋ Add application
              </button>
            </div>
          </div>

          {/* Subfolders */}
          <div className="mb-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#20221f]">
                Subfolders
              </h2>
              <small className="font-mono-label text-[10px] text-[#a1a299]">
                {String(detail.subfolders.length).padStart(2, "0")} SUBFOLDERS
              </small>
            </div>

            {detail.subfolders.length === 0 ? (
              <div className="rounded-[5px] border border-dashed border-[#dedfd7] bg-white/60 px-5 py-6 text-center text-xs text-[#999b91]">
                No subfolders here yet. Click <strong>＋ New subfolder</strong> to nest one inside{" "}
                {detail.folder.name}.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {detail.subfolders.map((sub) => (
                  <article
                    key={sub.id}
                    onClick={() => void openFolder(sub.id)}
                    className="group cursor-pointer rounded-[5px] border border-[#e7e8e1] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#d1c9a8]"
                  >
                    <div className="flex items-start justify-between">
                      <div className={`folder-art tone-${sub.tone} mb-4 scale-90 origin-left`} />
                      <span className="font-mono-label text-[10px] text-[#9a9b92]">
                        {String(sub.application_count).padStart(2, "0")} APPS ·{" "}
                        {String(sub.subfolder_count).padStart(2, "0")} SUB
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-semibold text-[#20221f]">
                      {sub.name}
                    </h3>
                    {sub.description && (
                      <p className="mt-1 text-[11px] text-[#92948a]">{sub.description}</p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Applications inside this folder */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#20221f]">
                Applications in this folder
              </h2>
              <small className="font-mono-label text-[10px] text-[#a1a299]">
                {String(detail.applications.length).padStart(2, "0")} RECORDS
              </small>
            </div>

            <div className="overflow-x-auto border border-[#e7e8e1] bg-white">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-[#f0f0e9] font-mono-label text-[10px] uppercase tracking-[1px] text-[#8a8c82]">
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Applied</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Type</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.applications.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-xs text-[#999b91]">
                        No applications directly in this folder yet.
                      </td>
                    </tr>
                  ) : (
                    detail.applications.map((app) => (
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
                          {formatDate(app.applied_date)}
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
                        <td className="px-4 py-3.5 capitalize text-[#666960]">
                          {app.application_type.replace("_", " ")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Modal for Create / Edit / Move / Delete Folder */}
      {modalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
          className="fixed inset-0 z-20 flex items-center justify-center bg-[#20221f]/40 p-4"
        >
          <div className="w-full max-w-[440px] rounded-[5px] bg-[#f7f7f3] p-6 shadow-2xl">
            <h2 className="font-display mb-4 text-[19px] font-semibold text-[#20221f]">
              {editingFolder ? "Folder settings" : "Create a folder"}
            </h2>

            {modalError && (
              <div className="mb-4 rounded border border-[#e3c8c2] bg-[#f4eae7] px-3 py-2 text-xs text-[#a45a4e]">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveFolder} className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-[11px] text-[#6e7067]">
                  Folder name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. MNCs"
                  className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] text-[#6e7067]">
                  Short description
                </label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What belongs in this folder?"
                  className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] text-[#6e7067]">
                  Parent folder (leave empty for root)
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
                >
                  <option value="">None (Top-level folder)</option>
                  {allFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.path ?? f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] text-[#6e7067]">
                  Folder colour
                </label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value as FolderTone)}
                  className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
                >
                  {TONE_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between pt-3">
                {editingFolder ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDeleteFolder()}
                    className="rounded-[4px] border border-[#e3c8c2] bg-white px-3 py-2 text-xs font-medium text-[#a45a4e] hover:bg-[#f4eae7] disabled:opacity-50"
                  >
                    Delete folder
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-[4px] border border-[#e7e8e1] bg-white px-3.5 py-2 text-xs text-[#55574f]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-[4px] bg-[#20221f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#44463f] disabled:opacity-50"
                  >
                    {submitting ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-30 rounded-[4px] bg-[#252720] px-4 py-2.5 text-[11px] text-white shadow-lg">
          {toast}
        </div>
      )}

      <ApplicationModal
        open={appModalOpen}
        defaultFolderId={detail?.folder.id ?? null}
        editingApplication={editingApp}
        onClose={() => setAppModalOpen(false)}
        onSaved={() => {
          setAppModalOpen(false);
          showToast(editingApp ? "Application updated." : "Application added.");
          if (detail) {
            void openFolder(detail.folder.id);
          }
        }}
      />

      <ApplicationDetailModal
        applicationId={detailAppId}
        onClose={() => setDetailAppId(null)}
        onEdit={(app) => {
          setEditingApp(app);
          setAppModalOpen(true);
        }}
        onUpdated={() => {
          if (detail) {
            void openFolder(detail.folder.id);
          }
        }}
        onDeleted={() => {
          showToast("Application deleted.");
          if (detail) {
            void openFolder(detail.folder.id);
          }
        }}
      />
    </div>
  );
}
