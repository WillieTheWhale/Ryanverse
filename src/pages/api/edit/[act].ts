// The desk's own buttons: sign in, sign out, use an invitation, put a change back.
import type { APIRoute } from 'astro';
import { Refused, putBack } from '../../../server/files';
import { fail, json } from '../../../server/gate';
import { MIN_PASSWORD, accept, enter, invited, leave } from '../../../server/people';
import { readBody } from '../../../server/text';
import { sameOrigin } from '../../../server/visitor';

const go = (to: string) => new Response(null, { status: 303, headers: { Location: to, 'Cache-Control': 'no-store' } });
/** Only a place on the desk; never another site. */
const safe = (to: string | null) => (to && /^\/(edit|keystatic)(\/[\w\-./%]*)?$/.test(to) ? to : '/edit/');

export const POST: APIRoute = async (ctx) => {
  const { request, url, cookies, locals, params } = ctx;
  if (!sameOrigin(request, url)) return fail('origin', 403);
  const body = await readBody(request, 4096);
  if (!body) return fail('too_large', 413);
  const sent = new URLSearchParams(new TextDecoder().decode(body));
  const word = (key: string) => sent.get(key) ?? '';
  try {
    switch (params.act) {
      case 'login': {
        const next = safe(sent.get('next')), how = await enter(request, cookies, url, word('name'), word('password'));
        return how === 'in' ? go(next) : go(`/edit/login/?no=${how}&next=${encodeURIComponent(next)}`);
      }
      case 'logout': await leave(cookies); return go('/edit/login/?no=bye');
      case 'invite': {
        const person = await invited(word('link'));
        if (!person) return fail('link', 400);
        if (!sent.has('password')) return json({ ok: true, ...person });
        const chosen = word('password');
        if (chosen.length < MIN_PASSWORD || chosen.length > 200) return fail('short', 400);
        return (await accept(word('link'), chosen, cookies, url)) ? json({ ok: true }) : fail('link', 400);
      }
      case 'undo':
        await putBack(locals.person!.shown, Number(word('id')) || 0);
        return go('/edit/changes/?did=back');
    }
  } catch (err) {
    if (err instanceof Refused) return go(`/edit/changes/?no=${encodeURIComponent(err.message)}`);
    console.error(`[desk] ${params.act} failed: ${(err as Error)?.name}: ${String((err as Error)?.message).slice(0, 200)}`);
    if (params.act === 'login') return go('/edit/login/?no=server');
    return params.act === 'undo' ? go('/edit/changes/?no=server') : fail('server', 500);
  }
  return fail('not_found', 404);
};
