import type { Folder, FolderDetailResponse, FolderInput } from "../types/folder";

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error ?? fallback;
  } catch {
    return fallback;
  }
}

export async function fetchFolders(): Promise<Folder[]> {
  const res = await fetch("/api/folders");
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load folders."));
  }
  return res.json() as Promise<Folder[]>;
}

export async function fetchFolderDetail(id: number): Promise<FolderDetailResponse> {
  const res = await fetch(`/api/folders/${id}`);
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load folder."));
  }
  return res.json() as Promise<FolderDetailResponse>;
}

export async function createFolder(input: FolderInput): Promise<Folder> {
  const res = await fetch("/api/folders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to create folder."));
  }
  return res.json() as Promise<Folder>;
}

export async function updateFolder(id: number, input: FolderInput): Promise<Folder> {
  const res = await fetch(`/api/folders/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to update folder."));
  }
  return res.json() as Promise<Folder>;
}

export async function deleteFolder(id: number): Promise<void> {
  const res = await fetch(`/api/folders/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to delete folder."));
  }
}
