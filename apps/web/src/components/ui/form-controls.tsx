import * as LabelPrimitive from '@radix-ui/react-label';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'flex h-12 w-full rounded-xl border border-border bg-card px-4 text-base text-foreground transition-colors placeholder:text-muted-foreground/70 hover:border-foreground/25 focus-visible:border-foreground/40 focus-visible:ring-4 focus-visible:ring-foreground/[0.06] focus-visible:ring-offset-0 disabled:opacity-60 md:text-sm',
      'aria-[invalid=true]:border-destructive',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

/**
 * The 10 national digits of an Indian mobile, from anything typed or pasted: "+91 98765 43210",
 * "919876543210", "09876543210" and "98765-43210" all give "9876543210". Never more than 10 digits.
 */
export function nationalMobile(value: string | null | undefined) {
  let digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length > 10 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/**
 * Mobile number field used everywhere: a fixed +91 inside the box, digits only, at most 10.
 * Works controlled (value / onChange) and with react-hook-form's register: the typed value is cleaned
 * before onChange runs, so the form always holds the 10 national digits. (No maxLength attribute on purpose:
 * it would cut a pasted "+91 98765 43210" before it could be cleaned.)
 */
export const PhoneInput = React.forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>>(
  ({ className, value, onChange, placeholder = '98765 43210', ...props }, ref) => (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 flex select-none items-center gap-2 pl-4 text-base font-medium text-foreground md:text-sm"
      >
        +91
        <span className="h-5 w-px bg-border" />
      </span>
      <Input
        ref={ref}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        pattern="[6-9][0-9]{9}"
        title="10-digit mobile number starting with 6, 7, 8 or 9"
        placeholder={placeholder}
        className={cn('pl-[4.1rem] tabular-nums tracking-[0.02em]', className)}
        {...(value !== undefined ? { value: nationalMobile(String(value)) } : {})}
        onChange={(e) => {
          const clean = nationalMobile(e.target.value);
          if (e.target.value !== clean) e.target.value = clean;
          onChange?.(e);
        }}
        {...props}
      />
    </div>
  ),
);
PhoneInput.displayName = 'PhoneInput';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn('flex min-h-[96px] w-full rounded-xl border border-border bg-card px-4 py-3 text-base transition-colors placeholder:text-muted-foreground/70 hover:border-foreground/25 focus-visible:border-foreground/40 focus-visible:ring-4 focus-visible:ring-foreground/[0.06] focus-visible:ring-offset-0 md:text-sm', className)}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, children, ...props }, ref) => (
  <select ref={ref} className={cn('flex h-12 w-full rounded-xl border border-border bg-card px-4 text-base transition-colors hover:border-foreground/25 focus-visible:border-foreground/40 focus-visible:ring-4 focus-visible:ring-foreground/[0.06] focus-visible:ring-offset-0 md:text-sm', className)} {...props}>
    {children}
  </select>
));
Select.displayName = 'Select';

export const Label = React.forwardRef<React.ElementRef<typeof LabelPrimitive.Root>, React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>>(
  ({ className, ...props }, ref) => <LabelPrimitive.Root ref={ref} className={cn('text-[13px] font-medium leading-none text-foreground', className)} {...props} />,
);
Label.displayName = 'Label';

export function Field({ label, htmlFor, error, hint, children, className }: { label: string; htmlFor: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export const Switch = React.forwardRef<React.ElementRef<typeof SwitchPrimitive.Root>, React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>>(
  ({ className, ...props }, ref) => (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn('peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent bg-muted transition-colors data-[state=checked]:bg-primary', className)}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-5" />
    </SwitchPrimitive.Root>
  ),
);
Switch.displayName = 'Switch';

export function Checkbox({ id, checked, onChange, children, className }: { id: string; checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; className?: string }) {
  return (
    <label htmlFor={id} className={cn('flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-snug', className)}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[rgb(var(--primary))]" />
      <span>{children}</span>
    </label>
  );
}
