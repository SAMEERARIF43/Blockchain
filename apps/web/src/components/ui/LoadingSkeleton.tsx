/* LoadingSkeleton — simple animated placeholder while stocks load.
   Dev B owns this.
*/

export default function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="h-8 w-3/4 bg-gray-200 rounded animate-pulse" />
      <div className="h-6 w-full bg-gray-200 rounded animate-pulse" />
      <div className="h-6 w-2/3 bg-gray-200 rounded animate-pulse" />
      <div className="h-6 w-1/2 bg-gray-200 rounded animate-pulse" />
    </div>
  )
}
