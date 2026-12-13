import { useEffect, useState, type FormEvent } from "react";
import { createCompany, fetchCompanies } from "../api/companies";
import { fetchFolders } from "../api/folders";
import { createApplication, updateApplication } from "../api/applications";
import type { Company } from "../types/company";
import type { Folder } from "../types/folder";
import type {
  Application,
  ApplicationStatus,
  ApplicationType,
} from "../types/application";

const STATUS_OPTIONS: { value: ApplicationStatus; label: string }[] = [
  { value: "saved", label: "Saved" },
  { value: "applied", label: "Applied" },
  { value: "assessment", label: "Assessment" },
  { value: "interview", label: "Interview" },
  { value: "offer", label: "Offer" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
  { value: "on_hold", label: "On hold" },
];

const TYPE_OPTIONS: { value: ApplicationType; label: string }[] = [
  { value: "internship", label: "Internship" },
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "other", label: "Other" },
];

interface ApplicationModalProps {
  open: boolean;
  defaultFolderId?: number | null;
  editingApplication?: Application | null;
  onClose: () => void;
  onSaved: (app: Application) => void;
}

export default function ApplicationModal({
  open,
  defaultFolderId = null,
  editingApplication = null,
  onClose,
  onSaved,
}: ApplicationModalProps) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [addingNewCompany, setAddingNewCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [folderId, setFolderId] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [applicationType, setApplicationType] = useState<ApplicationType>("full_time");
  const [currentStatus, setCurrentStatus] = useState<ApplicationStatus>("applied");
  const [appliedDate, setAppliedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [expectedResponseDate, setExpectedResponseDate] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [jobRefId, setJobRefId] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAddingNewCompany(false);
    setNewCompanyName("");

    void Promise.all([fetchCompanies(), fetchFolders()]).then(([compList, folderList]) => {
      setCompanies(compList);
      setFolders(folderList);

      if (editingApplication) {
        setCompanyId(String(editingApplication.company_id));
        setFolderId(
          editingApplication.folder_id ? String(editingApplication.folder_id) : ""
        );
        setJobTitle(editingApplication.job_title);
        setApplicationType(editingApplication.application_type);
        setCurrentStatus(editingApplication.current_status);
        setAppliedDate(editingApplication.applied_date.slice(0, 10));
        setExpectedResponseDate(
          editingApplication.expected_response_date
            ? editingApplication.expected_response_date.slice(0, 10)
            : ""
        );
        setJobUrl(editingApplication.job_url ?? "");
        setJobRefId(editingApplication.job_reference_id ?? "");
        setNotes(editingApplication.notes ?? "");
      } else {
        setCompanyId(compList[0] ? String(compList[0].id) : "");
        setFolderId(defaultFolderId ? String(defaultFolderId) : "");
        setJobTitle("");
        setApplicationType("full_time");
        setCurrentStatus("applied");
        setAppliedDate(new Date().toISOString().slice(0, 10));
        setExpectedResponseDate("");
        setJobUrl("");
        setJobRefId("");
        setNotes("");
      }
    });
  }, [open, defaultFolderId, editingApplication]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      let targetCompanyId = Number(companyId);

      if (addingNewCompany) {
        if (!newCompanyName.trim()) {
          throw new Error("Enter the new company name.");
        }
        const createdCompany = await createCompany({ name: newCompanyName.trim() });
        targetCompanyId = createdCompany.id;
      }

      if (!targetCompanyId) {
        throw new Error("Please select or create a company.");
      }

      const payload = {
        company_id: targetCompanyId,
        folder_id: folderId ? Number(folderId) : null,
        job_title: jobTitle,
        application_type: applicationType,
        current_status: currentStatus,
        applied_date: appliedDate,
        expected_response_date: expectedResponseDate || undefined,
        job_url: jobUrl || undefined,
        job_reference_id: jobRefId || undefined,
        notes: notes || undefined,
      };

      const saved = editingApplication
        ? await updateApplication(editingApplication.id, payload)
        : await createApplication(payload);

      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save application.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#20221f]/40 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-[480px] overflow-y-auto rounded-[5px] bg-[#f7f7f3] p-6 shadow-2xl">
        <h2 className="font-display mb-4 text-[19px] font-semibold text-[#20221f]">
          {editingApplication ? "Edit application" : "Add an application"}
        </h2>

        {error && (
          <div className="mb-4 rounded border border-[#e3c8c2] bg-[#f4eae7] px-3 py-2 text-xs text-[#a45a4e]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[11px] text-[#6e7067]">Company *</label>
              <button
                type="button"
                onClick={() => setAddingNewCompany((v) => !v)}
                className="text-[11px] font-medium text-[#20221f] underline"
              >
                {addingNewCompany ? "Choose existing" : "+ New company"}
              </button>
            </div>

            {addingNewCompany ? (
              <input
                required
                value={newCompanyName}
                onChange={(e) => setNewCompanyName(e.target.value)}
                placeholder="e.g. Stripe"
                className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
              />
            ) : (
              <select
                required
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
              >
                <option value="">Select a company...</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] text-[#6e7067]">
              Position / Job title *
            </label>
            <input
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Software Engineer Intern"
              className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[11px] text-[#6e7067]">
                Application type
              </label>
              <select
                value={applicationType}
                onChange={(e) => setApplicationType(e.target.value as ApplicationType)}
                className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
              >
                {TYPE_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] text-[#6e7067]">
                Status
              </label>
              <select
                value={currentStatus}
                onChange={(e) => setCurrentStatus(e.target.value as ApplicationStatus)}
                className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] text-[#6e7067]">
              Folder
            </label>
            <select
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
            >
              <option value="">Uncategorized</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.path ?? f.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[11px] text-[#6e7067]">
                Applied date
              </label>
              <input
                type="date"
                value={appliedDate}
                onChange={(e) => setAppliedDate(e.target.value)}
                className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] text-[#6e7067]">
                Expected response
              </label>
              <input
                type="date"
                value={expectedResponseDate}
                onChange={(e) => setExpectedResponseDate(e.target.value)}
                className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[11px] text-[#6e7067]">
                Job URL
              </label>
              <input
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://..."
                className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] text-[#6e7067]">
                Job Ref ID
              </label>
              <input
                value={jobRefId}
                onChange={(e) => setJobRefId(e.target.value)}
                placeholder="e.g. REQ-4821"
                className="h-[38px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-sm outline-none focus:border-[#20221f]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] text-[#6e7067]">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Referral, role details, next steps..."
              className="w-full rounded-[3px] border border-[#dfe0d8] bg-white p-2.5 text-sm outline-none focus:border-[#20221f]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] border border-[#e7e8e1] bg-white px-3.5 py-2 text-xs text-[#55574f]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-[4px] bg-[#20221f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#44463f] disabled:opacity-50"
            >
              {submitting ? "Saving..." : "Save application"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
