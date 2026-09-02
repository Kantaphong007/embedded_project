/**
 * Formats time into Thai 24-hour style: "HH.mm น." (00.00 - 23.59)
 */
export const formatThaiTime = (timeStr?: string, includeSuffix: boolean = true): string => {
  if (!timeStr) return '';
  // Convert "08:00" to "08.00"
  const formatted = timeStr.trim().replace(':', '.');
  return includeSuffix ? `${formatted} น.` : formatted;
};

export const formatThaiTimestamp = (isoString?: string): string => {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return '';
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}.${minutes} น.`;
};
