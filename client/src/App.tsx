import { useCallback, useEffect, useRef, useState } from "react";
import CompaniesSection from "./components/CompaniesSection";
import FoldersSection from "./components/FoldersSection";
import ApplicationsSection from "./components/ApplicationsSection";
import DashboardSection from "./components/DashboardSection";
import { fetchReminders } from "./api/reminders";

type NavTab = "dashboard" | "folders" | "applications" | "companies";

interface HealthResponse {
  ok: boolean;
  database?: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [crumb, setCrumb] = useState("DASHBOARD");
  const [dbStatus, setDbStatus] = useState<"checking" | "connected" | "error">("checking");
  const [dbName, setDbName] = useState<string | null>(null);
  const notifiedIds = useRef<Set<number>>(new Set());

  useEffect(() => {
    fetch("/api/health")
      .then(async (res) => {
        const data: HealthResponse = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error("DB error");
        }
        setDbStatus("connected");
        setDbName(data.database ?? null);
      })
      .catch(() => {
        setDbStatus("error");
      });
  }, []);

  // Poll due reminders every 60s while the app is open and fire browser notifications if permitted
  useEffect(() => {
    async function checkDueReminders() {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") {
        return;
      }
      try {
        const due = await fetchReminders({ status: "pending", due: true });
        for (const rem of due) {
          if (!notifiedIds.current.has(rem.id)) {
            notifiedIds.current.add(rem.id);
            new Notification(`${rem.company_name} — ${rem.job_title}`, {
              body: rem.title,
            });
          }
        }
      } catch {
        // Ignore background polling errors
      }
    }

    void checkDueReminders();
    const interval = window.setInterval(() => void checkDueReminders(), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const handleTabChange = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    setCrumb(tab.toUpperCase());
  }, []);

  return (
    <div className="grid min-h-screen grid-cols-1 md:grid-cols-[236px_1fr]">
      {/* Sidebar */}
      <aside className="flex flex-col border-b border-[#e7e8e1] bg-[#f4f4ef] px-5 py-7 md:border-b-0 md:border-r">
        <div className="mb-10 flex items-center gap-3 pl-1 md:mb-16">
          <div className="brandmark" />
          <div className="font-display text-[17px] font-extrabold tracking-[-0.8px] text-[#20221f]">
            gawd.
            <small className="font-mono-label mt-0.5 block text-[10px] font-normal tracking-[1.6px] text-[#85877f]">
              CAREER ARCHIVE
            </small>
          </div>
        </div>

        <div className="font-mono-label mb-3 pl-2.5 text-[10px] tracking-[1.5px] text-[#a1a299]">
          YOUR WORKSPACE
        </div>

        <nav className="grid gap-1.5">
          <button
            type="button"
            onClick={() => handleTabChange("dashboard")}
            className={`flex items-center gap-3 rounded-[7px] px-3 py-2.5 text-left text-[13px] transition ${
              activeTab === "dashboard"
                ? "bg-[#e9e9e1] font-bold text-[#20221f]"
                : "text-[#666960] hover:bg-[#edede6]"
            }`}
          >
            <span className="w-4 text-center text-base">◔</span>
            Dashboard
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("folders")}
            className={`flex items-center gap-3 rounded-[7px] px-3 py-2.5 text-left text-[13px] transition ${
              activeTab === "folders"
                ? "bg-[#e9e9e1] font-bold text-[#20221f]"
                : "text-[#666960] hover:bg-[#edede6]"
            }`}
          >
            <span className="w-4 text-center text-base">▧</span>
            Folders
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("applications")}
            className={`flex items-center gap-3 rounded-[7px] px-3 py-2.5 text-left text-[13px] transition ${
              activeTab === "applications"
                ? "bg-[#e9e9e1] font-bold text-[#20221f]"
                : "text-[#666960] hover:bg-[#edede6]"
            }`}
          >
            <span className="w-4 text-center text-base">↗</span>
            Applications
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("companies")}
            className={`flex items-center gap-3 rounded-[7px] px-3 py-2.5 text-left text-[13px] transition ${
              activeTab === "companies"
                ? "bg-[#e9e9e1] font-bold text-[#20221f]"
                : "text-[#666960] hover:bg-[#edede6]"
            }`}
          >
            <span className="w-4 text-center text-base">◫</span>
            Companies
          </button>
        </nav>

        <div className="mt-auto hidden pt-6 md:block">
          <div className="flex items-center gap-2.5 border-t border-[#e7e8e1] px-1 pt-4">
            <div className="font-display grid h-8 w-8 place-items-center rounded-full bg-[#deded3] text-[11px] font-semibold text-[#20221f]">
              PG
            </div>
            <div>
              <b className="block text-xs text-[#20221f]">
                {dbStatus === "connected" ? dbName ?? "job_tracker" : "PostgreSQL"}
              </b>
              <small className="block text-[10px] text-[#85877f]">
                {dbStatus === "checking" && "Connecting..."}
                {dbStatus === "connected" && "Connected"}
                {dbStatus === "error" && "Disconnected"}
              </small>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0">
        <header className="flex h-[70px] items-center justify-between border-b border-[#e7e8e1] px-6 md:px-[5.2vw]">
          <div className="font-mono-label text-[11px] text-[#9a9b92]">
            WORKSPACE&nbsp; / &nbsp;<span className="text-[#20221f]">{crumb}</span>
          </div>
          <div className="font-mono-label text-[11px] text-[#77796f]">
            {new Date().toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            }).toUpperCase()}
          </div>
        </header>

        <div className="mx-auto max-w-[1240px] px-6 py-12 md:px-[5.2vw]">
          {activeTab === "dashboard" && <DashboardSection />}
          {activeTab === "folders" && (
            <FoldersSection onBreadcrumbChange={setCrumb} />
          )}
          {activeTab === "applications" && <ApplicationsSection />}
          {activeTab === "companies" && <CompaniesSection />}

          <footer className="font-mono-label mt-12 flex justify-between border-t border-[#e7e8e1] pt-4 text-[10px] text-[#a1a299]">
            <span>GAWD / PERSONAL CAREER ARCHIVE</span>
            <span>ONE PLACE. EVERY POSSIBILITY.</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
