// The family invite (Moss 2026-12-17: "someone joins the game but they're by themselves and not with the group").
//
// /play/ puts every device that shows the same public address in one cafe (worker/routes.js householdRoom). On one home
// Wi-Fi that usually holds, but not always: iCloud Private Relay gives each iPad an address of its own, and one iPad can
// come in over IPv4 while the rest use IPv6. Such an iPad lands in a cafe by itself. So a player in the family cafe can
// send an invite (the share sheet: AirDrop, Messages; or the link copied): /play/?join=ID.KEY opens the game in this very
// cafe. Every device that has been in the family cafe with someone else, or came in by an invite, remembers it
// (net.js keepFamily), and from then on /play/ goes straight there, whatever its address.
//
// Two buttons share it: one in the top bar by the eye (in play), one by the room's flames on the title card (before a run).
// No words on screen (controls-ui rules): the icon is a spirit with a plus.
import { icon } from './icons.js';

export function makeInvite({ row, before, card, toast, linkOf }) {
  const mk = (id, cls) => {
    const b = document.createElement('button');
    b.className = 'btn' + (cls ? ' ' + cls : ''); b.id = id; b.hidden = true; b.setAttribute('aria-label', 'Invite to this cafe');
    b.innerHTML = icon('invite'); b.addEventListener('click', send);
    return b;
  };
  const hud = mk('bInvite'), onCard = mk('bInviteCard');
  row.insertBefore(hud, before);
  card?.appendChild(onCard);
  let link = null;
  async function send() {
    if (!link) return;
    const url = linkOf(link);
    try { if (navigator.share) { await navigator.share({ title: 'Potion Cooks', url }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Invite link copied', '#7fe0d0'); } catch { window.prompt('Invite link', url); }
  }
  return {
    setLink(l) { link = l?.id && l.join ? l : null; hud.hidden = onCard.hidden = !link; },
    send,
    get link() { return link; }, get buttons() { return [hud, onCard]; },
  };
}
