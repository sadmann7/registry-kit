"use client";

import {
  NumberInputControl as NumberFieldControlPrimitive,
  NumberInputDecrement as NumberFieldDecrementPrimitive,
  NumberInputGroup as NumberFieldGroupPrimitive,
  NumberInputIncrement as NumberFieldIncrementPrimitive,
  NumberInput as NumberFieldPrimitive,
} from "@ui-sdk/react/number-input";
import { cn } from "cn";
import * as React from "react";

import { IconPlaceholder } from "@/registry/icons/icon-placeholder";

function NumberField({
  className,
  ...props
}: React.ComponentProps<typeof NumberFieldPrimitive>) {
  // The root's last child is UI SDK's hidden input, so a closing description
  // would otherwise pick up the margin shadcn gives a second-to-last one.
  return (
    <NumberFieldPrimitive
      className={cn(
        "cn-number-field flex w-fit flex-col [&>[data-slot=field-description]:nth-last-child(2)]:mt-0",
        className,
      )}
      {...props}
    />
  );
}

function NumberFieldGroup({
  className,
  ...props
}: React.ComponentProps<typeof NumberFieldGroupPrimitive>) {
  return (
    <NumberFieldGroupPrimitive
      className={cn(
        "cn-number-field-group flex w-fit items-stretch",
        className,
      )}
      {...props}
    />
  );
}

function NumberFieldInput({
  className,
  ...props
}: React.ComponentProps<typeof NumberFieldControlPrimitive>) {
  return (
    <NumberFieldControlPrimitive
      className={cn("cn-number-field-input min-w-0 tabular-nums", className)}
      {...props}
    />
  );
}

function NumberFieldDecrement({
  className,
  children,
  ...props
}: React.ComponentProps<typeof NumberFieldDecrementPrimitive>) {
  return (
    <NumberFieldDecrementPrimitive
      aria-label="Decrease"
      className={cn(
        "cn-number-field-button inline-flex shrink-0 items-center justify-center",
        className,
      )}
      {...props}
    >
      {children ?? (
        <IconPlaceholder
          lucide="MinusIcon"
          tabler="IconMinus"
          hugeicons="MinusSignIcon"
          phosphor="MinusIcon"
          remixicon="RiSubtractLine"
        />
      )}
    </NumberFieldDecrementPrimitive>
  );
}

function NumberFieldIncrement({
  className,
  children,
  ...props
}: React.ComponentProps<typeof NumberFieldIncrementPrimitive>) {
  return (
    <NumberFieldIncrementPrimitive
      aria-label="Increase"
      className={cn(
        "cn-number-field-button inline-flex shrink-0 items-center justify-center",
        className,
      )}
      {...props}
    >
      {children ?? (
        <IconPlaceholder
          lucide="PlusIcon"
          tabler="IconPlus"
          hugeicons="PlusSignIcon"
          phosphor="PlusIcon"
          remixicon="RiAddLine"
        />
      )}
    </NumberFieldIncrementPrimitive>
  );
}

function NumberFieldAddon({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="number-field-addon"
      className={cn(
        "cn-number-field-addon flex shrink-0 items-center justify-center",
        className,
      )}
      {...props}
    />
  );
}

function NumberFieldStepper({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="number-field-stepper"
      className={cn(
        "cn-number-field-stepper flex shrink-0 flex-col",
        className,
      )}
      {...props}
    >
      <NumberFieldIncrement>
        <IconPlaceholder
          lucide="ChevronUpIcon"
          tabler="IconChevronUp"
          hugeicons="ArrowUp01Icon"
          phosphor="CaretUpIcon"
          remixicon="RiArrowUpSLine"
        />
      </NumberFieldIncrement>
      <NumberFieldDecrement>
        <IconPlaceholder
          lucide="ChevronDownIcon"
          tabler="IconChevronDown"
          hugeicons="ArrowDown01Icon"
          phosphor="CaretDownIcon"
          remixicon="RiArrowDownSLine"
        />
      </NumberFieldDecrement>
    </div>
  );
}

export {
  NumberField,
  NumberFieldAddon,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldStepper,
};
