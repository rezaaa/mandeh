"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { parseMoney, formatNumber } from "@/lib/format";

/** Text input that live-formats Toman amounts with Persian digit grouping. */
export function MoneyInput({
  name,
  defaultValue,
  placeholder,
  required,
  value,
  onValueChange,
}: {
  name: string;
  defaultValue?: number;
  placeholder?: string;
  required?: boolean;
  value?: number;
  onValueChange?: (value: number) => void;
}) {
  const [uncontrolledDisplay, setUncontrolledDisplay] = useState(
    defaultValue ? formatNumber(defaultValue) : "",
  );
  const isControlled = value !== undefined;
  const display = isControlled
    ? value
      ? formatNumber(value)
      : ""
    : uncontrolledDisplay;

  return (
    <div className="relative" dir="ltr">
      <Input
        name={name}
        dir="ltr"
        inputMode="numeric"
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        value={display}
        onChange={(e) => {
          const n = parseMoney(e.target.value);
          if (!isControlled) setUncontrolledDisplay(n ? formatNumber(n) : "");
          onValueChange?.(n);
        }}
        className="text-right pl-16 pr-3 tabular-fa"
      />
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-muted-foreground">
        تومان
      </span>
    </div>
  );
}
