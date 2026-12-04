import type { HistoricalStatus } from "@/data/timeline";

export default function StatusLabel({ status, className = "" }: { status: HistoricalStatus; className?: string }) {
  const speculative = status === "speculative";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.62rem] font-medium uppercase tracking-[0.2em] ${
        speculative ? "border border-dashed border-cosmic/70 text-cosmic" : "border border-bronze/50 text-bronze"
      } ${className}`}
    >
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${speculative ? "border border-cosmic" : "bg-bronze"}`} />
      {speculative ? "Vision spéculative" : "Historique"}
    </span>
  );
}
