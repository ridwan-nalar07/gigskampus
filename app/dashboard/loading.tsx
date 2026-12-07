export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="space-y-2">
        <div className="h-5 w-28 rounded-full bg-blue-100" />
        <div className="h-8 w-56 rounded-xl bg-slate-200" />
        <div className="h-4 w-72 rounded-lg bg-slate-200/70" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-32 rounded-[20px] border border-slate-200/80 bg-white p-5"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-8 w-16 rounded bg-slate-200" />
            <div className="mt-5 h-5 w-20 rounded-full bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="h-64 rounded-[20px] border border-slate-200/80 bg-white p-6 lg:col-span-2" />
        <div className="h-64 rounded-[20px] border border-slate-200/80 bg-white p-6" />
      </div>
    </div>
  );
}
