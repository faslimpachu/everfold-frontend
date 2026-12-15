'use client';

/**
 * Generic, config-driven CRUD for simple back-office resources. The server enforces
 * permissions and validation; this UI just renders fields and surfaces server errors.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, PhoneInput, Select, Textarea } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/misc';
import { Dialog } from '@/components/ui/overlays';
import { api, ApiError, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { PageHeader } from './shell';

export type FieldType = 'text' | 'phone' | 'textarea' | 'number' | 'decimal' | 'boolean' | 'select' | 'json' | 'datetime' | 'date' | 'image' | 'ref' | 'multiref' | 'color';

export interface FieldDef {
  name: string;
  label: string;
  type?: FieldType;
  options?: { value: string | number; label: string }[];
  /** for ref/multiref: endpoint returning items with id + labelKey */
  ref?: { endpoint: string; labelKey: string };
  required?: boolean;
  help?: string;
  readOnly?: boolean;
  list?: boolean;
  defaultValue?: unknown;
}

export interface ResourceConfig {
  key: string;
  title: string;
  description?: string;
  endpoint: string; // e.g. /admin/coupons/
  fields: FieldDef[];
  searchable?: boolean;
  readOnly?: boolean;
  rowLinks?: (row: Row) => { href: string; label: string }[];
  filterParam?: { name: string; label: string };
  /** Single-object endpoint (GET/PUT), e.g. site settings */
  singleton?: boolean;
}

export type Row = Record<string, unknown> & { id: number };

function display(value: unknown, field: FieldDef, refs: Record<string, Row[]>): string {
  if (value === null || value === undefined || value === '') return '-';
  if (field.type === 'boolean') return value ? 'Yes' : 'No';
  if (field.type === 'datetime') return formatDateTime(String(value));
  if (field.type === 'select') return String(field.options?.find((o) => o.value === value)?.label ?? value);
  if (field.type === 'ref') {
    const r = refs[field.name]?.find((x) => x.id === value);
    return r ? String(r[field.ref!.labelKey]) : String(value);
  }
  if (field.type === 'json') return JSON.stringify(value).slice(0, 60);
  if (field.type === 'image') return value ? 'Image' : '-';
  const s = String(value);
  return s.length > 80 ? `${s.slice(0, 80)}…` : s;
}

function useRefs(fields: FieldDef[]) {
  const refFields = fields.filter((f) => (f.type === 'ref' || f.type === 'multiref') && f.ref);
  return useQuery({
    queryKey: ['admin-refs', refFields.map((f) => f.ref!.endpoint).join(',')],
    queryFn: async () => {
      const out: Record<string, Row[]> = {};
      for (const f of refFields) {
        const data = await api<{ results?: Row[] } | Row[]>(`${f.ref!.endpoint}${f.ref!.endpoint.includes('?') ? '&' : '?'}page_size=100`);
        out[f.name] = Array.isArray(data) ? data : data.results ?? [];
      }
      return out;
    },
    enabled: refFields.length > 0,
    staleTime: 60_000,
  });
}

function toPayload(values: Record<string, unknown>, fields: FieldDef[]): Record<string, unknown> | FormData {
  const hasFile = fields.some((f) => f.type === 'image' && values[f.name] instanceof File);
  const clean: Record<string, unknown> = {};
  for (const f of fields) {
    if (f.readOnly || !(f.name in values)) continue;
    let v = values[f.name];
    if (f.type === 'image' && !(v instanceof File)) {
      if (values[`${f.name}__clear`] === true) clean[`${f.name}__clear`] = '1';
      continue;
    }
    if (f.type === 'json' && typeof v === 'string') {
      try {
        v = v.trim() ? JSON.parse(v) : f.defaultValue ?? {};
      } catch {
        throw new Error(`${f.label}: invalid JSON`);
      }
    }
    if ((f.type === 'number' || f.type === 'decimal' || f.type === 'ref' || f.type === 'datetime' || f.type === 'date') && v === '') v = null;
    clean[f.name] = v;
  }
  if (!hasFile) return clean;
  const form = new FormData();
  for (const [k, v] of Object.entries(clean)) {
    if (v === null || v === undefined) continue;
    if (v instanceof File) form.append(k, v);
    else if (Array.isArray(v)) v.forEach((x) => form.append(k, String(x)));
    else if (typeof v === 'object') form.append(k, JSON.stringify(v));
    else form.append(k, String(v));
  }
  return form;
}

