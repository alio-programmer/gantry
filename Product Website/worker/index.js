/**
 * Gantry website Worker.
 *
 * - A path that matches a file in dist/ is served as a static asset (see wrangler.jsonc).
 * - /download/<file> streams <file> from the R2 bucket bound as RELEASES.
 *   Everything in that bucket is public through this route, so keep only release files in it,
 *   and never replace a file under the same name: browsers may keep it for a year.
 */

const DOWNLOAD_PREFIX = '/download/';

// One path segment of plain characters, such as Gantry-0.1.0-portable.exe.
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;

const CONTENT_TYPES = {
  exe: 'application/vnd.microsoft.portable-executable',
  sha256: 'text/plain; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
};

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith(DOWNLOAD_PREFIX)) {
      return serveDownload(request, env, pathname.slice(DOWNLOAD_PREFIX.length));
    }
    return env.ASSETS.fetch(request);
  },
};

async function serveDownload(request, env, encodedName) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return textResponse('Method not allowed', 405, { allow: 'GET, HEAD' });
  }

  let name;
  try {
    name = decodeURIComponent(encodedName);
  } catch {
    return notFound();
  }
  // Without the R2 binding (R2 not turned on yet) there is nothing to serve.
  if (!SAFE_NAME.test(name) || !env.RELEASES) return notFound();

  if (request.method === 'HEAD') {
    const object = await env.RELEASES.head(name);
    if (!object) return notFound();
    const headers = fileHeaders(object, name);
    headers.set('content-length', String(object.size));
    return new Response(null, { headers });
  }

  const wanted = parseRange(request.headers.get('range'));
  let object;
  try {
    object = await env.RELEASES.get(name, { range: wanted ?? undefined, onlyIf: request.headers });
  } catch (error) {
    // R2 can reject a range that starts past the end of the file.
    if (!wanted) throw error;
    const head = await env.RELEASES.head(name);
    if (!head) return notFound();
    return rangeNotSatisfiable(head.size);
  }
  if (!object) return notFound();

  const headers = fileHeaders(object, name);

  // No body means a conditional header (If-None-Match, If-Modified-Since, If-Match ...) did not pass.
  if (!('body' in object)) {
    const revalidating = request.headers.has('if-none-match') || request.headers.has('if-modified-since');
    return new Response(null, { status: revalidating ? 304 : 412, headers });
  }

  if (wanted) {
    const span = byteSpan(wanted, object.size);
    if (!span) {
      await object.body.cancel();
      return rangeNotSatisfiable(object.size);
    }
    headers.set('content-range', `bytes ${span.start}-${span.end}/${object.size}`);
    headers.set('content-length', String(span.end - span.start + 1));
    return new Response(object.body, { status: 206, headers });
  }

  headers.set('content-length', String(object.size));
  return new Response(object.body, { headers });
}

function fileHeaders(object, name) {
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  const extension = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
  headers.set('content-type', CONTENT_TYPES[extension] ?? 'application/octet-stream');
  headers.set('content-disposition', `${extension === 'exe' ? 'attachment' : 'inline'}; filename="${name}"`);
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  headers.set('etag', object.httpEtag);
  headers.set('last-modified', object.uploaded.toUTCString());
  headers.set('accept-ranges', 'bytes');
  headers.set('x-content-type-options', 'nosniff');
  return headers;
}

// Reads one "bytes=" range, as browsers send when resuming a download. Anything else
// (several ranges, other units, nonsense) is ignored and the whole file is sent, which HTTP allows.
function parseRange(header) {
  const match = /^bytes=(\d*)-(\d*)$/.exec((header ?? '').trim());
  if (!match) return null;
  const [, first, last] = match;
  if (first === '') {
    const suffix = Number(last);
    return suffix > 0 ? { suffix } : null;
  }
  const offset = Number(first);
  if (last === '') return { offset };
  const end = Number(last);
  return end >= offset ? { offset, length: end - offset + 1 } : null;
}

// The bytes actually sent for a range, or null when the range starts past the end of the file.
function byteSpan(range, size) {
  if (range.suffix !== undefined) {
    return { start: Math.max(size - range.suffix, 0), end: size - 1 };
  }
  if (range.offset >= size) return null;
  const end = range.length !== undefined ? Math.min(range.offset + range.length, size) - 1 : size - 1;
  return { start: range.offset, end };
}

function rangeNotSatisfiable(size) {
  return textResponse('Range not satisfiable', 416, { 'content-range': `bytes */${size}` });
}

function notFound() {
  return textResponse('Not found', 404);
}

function textResponse(text, status, extraHeaders = {}) {
  return new Response(text, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', ...extraHeaders },
  });
}
