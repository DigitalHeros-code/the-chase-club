import { load, card, loadChat, saveChat } from '../../../../lib/connectStore';
import { member, ok, fail, locked } from '../../../../lib/connectApi';
import { rateLimit } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

const MAX_MESSAGES = 500;
// Phone numbers, emails and payment handles are hidden until you have met;
// it is the most common way scams and harassment move off-platform.
const CONTACT_RE = /(\+?\d[\d\s-]{8,}\d)|([\w.+-]+@[\w-]+\.[\w.]+)|(\bupi\b|@ok\w+|@ybl|@paytm)/gi;

async function find(m, matchId) {
  const match = (await load('matches')).find((x) => x.id === matchId);
  if (!match || ![match.a, match.b].includes(m.profile.id)) return null;
  const otherId = match.a === m.profile.id ? match.b : match.a;
  const other = m.profiles.find((p) => p.id === otherId);
  const blocked = !other || (m.profile.blocked || []).includes(otherId) || (other.blocked || []).includes(m.profile.id);
  return { match, other, blocked, open: !blocked && (!match.closesAt || Date.now() < Date.parse(match.closesAt)) };
}

export async function GET(request) {
  const m = await member(request);
  if (m.error) return m.error;
  const f = await find(m, new URL(request.url).searchParams.get('matchId'));
  if (!f || f.blocked) return fail('Chat not found.', 404);
  const messages = (await loadChat(f.match.id)).map((x) => ({ ...x, mine: x.from === m.profile.id, from: undefined }));
  return ok({ person: card(f.other), messages, open: f.open, closesAt: f.match.closesAt });
}

export const POST = locked(async (request) => {
  const m = await member(request);
  if (m.error) return m.error;
  const limited = await rateLimit(`connect-chat:${m.email}`, 60, 600);
  if (limited) return limited;
  const body = await request.json().catch(() => ({}));
  const f = await find(m, String(body.matchId || ''));
  if (!f || f.blocked) return fail('Chat not found.', 404);
  if (!f.open) return fail('This chat has closed (48 hours after the run).', 409);

  const raw = String(body.text || '').trim().slice(0, 500);
  if (!raw) return fail('Write a message.');
  const text = raw.replace(CONTACT_RE, '•••');
  const list = await loadChat(f.match.id);
  if (list.length >= MAX_MESSAGES) return fail('This chat is full. Meet at the next run!', 409);
  list.push({ from: m.profile.id, text, at: new Date().toISOString() });
  await saveChat(f.match.id, list);
  return ok({ hidden: text !== raw });
});
