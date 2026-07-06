"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { parseMoney } from "@/lib/format";
import { toFaDigits } from "@/lib/jalali";

/** Plain integer input shown with Persian digits (no grouping). */
export function NumberInput({
  name,
  defaultValue,
  max,
  placeholder,
  required,
  value,
  onValueChange,
}: {
  name: string;
  defaultValue?: number;
  max?: number;
  placeholder?: string;
  required?: boolean;
  value?: number;
  onValueChange?: (value: number) => void;
}) {
  const [uncontrolledDisplay, setUncontrolledDisplay] = useState(
    defaultValue !== undefined ? toFaDigits(defaultValue) : "",
  );
  const isControlled = value !== undefined;
  const display = isControlled
    ? value
      ? toFaDigits(value)
      : ""
    : uncontrolledDisplay;

  return (
    <Input
      name={name}
      dir="ltr"
      inputMode="numeric"
      autoComplete="off"
      required={required}
      placeholder={placeholder}
      value={display}
      onChange={(e) => {
        let n = parseMoney(e.target.value);
        if (max !== undefined && n > max) n = max;
        if (!isControlled) setUncontrolledDisplay(n ? toFaDigits(n) : "");
        onValueChange?.(n);
      }}
      className="text-right tabular-fa"
    />
  );
}
