"use client";

import { LOAN_PRESETS, loanPresetMatches, type LoanPreset, type LoanPresetFields } from "@/lib/loan-presets";
import { cn } from "@/lib/utils";

export function LoanPresetPicker({
  selectedId,
  fields,
  principal,
  onSelect,
}: {
  selectedId: string | null;
  fields: LoanPresetFields;
  principal: number;
  onSelect: (preset: LoanPreset) => void;
}) {
  const selected = LOAN_PRESETS.find((preset) => preset.id === selectedId);
  const matches = selected ? loanPresetMatches(selected, fields) : false;

  return (
    <section className="grid gap-2 border-t pt-4">
      <h3 className="text-sm font-bold">الگوها</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="الگوی وام">
        {LOAN_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={selectedId === preset.id && matches}
            onClick={() => onSelect(preset)}
            className={cn(
              "min-h-11 min-w-0 rounded-lg border px-2 py-2 text-center text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              selectedId === preset.id && matches
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card hover:border-primary/50 hover:bg-primary/5",
            )}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div role="status" aria-live="polite" className="text-xs leading-6 text-muted-foreground">
        {selected ? (
          <>
            <p>{matches ? `الگوی «${selected.label}» اعمال شد.` : `الگوی «${selected.label}» را شخصی‌سازی کرده‌اید.`} {selected.description}</p>
            {principal <= 0 || fields.installmentCount <= 0 ? (
              <p>برای محاسبه مبلغ قسط، {principal <= 0 ? "اصل مبلغ وام" : ""}{principal <= 0 && fields.installmentCount <= 0 ? " و " : ""}{fields.installmentCount <= 0 ? "مدت وام" : ""} را وارد کنید.</p>
            ) : null}
          </>
        ) : (
          <p>یک الگو انتخاب کنید تا شرایط آن در فرم اعمال شود؛ مبلغ وام را خودتان وارد کنید.</p>
        )}
      </div>
    </section>
  );
}
