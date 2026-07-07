import React from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function EventCardSkeleton() {
  return (
    <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
      <Skeleton className="h-40 w-full rounded-none bg-white/[0.06]" />
      <div className="p-4 space-y-3">
        <Skeleton className="h-3 w-20 bg-white/[0.06]" />
        <Skeleton className="h-5 w-3/4 bg-white/[0.06]" />
        <Skeleton className="h-3 w-1/2 bg-white/[0.06]" />
        <Skeleton className="h-3 w-2/3 bg-white/[0.06]" />
      </div>
    </div>
  );
}

export function EventGridSkeleton({ count = 4 }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <EventCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function EventDetailSkeleton() {
  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 py-6 space-y-6">
      <Skeleton className="h-4 w-32 bg-white/[0.06]" />
      <Skeleton className="h-64 w-full rounded-2xl bg-white/[0.06]" />
      <div className="space-y-3">
        <Skeleton className="h-8 w-2/3 bg-white/[0.06]" />
        <Skeleton className="h-4 w-1/3 bg-white/[0.06]" />
        <Skeleton className="h-4 w-1/2 bg-white/[0.06]" />
      </div>
      <Skeleton className="h-24 w-full rounded-xl bg-white/[0.06]" />
    </div>
  );
}

export function ListRowSkeleton() {
  return (
    <div className="flex items-center gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
      <Skeleton className="h-10 w-10 rounded-full bg-white/[0.06]" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-1/3 bg-white/[0.06]" />
        <Skeleton className="h-3 w-1/2 bg-white/[0.06]" />
      </div>
      <Skeleton className="h-6 w-16 rounded-full bg-white/[0.06]" />
    </div>
  );
}

export function ListSkeleton({ count = 5 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <ListRowSkeleton key={i} />
      ))}
    </div>
  );
}

export function PageSkeleton({ title = true }) {
  return (
    <div className="space-y-6 p-4">
      {title && <Skeleton className="h-8 w-48 bg-white/[0.06]" />}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl bg-white/[0.06]" />
        ))}
      </div>
      <ListSkeleton count={4} />
    </div>
  );
}
