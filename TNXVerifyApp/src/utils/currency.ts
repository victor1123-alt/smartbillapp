type FormatNairaOptions = {
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
};

export function formatNaira(value: number, options: FormatNairaOptions = {}) {
  const amount = Number.isFinite(value) ? value : 0;
  const minimumFractionDigits = options.minimumFractionDigits ?? 2;
  const maximumFractionDigits = options.maximumFractionDigits ?? 2;

  return `₦${amount.toLocaleString(undefined, {
    minimumFractionDigits,
    maximumFractionDigits,
  })}`;
}
