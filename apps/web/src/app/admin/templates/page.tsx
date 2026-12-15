"use client";

import { useQuery } from "@tanstack/react-query";
import { History, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form-controls";
import { Badge, Card, Skeleton } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/overlays";
import type { DesignDocument } from "@cal/design-core";
import { LazyPagePreview } from "@/features/calendar-editor/render/lazy-preview";
import { sampleImagesForTemplate } from "@/features/calendar-editor/render/samples";
import { ResourceForm } from "@/features/admin/resource";
import { PageHeader } from "@/features/admin/shell";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";

interface AdminTemplate {
  id: number;
  name: string;
  slug: string;
  category: number;
  category_name: string;
  format_code: string;
  is_active: boolean;
  is_featured: boolean;
  is_archived: boolean;
  status: "draft" | "published" | "archived";
  usage_count: number;
  created_by_name: string;
  current_version: number | null;
  current_version_number: number | null;
  printed_as?: string[];
  updated_at: string;
}

const BULK: { action: string; label: string }[] = [
  { action: "publish", label: "Publish" },
  { action: "unpublish", label: "Unpublish" },
  { action: "archive", label: "Archive" },
  { action: "restore", label: "Restore" },
  { action: "feature", label: "Feature" },
  { action: "unfeature", label: "Unfeature" },
];

const ASPECT: Record<string, number> = {
  A5_PORTRAIT: 210 / 148,
  A5_LANDSCAPE: 148 / 210,
  A4P: 297 / 210,
  A3P: 420 / 297,
  DESK: 148 / 210,
  DESK_L: 203 / 254,
};

/** Admin thumbnails read the version document through the admin API, so drafts and archived templates preview too. */
function AdminTemplateThumb({ t }: { t: AdminTemplate }) {
  const q = useQuery({
    queryKey: ["admin-template-doc", t.id, t.current_version],
    queryFn: () =>
      api<{ document: DesignDocument }>(
        `/admin/templates/${t.id}/versions/${t.current_version}/`,
      ),
    enabled: Boolean(t.current_version),
    staleTime: 10 * 60_000,
  });
  const doc = q.data?.document;
  const aspect = doc
    ? doc.page.heightMm / doc.page.widthMm
    : (ASPECT[t.format_code] ?? 1.4);
  if (!doc)
    return (
      <div
        className="w-full animate-pulse rounded-xl bg-muted"
        style={{ aspectRatio: `1 / ${aspect}` }}
      />
    );
  return (
    <LazyPagePreview
      doc={doc}
      pageIndex={0}
      aspect={aspect}
      sampleFor={sampleImagesForTemplate({
        name: t.name,
        slug: t.slug,
        category: { name: t.category_name },
      })}
      className="rounded-xl shadow-sm"
    />
  );
}

const TEMPLATE_FIELDS = [
  { name: "name", label: "Name" },
  { name: "slug", label: "Slug" },
  {
    name: "category",
    label: "Category",
    type: "ref" as const,
    ref: { endpoint: "/admin/template-categories/", labelKey: "name" },
  },
  { name: "description", label: "Description", type: "textarea" as const },
  {
    name: "format_code",
    label: "Format",
    type: "select" as const,
    options: [
      "A5_PORTRAIT",
      "A5_LANDSCAPE",
      "A4P",
      "A3P",
      "DESK",
      "DESK_L",
    ].map((v) => ({ value: v, label: v })),
  },
  {
    name: "products",
    label: "Restrict to products (empty = all compatible)",
    type: "multiref" as const,
    ref: { endpoint: "/admin/products/", labelKey: "name" },
  },
  { name: "is_active", label: "Active", type: "boolean" as const },
  { name: "is_featured", label: "Featured", type: "boolean" as const },
  { name: "sort_order", label: "Sort order", type: "number" as const },
  {
    name: "design_style",
    label: "Design style",
    type: "select" as const,
    options: [
      ["minimal", "Minimal and modern"],
      ["family", "Family-focused"],
      ["editorial", "Elegant editorial"],
      ["romantic", "Romantic and personal"],
      ["corporate", "Corporate and professional"],
      ["artistic", "Artistic and geometric"],
      ["botanical", "Botanical and natural"],
      ["photographic", "Photo-led"],
    ].map(([value, label]) => ({ value: value!, label: label! })),
  },
  {
    name: "overview",
    label: "Design overview (Markdown, shown on the template page)",
    type: "textarea" as const,
  },
  {
    name: "features",
    label: "Design features (JSON list)",
    type: "json" as const,
  },
  {
    name: "related",
    label: "Curated related templates",
    type: "multiref" as const,
    ref: { endpoint: "/admin/templates/", labelKey: "name" },
  },
  { name: "seo_title", label: "SEO title (max 70)" },
  {
    name: "seo_description",
    label: "SEO description (max 170)",
    type: "textarea" as const,
  },
];

export default function AdminTemplates() {
  const router = useRouter();
  const [format, setFormat] = useState(() =>
    typeof window !== "undefined"
      ? (new URLSearchParams(window.location.search).get("format") ?? "")
      : "",
  );
  const [statusFilter, setStatusFilter] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<AdminTemplate | null>(null);
  const [versionsOf, setVersionsOf] = useState<AdminTemplate | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const list = useQuery({
    queryKey: ["admin-templates", format, q, statusFilter, page],
    queryFn: () =>
      api<{ count: number; results: AdminTemplate[] }>(
        `/admin/templates/?page_size=100&page=${page}${format ? `&format_code=${format}` : ""}${statusFilter ? `&status=${statusFilter}` : ""}${q ? `&search=${encodeURIComponent(q)}` : ""}`,
      ),
  });
  const total = list.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / 100));
  const rows = list.data?.results ?? [];
  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const runBulk = async (action: string, label: string) => {
    if (!selected.size) return;
    if (
      !window.confirm(
        `${label} ${selected.size} template(s)? This can be undone (it is recorded in the audit log).`,
      )
    )
      return;
    setBulkBusy(true);
    try {
      const r = await api<{ updated: number; skipped: string[] }>(
        "/admin/templates/bulk/",
        { method: "POST", body: { action, ids: Array.from(selected) } },
      );
      toast.success(
        `${label}: ${r.updated} updated${r.skipped.length ? `, ${r.skipped.length} skipped (no published version)` : ""}`,
      );
      setSelected(new Set());
      void list.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBulkBusy(false);
    }
  };
  const versions = useQuery({
    queryKey: ["admin-template-versions", versionsOf?.id],
    queryFn: () =>
      api<{
        results: {
          id: number;
          version: number;
          notes: string;
          created_at: string;
          is_current: boolean;
        }[];
      }>(`/admin/templates/${versionsOf?.id}/versions/`),
    enabled: Boolean(versionsOf),
  });

  const patch = async (
    t: AdminTemplate,
    body: Record<string, unknown>,
    msg: string,
  ) => {
    try {
      await api(`/admin/templates/${t.id}/`, { method: "PATCH", body });
      toast.success(msg);
      void list.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const editInStudio = async (t: AdminTemplate) => {
    try {
      const { design_id } = await api<{ design_id: string }>(
        `/admin/templates/${t.id}/edit-design/`,
        { method: "POST" },
      );
      router.push(`/design-studio/${design_id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Templates"
        description="Templates are versioned. Customers' designs keep the exact version they started from."
        actions={
          <>
            <Button asChild variant="accent">
              <Link href="/admin/studio/new">+ New design</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/template-categories">Categories</Link>
            </Button>
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search"
              aria-label="Search templates"
              className="h-11 w-40 rounded-xl border border-border bg-card px-3 text-sm"
            />
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-36"
              aria-label="Status"
            >
              <option value="">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </Select>
            <Select
              value={format}
              onChange={(e) => {
                setFormat(e.target.value);
                setPage(1);
              }}
              className="w-40"
              aria-label="Format"
            >
              <option value="">All formats</option>
              {Object.keys(ASPECT).map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </>
        }
      />
      <div
        className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm"
        data-testid="template-bulk-bar"
      >
        <label className="flex min-h-9 items-center gap-2">
          <input
            type="checkbox"
            checked={rows.length > 0 && rows.every((t) => selected.has(t.id))}
            onChange={(e) =>
              setSelected(
                e.target.checked ? new Set(rows.map((t) => t.id)) : new Set(),
              )
            }
            aria-label="Select all on this page"
          />
          {selected.size
            ? `${selected.size} selected`
            : `${total} template${total === 1 ? "" : "s"}`}
        </label>
        {selected.size > 0 &&
          BULK.map((b) => (
            <Button
              key={b.action}
              size="sm"
              variant="outline"
              disabled={bulkBusy}
              onClick={() => runBulk(b.action, b.label)}
            >
              {b.label}
            </Button>
          ))}
        {pages > 1 && (
          <span className="ml-auto flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            Page {page} of {pages}
            <Button
              size="sm"
              variant="outline"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </span>
        )}
      </div>
      {list.isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {rows.map((t) => (
            <li key={t.id} className="min-w-0">
              <Card
                className={`relative space-y-2 break-words p-3 ${selected.has(t.id) ? "ring-2 ring-foreground" : ""}`}
              >
                <input
                  type="checkbox"
                  className="absolute left-2 top-2 z-10 size-4"
                  checked={selected.has(t.id)}
                  onChange={() => toggle(t.id)}
                  aria-label={`Select ${t.name} (${t.format_code})`}
                />
                <div className={t.is_active ? "" : "opacity-60"}>
                  <AdminTemplateThumb t={t} />
                </div>
                <div>
                  <p className="text-sm font-medium">{t.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.category_name} · {t.format_code} · v
                    {t.current_version_number ?? "-"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {t.usage_count} customer designs · by {t.created_by_name} ·{" "}
                    {formatDateTime(t.updated_at)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <Badge
                      variant={
                        t.status === "published"
                          ? "success"
                          : t.status === "archived"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {t.status}
                    </Badge>
                    {t.is_featured && <Badge variant="accent">Featured</Badge>}
                    {t.status === "published" &&
                      t.printed_as &&
                      t.printed_as.length === 0 && (
                        <Badge
                          variant="destructive"
                          title="No product sells this format/category: customers can't order it. Check the category's products or archive it."
                        >
                          Not sellable
                        </Badge>
                      )}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-1.5 min-[360px]:grid-cols-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => editInStudio(t)}
                  >
                    <Pencil /> Design
                  </Button>
                  <Button
                    size="sm"
                    variant={t.is_active ? "outline" : "default"}
                    disabled={t.is_archived}
                    onClick={() =>
                      patch(
                        t,
                        { is_active: !t.is_active },
                        t.is_active ? "Unpublished" : "Published",
                      )
                    }
                  >
                    {t.is_active ? "Unpublish" : "Publish"}
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2 text-xs">
                  <button
                    type="button"
                    className="min-h-8 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    onClick={() => setEditing(t)}
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    className="inline-flex min-h-8 items-center gap-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    onClick={() => setVersionsOf(t)}
                  >
                    <History className="size-3.5" /> Versions
                  </button>
                  <Link
                    href={`/admin/template-images?template=${t.id}`}
                    className="inline-flex min-h-8 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    Images
                  </Link>
                  <Link
                    href={`/templates/${t.slug}`}
                    target="_blank"
                    className="inline-flex min-h-8 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    View page
                  </Link>
                  <button
                    type="button"
                    className="min-h-8 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    onClick={async () => {
                      try {
                        await api(`/admin/templates/${t.id}/duplicate/`, {
                          method: "POST",
                        });
                        toast.success("Duplicated as draft");
                        void list.refetch();
                      } catch (err) {
                        toast.error(errorMessage(err));
                      }
                    }}
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    className="min-h-8 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    onClick={() =>
                      patch(
                        t,
                        {
                          is_archived: !t.is_archived,
                          is_active: t.is_archived ? t.is_active : false,
                        },
                        t.is_archived ? "Restored" : "Archived",
                      )
                    }
                  >
                    {t.is_archived ? "Restore" : "Archive"}
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(o) => !o && setEditing(null)}
        title={`Template: ${editing?.name ?? ""}`}
        className="max-w-2xl"
      >
        {editing && (
          <ResourceForm
            config={{
              key: "templates",
              title: "Template",
              endpoint: "/admin/templates/",
              fields: TEMPLATE_FIELDS,
            }}
            initial={
              editing as unknown as Parameters<
                typeof ResourceForm
              >[0]["initial"]
            }
            onDone={() => {
              setEditing(null);
              void list.refetch();
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={Boolean(versionsOf)}
        onOpenChange={(o) => !o && setVersionsOf(null)}
        title={`Versions of ${versionsOf?.name ?? ""}`}
      >
        <ul className="divide-y divide-border text-sm">
          {versions.data?.results.map((v) => (
            <li
              key={v.id}
              className="flex items-center justify-between gap-2 py-2"
            >
              <span>
                v{v.version} · {formatDateTime(v.created_at)}
                {v.notes && (
                  <span className="block text-xs text-muted-foreground">
                    {v.notes}
                  </span>
                )}
              </span>
              {v.is_current ? (
                <Badge variant="success">Current</Badge>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await api(
                      `/admin/templates/${versionsOf!.id}/set-current/`,
                      { method: "POST", body: { version_id: v.id } },
                    );
                    toast.success(`v${v.version} is now live`);
                    void versions.refetch();
                    void list.refetch();
                  }}
                >
                  Make current
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Dialog>
    </div>
  );
}