export function ResourceForm({ config, initial, onDone }: { config: ResourceConfig; initial: Row | null; onDone: () => void }) {
  const refs = useRefs(config.fields);
  const [values, setValues] = useState<Record<string, unknown>>(() => {
    const v: Record<string, unknown> = {};
    for (const f of config.fields) {
      const raw = initial ? initial[f.name] : f.defaultValue ?? (f.type === 'boolean' ? false : f.type === 'multiref' ? [] : '');
      v[f.name] = f.type === 'json' ? JSON.stringify(raw ?? f.defaultValue ?? {}, null, 2) : f.type === 'datetime' && raw ? String(raw).slice(0, 16) : raw ?? '';
    }
    return v;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setValues((s) => ({ ...s, [k]: v }));

  const submit = async () => {
    setBusy(true);
    setErrors({});
    try {
      const body = toPayload(values, config.fields);
      const url = config.singleton ? config.endpoint : initial ? `${config.endpoint}${initial.id}/` : config.endpoint;
      await api(url, { method: config.singleton ? 'PUT' : initial ? 'PATCH' : 'POST', body: body as Record<string, unknown> });
      toast.success('Saved');
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k, Array.isArray(v) ? String(v[0]) : String(v)])));
      }
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {config.fields
        .filter((f) => !f.readOnly)
        .map((f) => {
          const id = `rf-${f.name}`;
          const v = values[f.name];
          let control: React.ReactNode;
          switch (f.type) {
            case 'textarea':
            case 'json':
              control = <Textarea id={id} rows={f.type === 'json' ? 6 : 4} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} className={f.type === 'json' ? 'font-mono text-xs' : ''} />;
              break;
            case 'boolean':
              control = (
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input id={id} type="checkbox" className="size-5" checked={Boolean(v)} onChange={(e) => set(f.name, e.target.checked)} /> {f.label}
                </label>
              );
              break;
            case 'select':
              control = (
                <Select id={id} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)}>
                  <option value="">-</option>
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              );
              break;
            case 'ref':
              control = (
                <Select id={id} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value ? Number(e.target.value) : '')}>
                  <option value="">-</option>
                  {refs.data?.[f.name]?.map((r) => (
                    <option key={r.id} value={r.id}>
                      {String(r[f.ref!.labelKey])}
                    </option>
                  ))}
                </Select>
              );
              break;
            case 'multiref': {
              const selected = new Set((v as number[]) ?? []);
              control = (
                <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-lg border border-border p-2">
                  {refs.data?.[f.name]?.map((r) => (
                    <label key={r.id} className="flex items-center gap-1.5 text-sm">
                      <input
                        type="checkbox"
                        checked={selected.has(r.id)}
                        onChange={(e) => {
                          const next = new Set(selected);
                          if (e.target.checked) next.add(r.id);
                          else next.delete(r.id);
                          set(f.name, [...next]);
                        }}
                      />
                      {String(r[f.ref!.labelKey])}
                    </label>
                  ))}
                </div>
              );
              break;
            }
            case 'image':
              control = (
                <ImageInput
                  id={id}
                  value={v}
                  cleared={values[`${f.name}__clear`] === true}
                  canRemove={!f.required}
                  onPick={(file) => {
                    set(f.name, file ?? '');
                    set(`${f.name}__clear`, false);
                  }}
                  onRemove={(remove) => set(`${f.name}__clear`, remove)}
                />
              );
              break;
            case 'phone':
              // saved as +91XXXXXXXXXX (blank stays blank); the box shows the 10 digits after the fixed +91
              control = <PhoneInput id={id} value={String(v ?? '')} required={f.required} onChange={(e) => set(f.name, e.target.value ? `+91${e.target.value}` : '')} />;
              break;
            case 'color':
              control = (
                <div className="flex gap-2">
                  <input type="color" value={String(v || '#000000')} onChange={(e) => set(f.name, e.target.value.toUpperCase())} className="h-11 w-14 rounded border border-border" aria-label={f.label} />
                  <Input id={id} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} />
                </div>
              );
              break;
            default:
              control = (
                <Input
                  id={id}
                  type={f.type === 'number' || f.type === 'decimal' ? 'number' : f.type === 'datetime' ? 'datetime-local' : f.type === 'date' ? 'date' : 'text'}
                  step={f.type === 'decimal' ? '0.01' : undefined}
                  value={String(v ?? '')}
                  required={f.required}
                  onChange={(e) => set(f.name, e.target.value)}
                />
              );
          }
          return f.type === 'boolean' ? (
            <div key={f.name}>
              {control}
              {errors[f.name] && <p className="text-xs text-destructive">{errors[f.name]}</p>}
            </div>
          ) : (
            <Field key={f.name} label={f.label} htmlFor={id} error={errors[f.name]} hint={f.help}>
              {control}
            </Field>
          );
        })}
      <Button type="submit" loading={busy}>
        Save
      </Button>
    </form>
  );
}

