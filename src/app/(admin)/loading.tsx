export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" aria-label="Loading">
      <div className="h-8 w-48 rounded-lg bg-card" />
      <div className="h-32 rounded-2xl border border-line bg-card" />
      <div className="h-64 rounded-2xl border border-line bg-card" />
    </div>
  );
}
