import { Suspense } from 'react';

// Under cacheComponents, awaiting `params` must happen inside <Suspense>
// so the route can still prerender its static shell.
async function ReportBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <div>Report {id}</div>;
}

export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div>Loading…</div>}>
      <ReportBody params={params} />
    </Suspense>
  );
}
