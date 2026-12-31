import Link from "next/link";
import { ArrowRight } from "lucide-react";

type Revision = {
  version: number;
  created_at: string;
  sections: number;
  visual: "tcp" | "dns" | null;
  previous: number | null;
  changes: string[];
};
export type HistoryPage = {
  total: number;
  items: {
    id: string;
    title: string;
    published: boolean;
    version: number;
    revisions: Revision[];
  }[];
};
const stamp = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export function HistoryList({ data }: { data?: HistoryPage }) {
  return (
    <section className="history-list" aria-label="Lesson history">
      <p className="fine" role="status">
        {data?.total
          ? data.total +
            (data.total === 1 ? " lesson" : " lessons") +
            " · Select a title to review stored revisions. Times use UTC."
          : "No matching lessons."}
      </p>
      {data?.items.map((item) => (
        <details key={item.id}>
          <summary>
            <strong>{item.title}</strong>
            <span className="fine">
              {item.published ? "Published" : "Unpublished"} · v{item.version} ·{" "}
              {item.revisions.length} stored
            </span>
          </summary>
          <ol>
            {item.revisions.map((revision) => (
              <li key={revision.version}>
                <div>
                  <strong>
                    v{revision.version}
                    {item.version === revision.version ? " · Current" : ""}
                  </strong>
                  <p className="fine">
                    <time dateTime={revision.created_at}>
                      {stamp.format(new Date(revision.created_at))} UTC
                    </time>
                  </p>
                </div>
                <div>
                  <p>
                    {revision.sections} sections ·{" "}
                    {revision.visual
                      ? revision.visual.toUpperCase() + " model"
                      : "No visual model"}
                  </p>
                  <p className="fine">
                    {revision.previous === null
                      ? "First stored revision"
                      : revision.changes.length
                        ? "Changed since v" +
                          revision.previous +
                          " · " +
                          revision.changes.join(", ")
                        : "No content field changes"}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          {item.published && (
            <Link
              href={"/learn/" + encodeURIComponent(item.id)}
              className="text-link"
            >
              Open published lesson <ArrowRight size={15} />
            </Link>
          )}
        </details>
      ))}
    </section>
  );
}
