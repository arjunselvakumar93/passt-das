export const words = (value: string) =>
  value.trim().split(/\s+/).filter(Boolean).length;
export function fileError(file: File) {
  if (!/\.(pdf|docx)$/i.test(file.name)) return "Choose a PDF or DOCX file.";
  if (!file.size || file.size > 5 * 1024 * 1024)
    return "Choose a non-empty file under 5 MB.";
  return "";
}
