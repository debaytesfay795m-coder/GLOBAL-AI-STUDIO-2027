import JSZip from "jszip";
import type { BotFile } from "../types";

export async function downloadProjectZip(files: BotFile[], rootFolder = "global_ai_studio_bot"): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder(rootFolder);
  if (!folder) throw new Error("Could not create zip archive.");

  for (const file of files) {
    folder.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${rootFolder}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadSingleFile(file: BotFile): void {
  const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
