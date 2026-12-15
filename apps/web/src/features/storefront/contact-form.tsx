'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, Input, PhoneInput, Select, Textarea } from '@/components/ui/form-controls';
import { api, errorMessage } from '@/lib/api';

export const CONTACT_TOPICS = [
  { value: 'order', label: 'An existing order' },
  { value: 'design', label: 'Help with a design' },
  { value: 'bulk', label: 'Corporate or bulk orders' },
  { value: 'partnership', label: 'Partnerships and press' },
  { value: 'other', label: 'Something else' },
] as const;

const schema = z.object({
  topic: z.enum(['order', 'design', 'bulk', 'partnership', 'other']),
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().email('Enter a valid email'),
  phone: z.union([z.literal(''), z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number')]).optional(),
  order_number: z.string().trim().max(32).optional().or(z.literal('')),
  message: z.string().trim().min(10, 'Tell us a little more (at least 10 characters)').max(3000),
  website: z.string().optional(), // spam trap, hidden from people
});
type Values = z.infer<typeof schema>;

export function ContactForm() {
  const [sent, setSent] = useState<string | null>(null);
  const { register, handleSubmit, formState, watch, reset } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { topic: 'order' } });
  const topic = watch('topic');

  if (sent)
    return (
      <div className="rounded-[24px] bg-secondary p-8 md:p-12" role="status" data-testid="contact-sent">
        <CheckCircle2 className="size-9 text-success" aria-hidden />
        <p className="mt-6 font-display text-3xl leading-tight md:text-4xl">Thank you, {sent}.</p>
        <p className="mt-3 max-w-md text-[15.5px] leading-relaxed text-muted-foreground">Your message is with our team. We reply by email within one working day.</p>
        <button
          type="button"
          className="mt-8 text-[14px] font-medium underline underline-offset-4"
          onClick={() => {
            reset({ topic: 'order' });
            setSent(null);
          }}
        >
          Send another message
        </button>
      </div>
    );

  return (
    <form
      className="grid gap-5 rounded-[24px] bg-secondary p-6 md:p-10 [&_input]:bg-background [&_select]:bg-background [&_textarea]:bg-background"
      noValidate
      onSubmit={handleSubmit(async (values) => {
        try {
          await api('/contact/', { method: 'POST', body: values });
          setSent(values.name.split(' ')[0] ?? values.name);
        } catch (err) {
          toast.error(errorMessage(err));
        }
      })}
      data-testid="contact-form"
    >
      <div>
        <p className="text-[20px] font-medium tracking-[-0.02em]">Send us a message</p>
        <p className="mt-1 text-[14px] text-muted-foreground">Fields marked optional can be left blank.</p>
      </div>
      <Field label="What is it about?" htmlFor="c-topic">
        <Select id="c-topic" {...register('topic')}>
          {CONTACT_TOPICS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="c-name" error={formState.errors.name?.message}>
          <Input id="c-name" autoComplete="name" {...register('name')} aria-invalid={Boolean(formState.errors.name)} />
        </Field>
        <Field label="Email" htmlFor="c-email" error={formState.errors.email?.message}>
          <Input id="c-email" type="email" autoComplete="email" {...register('email')} aria-invalid={Boolean(formState.errors.email)} />
        </Field>
        <Field label="Mobile (optional)" htmlFor="c-phone">
          <PhoneInput id="c-phone" {...register('phone')} />
        </Field>
        <Field label={topic === 'order' ? 'Order number' : 'Order number (optional)'} htmlFor="c-order">
          <Input id="c-order" placeholder={topic === 'order' ? 'e.g. CAL1234ABCD' : undefined} {...register('order_number')} />
        </Field>
      </div>
      <Field label="Message" htmlFor="c-msg" error={formState.errors.message?.message}>
        <Textarea
          id="c-msg"
          rows={6}
          placeholder={topic === 'bulk' ? 'How many calendars, your company name, and when you need them.' : 'How can we help?'}
          {...register('message')}
          aria-invalid={Boolean(formState.errors.message)}
        />
      </Field>
      {/* spam trap: hidden from people and screen readers */}
      <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
        <label htmlFor="c-website">Website</label>
        <input id="c-website" tabIndex={-1} autoComplete="off" {...register('website')} />
      </div>
      <div className="flex flex-wrap items-center gap-4 pt-1">
        <Button type="submit" size="lg" loading={formState.isSubmitting} data-testid="contact-submit">
          Send message
        </Button>
        <p className="text-[13px] text-muted-foreground">We reply within one working day.</p>
      </div>
    </form>
  );
}
