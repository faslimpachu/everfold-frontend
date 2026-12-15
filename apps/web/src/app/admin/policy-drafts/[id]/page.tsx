"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { use, useState } from "react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { Badge, Card, ErrorState, Skeleton } from "@/components/ui/misc";
import { PageHeader } from "@/features/admin/shell";
import { hasPerm, useMe } from "@/hooks/use-session";
import { api, errorMessage } from "@/lib/api";
import { formatDay } from "@/lib/utils";

interface AdminPage {
  id: number;
  slug: string;
  title: string;
  body: string;
  draft_body: string;
  review_notes: string;
  is_published: boolean;
  is_policy: boolean;
  version: number;
  effective_date: string | null;
  updated_at: string;
}

const OPEN_ITEM = /\[(To confirm|Owner action)[^\]]*\]/g;

/** Preview a policy draft exactly as customers will read it, see what still needs confirming, then publish it. */
export default function PolicyDraftPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { data: me } = useMe();
  const q = useQuery({
    queryKey: ["admin-page", id],
    queryFn: () => api<AdminPage>(`/admin/pages/${id}/`),
  });
  const [view, setView] = useState<"draft" | "live">("draft");
  const [effective, setEffective] = useState("");
  const [busy, setBusy] = useState(false);
  if (q.isError) return <ErrorState message={errorMessage(q.error)} />;
  if (!q.data) return <Skeleton className="h-96" />;
  const page = q.data;
  const draft = page.draft_body.trim();
  const openItems = draft
    ? Array.from(new Set(draft.match(OPEN_ITEM) ?? []))
    : [];
  const canPublish = hasPerm(me, "cms.manage") && !!draft;

  const publish = async () => {
    const warn = openItems.length
      ? `This draft still has ${openItems.length} item(s) marked "To confirm". Customers will see those markers.\n\n`
      : "";
    if (
      !window.confirm(
        `${warn}Publish this draft as version ${page.version + 1} of "${page.title}"? It replaces the live text and new orders will record this version.`,
      )
    )
      return;
    setBusy(true);
    try {
      await api(`/admin/pages/${id}/publish-draft/`, {
        method: "POST",
        body: effective ? { effective_date: effective } : {},
      });
      toast.success(`Published version ${page.version + 1}`);
      await qc.invalidateQueries({ queryKey: ["admin-page", id] });
      setView("live");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={page.title}
        description={`/${page.slug} · live version ${page.version}${page.effective_date ? ` · effective ${formatDay(page.effective_date)}` : ""} · ${page.is_published ? "published" : "not published"}`}
        actions={
          <Link
            href="/admin/pages"
            className="text-sm underline underline-offset-4"
          >
            All pages
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="min-w-0 p-5 sm:p-8">
          <div className="mb-6 flex gap-2" role="tablist">
            {(["draft", "live"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={`rounded-full border px-3 py-1.5 text-sm ${view === v ? "border-foreground bg-foreground text-background" : "border-border"}`}
              >
                {v === "draft"
                  ? "Draft (not published)"
                  : `Live text (v${page.version})`}
              </button>
            ))}
          </div>
          {view === "draft" && !draft ? (
            <p className="text-sm text-muted-foreground">
              No draft. Edit the page and write in “Draft (Markdown)” to prepare
              a new version.
            </p>
          ) : (
            <article className="prose-cms max-w-2xl">
              <ReactMarkdown>
                {view === "draft" ? draft : page.body}
              </ReactMarkdown>
            </article>
          )}
        </Card>
        <div className="space-y-4">
          <Card className="space-y-3 p-5">
            <p className="font-medium">Before publishing</p>
            {openItems.length ? (
              <>
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  {openItems.length} detail(s) need the owner&apos;s
                  confirmation:
                </p>
                <ul className="max-h-72 space-y-1.5 overflow-y-auto text-xs">
                  {openItems.map((i) => (
                    <li key={i}>
                      <Badge variant="warning">
                        {i.replace(/^\[|\]$/g, "")}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </>
            ) : draft ? (
              <p className="text-sm text-muted-foreground">
                No open “To confirm” items in this draft.
              </p>
            ) : null}
            {page.review_notes && (
              <p className="whitespace-pre-line border-t border-border pt-3 text-xs text-muted-foreground">
                {page.review_notes}
              </p>
            )}
          </Card>
          <Card className="space-y-3 p-5">
            <Field
              label="Effective date (optional, default today)"
              htmlFor="eff"
            >
              <Input
                id="eff"
                type="date"
                value={effective}
                onChange={(e) => setEffective(e.target.value)}
              />
            </Field>
            <Button
              className="w-full"
              onClick={publish}
              loading={busy}
              disabled={!canPublish}
            >
              Publish draft as v{page.version + 1}
            </Button>
            <Link
              href="/admin/pages"
              className="block text-center text-sm underline underline-offset-4"
            >
              Edit the draft in Pages &amp; policies
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
