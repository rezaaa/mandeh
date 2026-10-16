"use client";

import { Input } from "@/components/ui/input";

/** Free-form decimal input (grams, coins, BTC). Accepts Persian digits and ٫ or / as separator. */
export function DecimalInput({
  name,
  defaultValue,
  unit,
  placeholder,
  required,
}: {
  name: string;
  defaultValue?: number | string;
  unit?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div className="relative" dir="ltr">
      <Input
        name={name}
        dir="ltr"
        inputMode="decimal"
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue === undefined ? "" : String(defaultValue)}
        className={unit ? "pl-14 text-right tabular-fa" : "text-right tabular-fa"}
      />
      {unit && (
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-muted-foreground">
          {unit}
        </span>
      )}
    </div>
  );
}