export function ResourcePage({ config, filterValue }: { config: ResourceConfig; filterValue?: string | null }) {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null | 'new'>(null);
  const refs = useRefs(config.fields);
  const params = new URLSearchParams({ page: String(page) });
  if (q) params.set('search', q);
  if (config.filterParam && filterValue) params.set(config.filterParam.name, filterValue);
  const list = useQuery({
    queryKey: ['admin', config.key, params.toString()],
    queryFn: () => api<{ count: number; results: Row[] } | Row[]>(`${config.endpoint}?${params.toString()}`),
  });
  const rows: Row[] = Array.isArray(list.data) ? list.data : list.data?.results ?? [];
  const count = Array.isArray(list.data) ? rows.length : list.data?.count ?? 0;
  const columns = config.fields.filter((f) => f.list);
  const done = () => {
    setEditing(null);
    void qc.invalidateQueries({ queryKey: ['admin', config.key] });
  };
  const remove = async (row: Row) => {
    if (!window.confirm('Delete this item? This is recorded in the audit log.')) return;
    try {
      await api(`${config.endpoint}${row.id}/`, { method: 'DELETE' });
      done();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title={config.title}
        description={config.description}
        actions={
          !config.readOnly && (
            <Button onClick={() => setEditing('new')}>
              <Plus /> Add
            </Button>
          )
        }
      />
      {config.searchable && (
        <form
          className="mb-4 flex max-w-md gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void list.refetch();
          }}
        >
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search" />
          <Button type="submit" variant="outline" size="icon" aria-label="Search">
            <Search />
          </Button>
        </form>
      )}
      {list.isLoading ? (
        <Skeleton className="h-48" />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="Nothing here yet" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-border bg-secondary/50 text-left text-xs tracking-wide text-muted-foreground">
              <tr>
                {columns.map((c) => (
                  <th key={c.name} className="px-3 py-2.5 font-medium">
                    {c.label}
                  </th>
                ))}
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.id}>
                  {columns.map((c) => (
                    <td key={c.name} className="px-3 py-2.5 align-top">
                      {display(row[c.name], c, refs.data ?? {})}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-3 py-1.5 text-right">
                    {config.rowLinks?.(row).map((l) => (
                      <Button key={l.href} asChild variant="ghost" size="sm">
                        <Link href={l.href}>{l.label}</Link>
                      </Button>
                    ))}
                    {!config.readOnly && (
                      <>
                        <Button variant="ghost" size="icon-sm" aria-label="Edit" onClick={() => setEditing(row)}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" aria-label="Delete" onClick={() => remove(row)}>
                          <Trash2 />
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {count > rows.length && !Array.isArray(list.data) && (
        <div className="mt-3 flex items-center gap-2 text-sm">
          <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {Math.ceil(count / 24)}
          </span>
          <Button variant="outline" size="sm" disabled={page * 24 >= count} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title={editing === 'new' ? `Add ${config.title.toLowerCase()}` : `Edit`} className="max-w-2xl">
        {editing !== null && (
          <ResourceForm
            config={{ ...config, fields: config.fields.map((f) => (config.filterParam && f.name === config.filterParam.name && filterValue && editing === 'new' ? { ...f, defaultValue: Number(filterValue) } : f)) }}
            initial={editing === 'new' ? null : editing}
            onDone={done}
          />
        )}
      </Dialog>
    </div>
  );
}

/** Image field: current image, preview of a newly picked file, replace and (for optional images) remove. */
function ImageInput({ id, value, cleared, canRemove, onPick, onRemove }: { id: string; value: unknown; cleared: boolean; canRemove: boolean; onPick: (f: File | null) => void; onRemove: (remove: boolean) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const current = typeof value === 'string' && value ? value : null;
  const shown = preview ?? (cleared ? null : current);
  return (
    <div className="flex items-start gap-4">
      <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-secondary">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" className="size-full object-cover" />
        ) : (
          <span className="px-2 text-center text-[11px] text-muted-foreground">{cleared ? 'Will be removed' : 'No image'}</span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <Input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            setPreview(file ? URL.createObjectURL(file) : null);
            onPick(file);
          }}
        />
        <p className="text-xs text-muted-foreground">JPG, PNG or WebP. {current ? 'Choose a file to replace the current image.' : ''}</p>
        {canRemove && current && !preview && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4" checked={cleared} onChange={(e) => onRemove(e.target.checked)} />
            Remove image
          </label>
        )}
      </div>
    </div>
  );
}
