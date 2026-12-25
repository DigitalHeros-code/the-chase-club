import { hasContact } from '../../../../lib/hybrid';
import { load, save, newId, card, isVerified, deleteChat } from '../../../../lib/connectStore';
import { member, ok, fail, locked } from '../../../../lib/connectApi';
import { rateLimit } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

// People: verified members see each other, send one short hello, and chat once
// the other person accepts. A link is { id, from, to, note, st, at }:
//   pending    waiting for an answer
//   declined   a "no", never shown to the person who asked (it stays "sent";
//              taking it back only sets `withdrawn`, so asking again changes nothing)
//   ended      they were connected and `to` ended it: `from` cannot ask again
// An accepted link becomes a match with no closing time and uses the same chat
// as run matches.
const MAX_ASKS_PER_DAY = 10;

const between = (x, a, b) => (x.from === a && x.to === b) || (x.from === b && x.to === a);
const isFriends = (x, a, b) => x.kind === 'people' && [x.a, x.b].includes(a) && [x.a, x.b].includes(b);
const canMeet = (me, p) =>
  Boolean(p) && p.id !== me.id && isVerified(p) && p.idCheck?.status !== 'under18' &&
  !(me.blocked || []).includes(p.id) && !(p.blocked || []).includes(me.id);

async function view(m) {
  const me = m.profile;
  const base = { verified: isVerified(me), hidden: Boolean(me.hiddenFromPeople) };
  const others = m.profiles.filter((p) => canMeet(me, p));
  // Until you are verified yourself you only learn how many people are here.
  if (!base.verified) return { ...base, count: others.filter((p) => !p.hiddenFromPeople).length, people: [], incoming: [], connections: [] };

  const [links, matches] = await Promise.all([load('links'), load('matches')]);
  const people = [];
  const incoming = [];
  const connections = [];
  others.forEach((p) => {
    const friends = matches.find((x) => isFriends(x, me.id, p.id));
    const theirs = links.find((x) => x.from === p.id && x.to === me.id && x.st === 'pending');
    const mine = links.find((x) => x.from === me.id && x.to === p.id);
    if (friends) connections.push({ id: friends.id, closesAt: null, person: card(p) });
    else if (theirs) incoming.push({ id: theirs.id, note: theirs.note, person: card(p) });
    else if (mine?.st !== 'ended') {
      const sent = Boolean(mine && !mine.withdrawn);
      if (!p.hiddenFromPeople || sent) people.push({ ...card(p), sent });
    }
  });
  return { ...base, people, incoming, connections };
}

export async function GET(request) {
  const m = await member(request);
  return m.error || ok(await view(m));
}

// { action: 'ask' | 'accept' | 'decline' | 'cancel' | 'end' | 'hide', id: profile id, note?, hidden? }
export const POST = locked(async (request) => {
  const m = await member(request);
  if (m.error) return m.error;
  const me = m.profile;
  const body = await request.json().catch(() => ({}));

  if (body.action === 'hide') {
    me.hiddenFromPeople = body.hidden === true;
    await save('profiles', m.profiles);
    return ok(await view(m));
  }

  if (!isVerified(me)) return fail('Get verified to connect with people.', 403);
  const other = m.profiles.find((p) => p.id === body.id);
  if (!canMeet(me, other)) return fail('This person is no longer available.', 404);
  let links = await load('links');
  const matches = await load('matches');
  const friends = matches.find((x) => isFriends(x, me.id, other.id));
  const theirs = links.find((x) => x.from === other.id && x.to === me.id && x.st === 'pending');
  const mine = links.find((x) => x.from === me.id && x.to === other.id);
  const now = new Date().toISOString();

  const connect = async () => {
    matches.push({ id: newId('cm'), kind: 'people', a: other.id, b: me.id, createdAt: now, closesAt: null });
    await save('matches', matches);
    links = links.filter((x) => !between(x, me.id, other.id));
  };

  switch (body.action) {
    case 'ask': {
      if (friends) return fail('You are already connected.');
      if (theirs) { await connect(); break; } // they asked first: that is a yes
      if (mine && mine.st !== 'ended' && !mine.withdrawn) return fail('You have already said hello.');
      if (mine?.st === 'ended' || (other.hiddenFromPeople && !mine)) return fail('This person is no longer available.', 404);
      const note = String(body.note || '').trim().replace(/\s+/g, ' ').slice(0, 200);
      if (note.length < 2) return fail('Write a short hello.');
      if (hasContact(note)) return fail('Leave out phone numbers, handles and links.');
      if (await rateLimit(`connect-ask:${m.email}`, MAX_ASKS_PER_DAY, 86400)) {
        return fail(`You can say hello to ${MAX_ASKS_PER_DAY} people a day. Try again tomorrow.`, 429);
      }
      if (mine) { mine.withdrawn = false; break; }
      links = links.filter((x) => !between(x, me.id, other.id));
      links.push({ id: newId('cl'), from: me.id, to: other.id, note, st: 'pending', at: now });
      break;
    }
    case 'accept':
      if (!theirs) return fail('That request is no longer there.', 404);
      await connect();
      break;
    case 'decline':
      if (!theirs) return fail('That request is no longer there.', 404);
      theirs.st = 'declined';
      theirs.note = '';
      break;
    case 'cancel':
      if (mine?.st === 'declined') mine.withdrawn = true;
      else if (mine?.st === 'pending') links = links.filter((x) => x !== mine);
      break;
    case 'end':
      if (!friends) return fail('You are not connected.', 404);
      await save('matches', matches.filter((x) => x !== friends));
      await deleteChat(friends.id);
      links.push({ id: newId('cl'), from: other.id, to: me.id, note: '', st: 'ended', at: now });
      break;
    default:
      return fail('Unknown action.');
  }
  await save('links', links);
  return ok(await view(m));
});
