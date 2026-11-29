import { NextResponse, type NextRequest } from 'next/server';
import { MARKET_API, MARKET_PAGES, REDIRECT_PAGES, under } from './lib/sfw';
import { isBot, MOVED_PAGES, newBucket, parseBucket, SPLIT_COOKIE, SPLIT_HEADER, splitShare } from './lib/split';
import { POTENTIALPAPER_MAP, potentialPaperHomeUrl, potentialPaperPath, potentialPaperUrl } from './server/potentialpaper';

/**
 * The safe for work edition's front door, before any route runs: the market
 * edition's pages and its trading API are not served (a 404), so nothing can
 * be bought, valued or ranked here even by a client that still knows the old
 * paths. `/about` goes to the home page instead.
 *
 * There used to be a first-visit gate here too. It hid every page from
 * crawlers (they carry no cookie), so it is gone; `/gate` and `/enter` go
 * home for anyone who still has a link to them.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/api/')) {
    if (MARKET_API.some((p) => under(pathname, p))) {
      return NextResponse.json(
        { error: { code: 'not_found', message: 'Not in the safe for work edition: there are no markets here.' } },
        { status: 404 },
      );
    }
    return NextResponse.next();
  }
  if (REDIRECT_PAGES.some((p) => under(pathname, p))) {
    const home = request.nextUrl.clone();
    home.pathname = '/';
    home.search = '';
    return NextResponse.redirect(home, 307);
  }
  if (MARKET_PAGES.some((p) => under(pathname, p))) {
    return new NextResponse('Not found', { status: 404, headers: { 'content-type': 'text/plain' } });
  }
  // The split test (`lib/split.ts`): a paper's page, the home page or one of `MOVED_PAGES` gives a browser its bucket
  // the first time, kept a year. A paper's page and the home page read it from the header on this request, since the
  // cookie only comes back with the next; the moved pages are sent here and now.
  const moved = MOVED_PAGES.some((p) => under(pathname, p));
  if (!moved && pathname !== '/' && !under(pathname, '/papers')) return NextResponse.next();
  const saved = parseBucket(request.cookies.get(SPLIT_COOKIE)?.value);
  const bucket = saved ?? newBucket();
  let response: NextResponse | null = null;
  if (moved && bucket < splitShare() && !isBot(request.headers.get('user-agent'))) {
    response = NextResponse.redirect(await movedTarget(request), 307);
  } else if (saved === null) {
    const headers = new Headers(request.headers);
    headers.set(SPLIT_HEADER, String(bucket));
    response = NextResponse.next({ request: { headers } });
  }
  if (!response) return NextResponse.next();
  if (saved === null) {
    response.cookies.set(SPLIT_COOKIE, String(bucket), {
      path: '/',
      maxAge: 365 * 24 * 3600,
      sameSite: 'lax',
      secure: request.nextUrl.protocol === 'https:',
      httpOnly: true,
    });
  }
  return response;
}

/**
 * Where one of `MOVED_PAGES` is on PotentialPaper: the map its map, the privacy page its own, `/forum?id=` (an
 * OpenReview link with its host swapped for ours) the paper by OpenReview id, and the groups, which it doesn't have,
 * its home page.
 */
async function movedTarget(request: NextRequest): Promise<string> {
  const { pathname, searchParams } = request.nextUrl;
  if (under(pathname, '/map')) return potentialPaperUrl(POTENTIALPAPER_MAP);
  if (under(pathname, '/privacy')) return potentialPaperUrl('/privacy');
  if (under(pathname, '/forum')) {
    // Pasted links carry whatever followed them (`?id=RaNqL8VrMx\n\n**Disposition:**`): the id is its leading run.
    const id = /^[A-Za-z0-9_-]+/.exec(searchParams.get('id') ?? '')?.[0];
    if (id) return potentialPaperUrl((await potentialPaperPath(id)) ?? `/openreview/${id}`);
  }
  return potentialPaperHomeUrl({});
}

export const config = {
  // Not static files, images, health checks or what machines read.
  matcher: [
    '/((?!_next/|healthz|robots\\.txt|sitemap\\.xml|llms\\.txt|favicon\\.ico|icon\\.svg|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|txt|xml|woff2?)$).*)',
  ],
};
