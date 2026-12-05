/** Skeleton bento shown while an /app page loads. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
      {["lg:col-span-2", "lg:col-span-2", "lg:col-span-2", "lg:col-span-4", "lg:col-span-2"].map((span, i) => (
        <div key={i} className={`h-36 animate-pulse rounded-3xl bg-paper/[0.06] sm:col-span-2 ${span}`} />
      ))}
    </div>
  );
}
