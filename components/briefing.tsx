"use client";
import useSWR from "swr";
import { ArrowUpLeft, Sparkles, FileText } from "lucide-react";
import { dateLabel, numberLabel } from "@/lib/format";
import type { Brief } from "@/lib/types";
const fetchBrief = async (url: string): Promise<Brief> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error("brief");
  return r.json();
};
export function Briefing({
  ready,
  expanded = false,
}: {
  ready: boolean;
  expanded?: boolean;
}) {
  const { data, isLoading, error } = useSWR<Brief>(
    ready ? "/api/brief" : null,
    fetchBrief,
    {
      revalidateOnFocus: false,
      dedupingInterval: 5000,
      refreshInterval: 60000,
      keepPreviousData: true,
      shouldRetryOnError: false,
    },
  );
  const items = data?.status === "ready" ? data.items : [];
  return (
    <section
      className={`brief-panel ${expanded ? "expanded" : ""}`}
      aria-labelledby={expanded ? "brief-detail-title" : "brief-title"}
    >
      <div className="brief-heading">
        <div className="inline">
          <Sparkles size={19} />
          <h2 id={expanded ? "brief-detail-title" : "brief-title"}>
            الموجز التنفيذي
          </h2>
          <span className="brief-tag">رصد مسند</span>
        </div>
        <span className="brief-time">
          {data?.generatedAt
            ? `أُعدّ ${dateLabel(data.generatedAt, true)}`
            : "قراءة موجزة · مصادر معلنة"}
        </span>
      </div>
      {items.length ? (
        <>
        <div className="brief-overview">{numberLabel(items.length)} مستجدات مختارة · {numberLabel(new Set(items.map(item => item.topic)).size)} مجالات متابعة · حتى 30 يومًا</div>
        <div className="brief-grid">
          {(expanded ? items : items.slice(0, 3)).map((item) => (
            <article className="brief-item" key={item.articleId}>
              <span className="eyebrow">{item.topic} · {item.kind === "announcement" ? "إعلان رسمي" : item.kind === "forecast" ? "توقع" : item.kind === "commentary" ? "رأي" : "تغطية"}</span>
              <h3>{item.fact}</h3>
              <p>نُشر {dateLabel(item.publishedAt)}</p>
              <p className="brief-insight"><span className="analysis-label">مجال المتابعة:</span> {item.watch}</p>
              <a href={item.url} target="_blank" rel="noopener noreferrer">
                {item.source}
                <ArrowUpLeft size={15} />
              </a>
              {expanded && (
                <details>
                  <summary>الاقتباس الداعم</summary>
                  <blockquote>{item.evidence}</blockquote>
                </details>
              )}
            </article>
          ))}
        </div>
        </>
      ) : (
        <div className="brief-empty">
          <FileText size={24} />
          <div>
            <h3>
              {isLoading
                ? "نُعدّ موجزًا من الأخبار المتاحة"
                : data?.status === "insufficient"
                  ? "لا توجد مستجدات حديثة مسندة"
                  : data?.status === "unavailable" || error
                    ? "الموجز غير متاح حاليًا"
                    : data?.status === "pending"
                      ? "الموجز قيد الإعداد أو ينتظر المحاولة التالية"
                      : "بانتظار الأخبار المسندة"}
            </h3>
            <p>
              {data?.message ??
                "نرتب أهم المستجدات العربية خلال آخر 30 يومًا، مع مجال متابعة واضح دون اختلاق وقائع."}
            </p>
          </div>
        </div>
      )}
      <div className="brief-foot">
        {data?.stale || error ? (items.length ? "تعذّر تحديث بعض المصادر؛ المعروض من آخر أخبار ذات صلة وبتواريخها الأصلية. " : "تعذّر تحديث بعض المصادر. ") : ""}
        {items.length > 0 && data?.message ? `${data.message} ` : ""}
        الموجز يختار أهم المستجدات حسب الموضوع والحداثة والمصدر. مجالات المتابعة عامة وليست تحليلًا لأثر مالي مؤكد أو توصية؛ العناوين وروابطها من مصادرها الأصلية.
      </div>
    </section>
  );
}
