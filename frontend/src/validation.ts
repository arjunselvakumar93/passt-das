export const words = (value: string) =>
  value.trim().split(/\s+/).filter(Boolean).length;
export function fileError(file: File) {
  if (!/\.(pdf|docx)$/i.test(file.name)) return "Choose a PDF or DOCX file.";
  if (!file.size) return "The selected file is empty. Choose another document.";
  if (file.size > 5 * 1024 * 1024)
    return "The selected file exceeds the 5 MB limit.";
  return "";
}
