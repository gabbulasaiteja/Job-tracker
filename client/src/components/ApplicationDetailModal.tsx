import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  deleteApplication,
  fetchApplicationDetail,
  updateApplicationStatus,
} from "../api/applications";
import {
  createActivity,
  deleteActivity,
  toggleActivityCompletion,
} from "../api/activities";
import type { Activity, ActivityType } from "../types/activity";
import type {
  Application,
  ApplicationDetailResponse,
  ApplicationStatus,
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

const ACTIVITY_TYPE_OPTIONS: { value: ActivityType; label: string }[] = [
  { value: "technical_interview", label: "Technical Interview" },
  { value: "hr_interview", label: "HR Interview" },
  { value: "managerial_interview", label: "Managerial Interview" },
  { value: "online_assessment", label: "Online Assessment" },
  { value: "follow_up", label: "Follow-up" },
  { value: "other", label: "Other" },
];

function isInterviewType(type: ActivityType): boolean {
  return (
    type === "technical_interview" ||
    type === "hr_interview" ||
    type === "managerial_interview"
  );
}

interface ApplicationDetailModalProps {
  applicationId: number | null;
  onClose: () => void;
  onEdit: (app: Application) => void;
  onDeleted: (id: number) => void;
  onUpdated?: () => void;
}

export default function ApplicationDetailModal({
  applicationId,
  onClose,
  onEdit,
  onDeleted,
  onUpdated,
}: ApplicationDetailModalProps) {
  const [detail, setDetail] = useState<ApplicationDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick status update state
  const [nextStatus, setNextStatus] = useState<ApplicationStatus>("applied");
  const [statusNote, setStatusNote] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Add activity form state
  const [showActivityForm, setShowActivityForm] = useState(false);
  const [actType, setActType] = useState<ActivityType>("technical_interview");
  const [actTitle, setActTitle] = useState("");
  const [actScheduledAt, setActScheduledAt] = useState("");
  const [actDescription, setActDescription] = useState("");
  const [interviewerName, setInterviewerName] = useState("");
  const [roundNumber, setRoundNumber] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [platform, setPlatform] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [instructionsLink, setInstructionsLink] = useState("");
  const [savingActivity, setSavingActivity] = useState(false);

  const loadDetail = useCallback(async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchApplicationDetail(id);
      setDetail(data);
      setNextStatus(data.application.current_status);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load details.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!applicationId) {
      setDetail(null);
      setShowActivityForm(false);
      return;
    }
    void loadDetail(applicationId);
  }, [applicationId, loadDetail]);

  if (!applicationId) return null;

  async function handleStatusUpdate(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setError(null);
    setUpdatingStatus(true);
    try {
      await updateApplicationStatus(detail.application.id, nextStatus, statusNote);
      setStatusNote("");
      await loadDetail(detail.application.id);
      onUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleAddActivity(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setError(null);
    setSavingActivity(true);
    try {
      await createActivity({
        application_id: detail.application.id,
        activity_type: actType,
        title: actTitle,
        description: actDescription || undefined,
        scheduled_at: new Date(actScheduledAt).toISOString(),
        interviewer_name: isInterviewType(actType) ? interviewerName || undefined : undefined,
        round_number:
          isInterviewType(actType) && roundNumber ? Number(roundNumber) : undefined,
        meeting_link: isInterviewType(actType) ? meetingLink || undefined : undefined,
        platform: actType === "online_assessment" ? platform || undefined : undefined,
        duration_minutes:
          actType === "online_assessment" && durationMinutes
            ? Number(durationMinutes)
            : undefined,
        instructions_link:
          actType === "online_assessment" ? instructionsLink || undefined : undefined,
      });

      setActTitle("");
      setActDescription("");
      setActScheduledAt("");
      setInterviewerName("");
      setRoundNumber("");
      setMeetingLink("");
      setPlatform("");
      setDurationMinutes("");
      setInstructionsLink("");
      setShowActivityForm(false);
      await loadDetail(detail.application.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add activity.");
    } finally {
      setSavingActivity(false);
    }
  }

  async function handleToggleActivity(act: Activity) {
    if (!detail) return;
    setError(null);
    try {
      await toggleActivityCompletion(act.id, !act.is_completed);
      await loadDetail(detail.application.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update activity.");
    }
  }

  async function handleDeleteActivity(actId: number) {
    if (!detail) return;
    setError(null);
    try {
      await deleteActivity(actId);
      await loadDetail(detail.application.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete activity.");
    }
  }

  async function handleDeleteApp() {
    if (!detail) return;
    try {
      await deleteApplication(detail.application.id);
      onDeleted(detail.application.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete application.");
    }
  }

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#20221f]/40 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-[640px] overflow-y-auto rounded-[5px] bg-[#f7f7f3] p-6 shadow-2xl">
        {loading && !detail && (
          <p className="py-8 text-center text-xs text-[#999b91]">Loading...</p>
        )}

        {error && (
          <div className="mb-4 rounded border border-[#e3c8c2] bg-[#f4eae7] px-3 py-2 text-xs text-[#a45a4e]">
            {error}
          </div>
        )}

        {detail && (
          <>
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-mono-label text-[10px] uppercase tracking-[1.4px] text-[#85877f]">
                  {detail.application.company_name}
                </div>
                <h2 className="font-display mt-1 text-2xl font-semibold tracking-[-0.5px] text-[#20221f]">
                  {detail.application.job_title}
                </h2>
              </div>
              <span className="rounded-full bg-[#e9e9e1] px-3 py-1 text-[11px] font-medium capitalize text-[#20221f]">
                {detail.application.current_status.replace("_", " ")}
              </span>
            </div>

            {/* Metadata grid */}
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-[4px] border border-[#e7e8e1] bg-white p-4 text-xs sm:grid-cols-4">
              <div>
                <span className="font-mono-label block text-[10px] text-[#85877f]">FOLDER</span>
                <span className="mt-0.5 block font-medium text-[#20221f]">
                  {detail.application.folder_name ?? "Uncategorized"}
                </span>
              </div>
              <div>
                <span className="font-mono-label block text-[10px] text-[#85877f]">TYPE</span>
                <span className="mt-0.5 block font-medium capitalize text-[#20221f]">
                  {detail.application.application_type.replace("_", " ")}
                </span>
              </div>
              <div>
                <span className="font-mono-label block text-[10px] text-[#85877f]">APPLIED</span>
                <span className="mt-0.5 block font-medium text-[#20221f]">
                  {detail.application.applied_date.slice(0, 10)}
                </span>
              </div>
              <div>
                <span className="font-mono-label block text-[10px] text-[#85877f]">EXPECTED</span>
                <span className="mt-0.5 block font-medium text-[#20221f]">
                  {detail.application.expected_response_date
                    ? detail.application.expected_response_date.slice(0, 10)
                    : "—"}
                </span>
              </div>
            </div>

            {/* Quick Status Update */}
            <form
              onSubmit={handleStatusUpdate}
              className="mt-4 rounded-[4px] border border-[#e7e8e1] bg-white p-4"
            >
              <div className="font-mono-label mb-2 text-[10px] uppercase tracking-[1.2px] text-[#85877f]">
                Update Status (Transactional)
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ApplicationStatus)}
                  className="h-[34px] rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-xs outline-none focus:border-[#20221f]"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <input
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Optional note (e.g. Cleared OA)"
                  className="h-[34px] min-w-[180px] flex-1 rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-xs outline-none focus:border-[#20221f]"
                />
                <button
                  type="submit"
                  disabled={
                    updatingStatus || nextStatus === detail.application.current_status
                  }
                  className="rounded-[3px] bg-[#20221f] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#44463f] disabled:opacity-40"
                >
                  {updatingStatus ? "Updating..." : "Update"}
                </button>
              </div>
            </form>

            {/* Activities Section */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-mono-label text-[10px] uppercase tracking-[1.2px] text-[#85877f]">
                  Recruitment Activities ({detail.activities.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowActivityForm((v) => !v)}
                  className="rounded-[3px] border border-[#e7e8e1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#20221f] hover:border-[#cfd0c7]"
                >
                  {showActivityForm ? "Cancel" : "＋ Add activity"}
                </button>
              </div>

              {showActivityForm && (
                <form
                  onSubmit={handleAddActivity}
                  className="mb-3 space-y-2.5 rounded-[4px] border border-[#d8d9d1] bg-white p-4 text-xs"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-[#6e7067]">Type *</label>
                      <select
                        value={actType}
                        onChange={(e) => setActType(e.target.value as ActivityType)}
                        className="h-[34px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2"
                      >
                        {ACTIVITY_TYPE_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[#6e7067]">
                        Scheduled date &amp; time *
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={actScheduledAt}
                        onChange={(e) => setActScheduledAt(e.target.value)}
                        className="h-[34px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-[#6e7067]">Title *</label>
                    <input
                      required
                      value={actTitle}
                      onChange={(e) => setActTitle(e.target.value)}
                      placeholder="e.g. Technical Interview — Round 1"
                      className="h-[34px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5"
                    />
                  </div>

                  {isInterviewType(actType) && (
                    <div className="grid grid-cols-1 gap-2.5 rounded bg-[#f7f7f3] p-2.5 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[10px] text-[#6e7067]">
                          Interviewer
                        </label>
                        <input
                          value={interviewerName}
                          onChange={(e) => setInterviewerName(e.target.value)}
                          placeholder="Name"
                          className="h-[32px] w-full rounded border border-[#dfe0d8] bg-white px-2"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-[#6e7067]">
                          Round #
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={roundNumber}
                          onChange={(e) => setRoundNumber(e.target.value)}
                          placeholder="1"
                          className="h-[32px] w-full rounded border border-[#dfe0d8] bg-white px-2"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-[#6e7067]">
                          Meeting link
                        </label>
                        <input
                          type="url"
                          value={meetingLink}
                          onChange={(e) => setMeetingLink(e.target.value)}
                          placeholder="https://..."
                          className="h-[32px] w-full rounded border border-[#dfe0d8] bg-white px-2"
                        />
                      </div>
                    </div>
                  )}

                  {actType === "online_assessment" && (
                    <div className="grid grid-cols-1 gap-2.5 rounded bg-[#f7f7f3] p-2.5 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[10px] text-[#6e7067]">
                          Platform
                        </label>
                        <input
                          value={platform}
                          onChange={(e) => setPlatform(e.target.value)}
                          placeholder="HackerRank"
                          className="h-[32px] w-full rounded border border-[#dfe0d8] bg-white px-2"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-[#6e7067]">
                          Duration (mins)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={durationMinutes}
                          onChange={(e) => setDurationMinutes(e.target.value)}
                          placeholder="90"
                          className="h-[32px] w-full rounded border border-[#dfe0d8] bg-white px-2"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-[#6e7067]">
                          Instructions link
                        </label>
                        <input
                          type="url"
                          value={instructionsLink}
                          onChange={(e) => setInstructionsLink(e.target.value)}
                          placeholder="https://..."
                          className="h-[32px] w-full rounded border border-[#dfe0d8] bg-white px-2"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] text-[#6e7067]">
                      Description / prep notes
                    </label>
                    <input
                      value={actDescription}
                      onChange={(e) => setActDescription(e.target.value)}
                      placeholder="Optional details..."
                      className="h-[34px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingActivity}
                      className="rounded-[3px] bg-[#20221f] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#44463f] disabled:opacity-50"
                    >
                      {savingActivity ? "Saving..." : "Save activity"}
                    </button>
                  </div>
                </form>
              )}

              {detail.activities.length === 0 ? (
                <div className="rounded-[4px] border border-dashed border-[#dedfd7] bg-white/60 px-4 py-4 text-center text-xs text-[#999b91]">
                  No activities scheduled yet.
                </div>
              ) : (
                <ul className="space-y-2">
                  {detail.activities.map((act) => (
                    <li
                      key={act.id}
                      className="rounded-[4px] border border-[#e7e8e1] bg-white px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <label className="flex cursor-pointer items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={act.is_completed}
                            onChange={() => void handleToggleActivity(act)}
                            className="mt-0.5"
                          />
                          <div>
                            <div
                              className={`font-semibold ${
                                act.is_completed
                                  ? "text-[#85877f] line-through"
                                  : "text-[#20221f]"
                              }`}
                            >
                              {act.title}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#85877f]">
                              {act.activity_type.replace("_", " ")} ·{" "}
                              {new Date(act.scheduled_at).toLocaleString()}
                            </div>
                            {(act.interviewer_name || act.round_number || act.meeting_link) && (
                              <div className="mt-1 text-[11px] text-[#55574f]">
                                {act.round_number ? `Round ${act.round_number} ` : ""}
                                {act.interviewer_name ? `with ${act.interviewer_name} ` : ""}
                                {act.meeting_link && (
                                  <a
                                    href={act.meeting_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-blue-600 underline"
                                  >
                                    Meeting link
                                  </a>
                                )}
                              </div>
                            )}
                            {(act.platform || act.duration_minutes || act.instructions_link) && (
                              <div className="mt-1 text-[11px] text-[#55574f]">
                                {act.platform ? `${act.platform} ` : ""}
                                {act.duration_minutes ? `(${act.duration_minutes} mins) ` : ""}
                                {act.instructions_link && (
                                  <a
                                    href={act.instructions_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-blue-600 underline"
                                  >
                                    Instructions
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={() => void handleDeleteActivity(act.id)}
                          className="text-[11px] text-[#a45a4e] hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Status History */}
            <div className="mt-5">
              <h3 className="font-mono-label mb-2 text-[10px] uppercase tracking-[1.2px] text-[#85877f]">
                Status History
              </h3>
              <ul className="space-y-1.5">
                {detail.status_history.map((h) => (
                  <li
                    key={h.id}
                    className="flex items-center justify-between rounded-[4px] border border-[#e7e8e1] bg-white px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-medium capitalize text-[#20221f]">
                        {h.old_status ? `${h.old_status.replace("_", " ")} → ` : ""}
                        {h.new_status.replace("_", " ")}
                      </span>
                      {h.note && <span className="ml-2 text-[#85877f]">— {h.note}</span>}
                    </div>
                    <span className="font-mono-label text-[10px] text-[#999b91]">
                      {h.changed_at.slice(0, 10)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Footer */}
            <div className="mt-6 flex items-center justify-between border-t border-[#e7e8e1] pt-4">
              <button
                type="button"
                onClick={() => void handleDeleteApp()}
                className="rounded-[4px] border border-[#e3c8c2] bg-white px-3 py-2 text-xs font-medium text-[#a45a4e] hover:bg-[#f4eae7]"
              >
                Delete application
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-[4px] border border-[#e7e8e1] bg-white px-3.5 py-2 text-xs text-[#55574f]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const app = detail.application;
                    onClose();
                    onEdit(app);
                  }}
                  className="rounded-[4px] bg-[#20221f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#44463f]"
                >
                  Edit / Move folder
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
