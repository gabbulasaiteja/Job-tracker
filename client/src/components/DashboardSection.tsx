import { useCallback, useEffect, useState, type FormEvent } from "react";
import { fetchDashboard } from "../api/dashboard";
import { fetchApplications } from "../api/applications";
import {
  createReminder,
  fetchReminders,
  updateReminderStatus,
} from "../api/reminders";
import type { Application } from "../types/application";
import type { DashboardResponse, Reminder } from "../types/reminder";
import ApplicationDetailModal from "./ApplicationDetailModal";
import ApplicationModal from "./ApplicationModal";

const STATUS_LABELS: { key: string; label: string }[] = [
  { key: "saved", label: "Saved" },
  { key: "applied", label: "Applied" },
  { key: "assessment", label: "Assessment" },
  { key: "interview", label: "Interview" },
  { key: "offer", label: "Offer" },
  { key: "rejected", label: "Rejected" },
  { key: "on_hold", label: "On hold" },
];

export default function DashboardSection() {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [upcomingReminders, setUpcomingReminders] = useState<Reminder[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Reminder creation form
  const [showReminderForm, setShowReminderForm] = useState(false);
  const [remAppId, setRemAppId] = useState("");
  const [remTitle, setRemTitle] = useState("");
  const [remAt, setRemAt] = useState("");
  const [savingReminder, setSavingReminder] = useState(false);

  // Notification permission state
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(
    typeof Notification !== "undefined" ? Notification.permission : "default"
  );

  // Application detail / edit modal
  const [detailAppId, setDetailAppId] = useState<number | null>(null);
  const [editingApp, setEditingApp] = useState<Application | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, pendingRem, appList] = await Promise.all([
        fetchDashboard(),
        fetchReminders({ status: "pending" }),
        fetchApplications(),
      ]);
      setDashboard(dash);
      setUpcomingReminders(pendingRem);
      setApps(appList);
      if (!remAppId && appList[0]) {
        setRemAppId(String(appList[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [remAppId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function requestNotifications() {
    if (typeof Notification === "undefined") return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
  }

  async function handleCreateReminder(e: FormEvent) {
    e.preventDefault();
    if (!remAppId) return;
    setSavingReminder(true);
    setError(null);
    try {
      await createReminder({
        application_id: Number(remAppId),
        title: remTitle,
        remind_at: new Date(remAt).toISOString(),
      });
      setRemTitle("");
      setRemAt("");
      setShowReminderForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create reminder.");
    } finally {
      setSavingReminder(false);
    }
  }

  async function handleReminderAction(id: number, status: "completed" | "dismissed") {
    try {
      await updateReminderStatus(id, status);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update reminder.");
    }
  }

  if (loading && !dashboard) {
    return <p className="py-12 text-center text-xs text-[#999b91]">Loading dashboard...</p>;
  }

  return (
    <section className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="font-mono-label mb-2 text-[10px] uppercase tracking-[1.7px] text-[#999b91]">
            Live PostgreSQL Overview
          </div>
          <h1 className="font-display text-[34px] font-medium tracking-[-1.6px] text-[#20221f]">
            Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {typeof Notification !== "undefined" && notifPermission !== "granted" && (
            <button
              type="button"
              onClick={() => void requestNotifications()}
              className="rounded-[4px] border border-[#e7e8e1] bg-white px-3 py-2 text-xs text-[#55574f] hover:border-[#cfd0c7]"
            >
              Enable open-tab alerts
            </button>
          )}
          {notifPermission === "granted" && (
            <span className="font-mono-label rounded-[4px] border border-[#d6dfcf] bg-[#eaf0e7] px-3 py-2 text-[10px] text-[#55735d]">
              OPEN-TAB ALERTS ON
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowReminderForm((v) => !v)}
            className="rounded-[4px] bg-[#20221f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#44463f]"
          >
            {showReminderForm ? "Cancel" : "＋ New reminder"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded border border-[#e3c8c2] bg-[#f4eae7] px-4 py-3 text-xs text-[#a45a4e]">
          {error}
        </div>
      )}

      {/* Create Reminder Form */}
      {showReminderForm && (
        <form
          onSubmit={handleCreateReminder}
          className="grid gap-3 rounded-[5px] border border-[#e7e8e1] bg-white p-5 sm:grid-cols-4 sm:items-end"
        >
          <div>
            <label className="mb-1 block text-[11px] text-[#6e7067]">Application *</label>
            <select
              required
              value={remAppId}
              onChange={(e) => setRemAppId(e.target.value)}
              className="h-[36px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2 text-xs"
            >
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.company_name} — {a.job_title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#6e7067]">Reminder *</label>
            <input
              required
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder="e.g. Follow up with recruiter"
              className="h-[36px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#6e7067]">Remind at *</label>
            <input
              type="datetime-local"
              required
              value={remAt}
              onChange={(e) => setRemAt(e.target.value)}
              className="h-[36px] w-full rounded-[3px] border border-[#dfe0d8] bg-white px-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={savingReminder}
            className="h-[36px] rounded-[4px] bg-[#20221f] px-4 text-xs font-semibold text-white hover:bg-[#44463f] disabled:opacity-50"
          >
            {savingReminder ? "Saving..." : "Save reminder"}
          </button>
        </form>
      )}

      {dashboard && (
        <>
          {/* Counts row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            <div className="rounded-[5px] border border-[#e7e8e1] bg-[#20221f] p-4 text-white">
              <div className="font-mono-label text-[10px] uppercase tracking-[1px] text-[#b8b9ad]">
                Total
              </div>
              <div className="font-display mt-2 text-2xl font-semibold">
                {dashboard.total_applications}
              </div>
            </div>
            {STATUS_LABELS.map((s) => (
              <div
                key={s.key}
                className="rounded-[5px] border border-[#e7e8e1] bg-white p-4"
              >
                <div className="font-mono-label text-[10px] uppercase tracking-[1px] text-[#85877f]">
                  {s.label}
                </div>
                <div className="font-display mt-2 text-2xl font-semibold text-[#20221f]">
                  {dashboard.status_counts[s.key] ?? 0}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Due & Pending Reminders */}
            <div className="rounded-[5px] border border-[#e7e8e1] bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#20221f]">
                  Reminders ({upcomingReminders.length} pending)
                </h2>
                <span className="font-mono-label text-[10px] text-[#a45a4e]">
                  {dashboard.due_reminders.length} DUE NOW
                </span>
              </div>

              {upcomingReminders.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#999b91]">
                  No pending reminders. You are all caught up.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {upcomingReminders.map((r) => {
                    const isDue = new Date(r.remind_at).getTime() <= Date.now();
                    return (
                      <li
                        key={r.id}
                        className={`flex items-start justify-between gap-3 rounded-[4px] border p-3 text-xs ${
                          isDue
                            ? "border-[#e3c8c2] bg-[#fdfaf9]"
                            : "border-[#efefe9] bg-[#fafaf6]"
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-[#20221f]">{r.title}</div>
                          <div className="mt-0.5 text-[11px] text-[#85877f]">
                            {r.company_name} — {r.job_title} ·{" "}
                            <span className={isDue ? "font-medium text-[#a45a4e]" : ""}>
                              {new Date(r.remind_at).toLocaleString()}
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleReminderAction(r.id, "completed")}
                            className="rounded border border-[#d6dfcf] bg-[#eaf0e7] px-2 py-1 text-[10px] font-medium text-[#55735d]"
                          >
                            Done
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReminderAction(r.id, "dismissed")}
                            className="rounded border border-[#e7e8e1] bg-white px-2 py-1 text-[10px] text-[#666960]"
                          >
                            Dismiss
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-3 text-[10px] text-[#999b91]">
                Note: Browser notifications fire only while this app is open in a browser tab.
              </p>
            </div>

            {/* Upcoming Activities */}
            <div className="rounded-[5px] border border-[#e7e8e1] bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#20221f]">
                  Upcoming Activities
                </h2>
                <span className="font-mono-label text-[10px] text-[#999b91]">
                  {dashboard.upcoming_activities.length} SCHEDULED
                </span>
              </div>

              {dashboard.upcoming_activities.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#999b91]">
                  No upcoming interviews, assessments, or follow-ups.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {dashboard.upcoming_activities.map((act) => (
                    <li
                      key={act.id}
                      onClick={() => setDetailAppId(act.application_id)}
                      className="cursor-pointer rounded-[4px] border border-[#efefe9] bg-[#fafaf6] p-3 text-xs transition hover:border-[#d1c9a8]"
                    >
                      <div className="font-semibold text-[#20221f]">{act.title}</div>
                      <div className="mt-0.5 text-[11px] text-[#85877f]">
                        {act.company_name} — {act.job_title} ·{" "}
                        {new Date(act.scheduled_at).toLocaleString()}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Needs Attention */}
            <div className="rounded-[5px] border border-[#e7e8e1] bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#20221f]">
                  Needs Attention
                </h2>
                <span className="font-mono-label text-[10px] text-[#94702e]">
                  EXPECTED RESPONSE PASSED
                </span>
              </div>

              {dashboard.needs_attention.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#999b91]">
                  No overdue responses right now.
                </p>
              ) : (
                <ul className="space-y-2">
                  {dashboard.needs_attention.map((app) => (
                    <li
                      key={app.id}
                      onClick={() => setDetailAppId(app.id)}
                      className="flex cursor-pointer items-center justify-between rounded-[4px] border border-[#f3eddf] bg-[#fdfbf7] px-3 py-2.5 text-xs hover:border-[#d1c9a8]"
                    >
                      <div>
                        <span className="font-semibold text-[#20221f]">
                          {app.company_name}
                        </span>{" "}
                        — {app.job_title}
                      </div>
                      <span className="font-mono-label text-[10px] text-[#94702e]">
                        Expected {app.expected_response_date.slice(0, 10)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Recently Updated */}
            <div className="rounded-[5px] border border-[#e7e8e1] bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#20221f]">
                  Recently Updated
                </h2>
                <span className="font-mono-label text-[10px] text-[#999b91]">LATEST 5</span>
              </div>

              {dashboard.recent_applications.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#999b91]">
                  No applications recorded yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {dashboard.recent_applications.map((app) => (
                    <li
                      key={app.id}
                      onClick={() => setDetailAppId(app.id)}
                      className="flex cursor-pointer items-center justify-between rounded-[4px] border border-[#efefe9] px-3 py-2.5 text-xs hover:bg-[#fafaf6]"
                    >
                      <div>
                        <span className="font-semibold text-[#20221f]">
                          {app.company_name}
                        </span>{" "}
                        — {app.job_title}
                      </div>
                      <span className="rounded-full bg-[#f1f1eb] px-2.5 py-0.5 text-[10px] capitalize text-[#686a60]">
                        {app.current_status.replace("_", " ")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}

      <ApplicationDetailModal
        applicationId={detailAppId}
        onClose={() => setDetailAppId(null)}
        onEdit={(app) => {
          setEditingApp(app);
          setEditModalOpen(true);
        }}
        onUpdated={() => void loadData()}
        onDeleted={() => void loadData()}
      />

      <ApplicationModal
        open={editModalOpen}
        editingApplication={editingApp}
        onClose={() => setEditModalOpen(false)}
        onSaved={() => {
          setEditModalOpen(false);
          void loadData();
        }}
      />
    </section>
  );
}
