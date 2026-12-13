import { supabase } from "../utils/supabase";
import type {
  Folder,
  FolderAncestor,
  FolderApplication,
  FolderDetailResponse,
  FolderInput,
  FolderTone,
} from "../types/folder";

function normalizeOptional(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildPathAndDepth(
  folder: { id: number; name: string; parent_folder_id: number | null },
  byId: Map<number, { id: number; name: string; parent_folder_id: number | null }>
): { path: string; depth: number } {
  const names: string[] = [folder.name];
  let currParent = folder.parent_folder_id;
  let guard = 0;

  while (currParent !== null && guard < 50) {
    const parent = byId.get(currParent);
    if (!parent) break;
    names.unshift(parent.name);
    currParent = parent.parent_folder_id;
    guard++;
  }

  return { path: names.join(" / "), depth: names.length - 1 };
}

export async function fetchFolders(): Promise<Folder[]> {
  const [{ data: folderRows, error: folderErr }, { data: appRows, error: appErr }] =
    await Promise.all([
      supabase.from("folders").select("*").order("name", { ascending: true }),
      supabase.from("applications").select("id, folder_id"),
    ]);

  if (folderErr) throw new Error(folderErr.message || "Failed to load folders.");
  if (appErr) throw new Error(appErr.message || "Failed to load folder counts.");

  const rawFolders = (folderRows ?? []).map((r) => ({
    id: Number(r.id),
    name: r.name as string,
    parent_folder_id: r.parent_folder_id !== null ? Number(r.parent_folder_id) : null,
    description: (r.description as string | null) ?? null,
    tone: ((r.tone as FolderTone) || "yellow") as FolderTone,
    created_at: r.created_at as string,
    updated_at: r.updated_at as string,
  }));

  const byId = new Map(rawFolders.map((f) => [f.id, f]));
  const subCount = new Map<number, number>();
  const appCount = new Map<number, number>();

  for (const f of rawFolders) {
    if (f.parent_folder_id !== null) {
      subCount.set(f.parent_folder_id, (subCount.get(f.parent_folder_id) ?? 0) + 1);
    }
  }
  for (const a of appRows ?? []) {
    if (a.folder_id !== null) {
      const fid = Number(a.folder_id);
      appCount.set(fid, (appCount.get(fid) ?? 0) + 1);
    }
  }

  return rawFolders
    .map((f) => {
      const { path, depth } = buildPathAndDepth(f, byId);
      return {
        ...f,
        path,
        depth,
        subfolder_count: subCount.get(f.id) ?? 0,
        application_count: appCount.get(f.id) ?? 0,
      };
    })
    .sort((a, b) => (a.depth ?? 0) - (b.depth ?? 0) || (a.path ?? "").localeCompare(b.path ?? ""));
}

export async function fetchFolderDetail(id: number): Promise<FolderDetailResponse> {
  const all = await fetchFolders();
  const byId = new Map(all.map((f) => [f.id, f]));
  const folder = byId.get(id);

  if (!folder) {
    throw new Error("Folder not found.");
  }

  const ancestors: FolderAncestor[] = [];
  let curr: Folder | undefined = folder;
  let guard = 0;
  while (curr && guard < 50) {
    ancestors.unshift({
      id: curr.id,
      name: curr.name,
      parent_folder_id: curr.parent_folder_id,
    });
    curr = curr.parent_folder_id !== null ? byId.get(curr.parent_folder_id) : undefined;
    guard++;
  }

  const subfolders = all.filter((f) => f.parent_folder_id === id);

  const { data: appRows, error: appErr } = await supabase
    .from("applications")
    .select(
      "id, job_title, application_type, current_status, applied_date, expected_response_date, job_url, company_id, companies(name)"
    )
    .eq("folder_id", id)
    .order("applied_date", { ascending: false })
    .order("id", { ascending: false });

  if (appErr) {
    throw new Error(appErr.message || "Failed to load folder applications.");
  }

  const applications: FolderApplication[] = (appRows ?? []).map((row) => {
    const comp = row.companies as unknown as { name?: string } | null;
    return {
      id: Number(row.id),
      job_title: row.job_title as string,
      application_type: row.application_type as string,
      current_status: row.current_status as string,
      applied_date: row.applied_date as string,
      expected_response_date: (row.expected_response_date as string | null) ?? null,
      job_url: (row.job_url as string | null) ?? null,
      company_id: Number(row.company_id),
      company_name: comp?.name ?? "Unknown",
    };
  });

  return { folder, ancestors, subfolders, applications };
}

export async function createFolder(input: FolderInput): Promise<Folder> {
  const name = input.name.trim();
  if (!name) throw new Error("Folder name is required.");

  const { data, error } = await supabase
    .from("folders")
    .insert({
      name,
      parent_folder_id: input.parent_folder_id ?? null,
      description: normalizeOptional(input.description),
      tone: input.tone ?? "yellow",
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(`A folder named "${name}" already exists in this location.`);
    }
    throw new Error(error.message || "Failed to create folder.");
  }

  return {
    id: Number(data.id),
    name: data.name as string,
    parent_folder_id: data.parent_folder_id !== null ? Number(data.parent_folder_id) : null,
    description: (data.description as string | null) ?? null,
    tone: (data.tone as FolderTone) ?? "yellow",
    subfolder_count: 0,
    application_count: 0,
    created_at: data.created_at as string,
    updated_at: data.updated_at as string,
  };
}

export async function updateFolder(id: number, input: FolderInput): Promise<Folder> {
  const name = input.name.trim();
  if (!name) throw new Error("Folder name is required.");

  const { data, error } = await supabase
    .from("folders")
    .update({
      name,
      parent_folder_id: input.parent_folder_id ?? null,
      description: normalizeOptional(input.description),
      tone: input.tone ?? "yellow",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(`A folder named "${name}" already exists in the target location.`);
    }
    throw new Error(error.message || "Failed to update folder.");
  }

  return {
    id: Number(data.id),
    name: data.name as string,
    parent_folder_id: data.parent_folder_id !== null ? Number(data.parent_folder_id) : null,
    description: (data.description as string | null) ?? null,
    tone: (data.tone as FolderTone) ?? "yellow",
    subfolder_count: 0,
    application_count: 0,
    created_at: data.created_at as string,
    updated_at: data.updated_at as string,
  };
}

export async function deleteFolder(id: number): Promise<void> {
  const { error } = await supabase.from("folders").delete().eq("id", id);

  if (error) {
    if (error.code === "23503") {
      throw new Error(
        "Cannot delete this folder because it still contains subfolders or applications."
      );
    }
    throw new Error(error.message || "Failed to delete folder.");
  }
}
