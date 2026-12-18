import { NextResponse, type NextRequest } from 'next/server';
import { getReport } from './lib/report-store';
import { decodeWorkloadParam } from './lib/share-link';

/**
 * Decide the 404 status BEFORE streaming starts (Cache Components sends the
 * shell with a 200 first, so notFound() inside the page can no longer change
 * the status — see docs "Status codes" under loading.md). Runs on the Node.js
 * runtime; the check is a single fast file read.
 */
const NOT_FOUND_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="robots" content="noindex"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>404 · LLM Cost Optimizer</title>
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f8fafc;color:#0f172a;font-family:ui-sans-serif,system-ui,sans-serif}
  main{text-align:center;padding:2rem}
  h1{font-size:3rem;margin:0 0 .5rem;color:#4f46e5}
  p{color:#475569;margin:.25rem 0 1.5rem}
  a{display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;padding:.6rem 1.2rem;border-radius:.5rem;font-size:.95rem}
</style>
</head>
<body>
<main>
  <h1>404</h1>
  <p>This report link is invalid or has expired.</p>
  <a href="/">Run your own cost analysis</a>
</main>
</body>
</html>`;

export async function proxy(request: NextRequest) {
  // Share-link previews (?w=) render without a store record — let them through.
  const rawW = request.nextUrl.searchParams.get('w');
  if (rawW && decodeWorkloadParam(rawW)) {
    return NextResponse.next();
  }

  const id = request.nextUrl.pathname.split('/')[2] ?? '';
  const report = await getReport(id); // Validates id format + single file read.
  if (report) {
    return NextResponse.next();
  }

  return new NextResponse(NOT_FOUND_HTML, {
    status: 404,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

export const config = {
  matcher: '/report/:path*',
};
