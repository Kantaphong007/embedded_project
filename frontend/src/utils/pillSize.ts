export const PILL_SIZE_OPTIONS = [
  { value: 8, label: 'ทรงกลม ขนาดไม่เกิน 8 mm' },
  { value: 13, label: 'ทรงกลม ขนาดไม่เกิน 13 mm' },
  { value: 15, label: 'ทรงกลม ขนาดไม่เกิน 15 mm' },
  { value: 25, label: 'ทรงรี/แคปซูล ขนาดไม่เกิน 25 mm' },
] as const;

export const isPillSizeOption = (value: number) => PILL_SIZE_OPTIONS.some(option => option.value === value);

export function pillSizeLabel(value?: number | null): string {
  if (value == null) return '';
  return PILL_SIZE_OPTIONS.find(option => option.value === value)?.label || `ขนาดเดิม: ${value} mm`;
}
