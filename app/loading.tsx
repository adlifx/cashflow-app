export default function Loading() {
  return (
    <div className="animate-fade-in" aria-busy="true" aria-label="Loading page">
      <div className="skeleton h-3 w-28" />
      <div className="skeleton mt-2 h-9 w-56" />
      <div className="skeleton mt-2 h-4 w-80 max-w-full" />
      <div className="skeleton mt-6 h-52 w-full rounded-[2rem]" />
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28 rounded-3xl" />)}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="skeleton h-64 rounded-3xl" />
        <div className="skeleton h-64 rounded-3xl" />
      </div>
    </div>
  );
}
