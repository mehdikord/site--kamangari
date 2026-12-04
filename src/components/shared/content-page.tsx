import { HealthWarning } from "@/components/shared/health-warning";
import { PageHead } from "@/components/shared/page-head";
import { fa } from "@/lib/format";

const decode = (text: string) =>
  text
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();

/** Headings with an id become the page's table of contents. */
function outline(html: string) {
  return [...html.matchAll(/<h2[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)].map(([, id, inner]) => ({ id, title: decode(inner) })).filter((item) => item.title);
}

/** A page written in the admin editor; the HTML was sanitised when it was saved. */
export function ContentPage({ title, description, html, warning }: { title: string; description?: string | null; html: string; warning?: boolean }) {
  const toc = outline(html);
  return (
    <>
      <PageHead title={title} description={description ?? undefined} />
      <div className={toc.length > 1 ? "shell grid gap-x-8 gap-y-5 py-5 lg:grid-cols-[13rem_minmax(0,1fr)] lg:py-7" : "shell py-5 lg:py-7"}>
        {toc.length > 1 && (
          <nav aria-label="فهرست مطالب" className="self-start lg:sticky lg:top-[calc(var(--header-h)+1rem)]">
            <ol>
              {toc.map((item, i) => (
                <li key={item.id}>
                  <a href={`#${item.id}`} className="block py-1.5 text-xs hover:text-brand">{fa(i + 1)}. {item.title}</a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className="max-w-3xl min-w-0 space-y-5">
          {warning && <HealthWarning />}
          <div className="rich-content [&_h2]:scroll-mt-[calc(var(--header-h)+1rem)]" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </div>
    </>
  );
}
