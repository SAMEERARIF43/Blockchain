/* LoadingSkeleton — simple animated placeholder while stocks load.
   Dev B owns this.
*/

export default function LoadingSkeleton({
  className,
}: {
  className?: string
}) {
  return (
    <div className={`flex flex-col gap-4 p-6 ${className ?? ""}`}>
      <div className="h-8 w-3/4 bg-slate-700 rounded animate-pulse" />
      <div className="h-6 w-full bg-slate-700 rounded animate-pulse" />
      <div className="h-6 w-2/3 bg-slate-700 rounded animate-pulse" />
      <div className="h-6 w-1/2 bg-slate-700 rounded animate-pulse" />
    </div>
  )
}
