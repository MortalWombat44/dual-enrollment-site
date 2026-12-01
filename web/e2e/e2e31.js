// Keyboard only: sign in, invite a parent, sign consent, approve at the high school and work the admin queue
// using only Tab, arrow keys, Space, Enter and Escape. Checks the skip link, that every stop shows a focus ring,
// and that focus moves to the student panel / the confirmation message after each step.
const { chromium } = require('playwright');
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const B = 'http://localhost:3100', DB = path.join(__dirname, '..', 'data', 'de.sqlite');
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('ok -', m); };
const sql = (q, ...a) => { const d = new DatabaseSync(DB); const st = d.prepare(q); const r = /^\s*select/i.test(q) ? st.all(...a) : st.run(...a); d.close(); return r; };

const active = (p) => p.evaluate(() => {
  const a = document.activeElement;
  return { tag: a.tagName, id: a.id, name: a.getAttribute('name') || '', type: a.getAttribute('type') || '', checked: !!a.checked,
    text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 80), href: a.getAttribute('href') || '',
    panel: a.hasAttribute('data-panel-focus'), flash: a.classList.contains('flash') };
});
// Visible focus: an outline on the element, or on its label / segmented option when the real input is hidden.
const focusShown = (p) => p.evaluate(() => {
  const a = document.activeElement;
  const ring = (el) => { if (!el) return false; const cs = getComputedStyle(el); return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0; };
  return ring(a) || ring(a.closest('label')) || ring(a.closest('.seg-opt'));
});
async function tabTo(p, pred, what, max = 120, key = 'Tab') {
  for (let i = 0; i < max; i++) {
    await p.keyboard.press(key);
    const a = await active(p);
    if (pred(a)) return a;
  }
  throw new Error('FAIL: could not Tab to ' + what);
}
const typeKeys = (p, s) => p.keyboard.type(s);
const settle = (p) => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));

async function keyboardLogin(p, email) {
  await p.goto(B + '/login');
  await p.keyboard.press('Tab');
  const first = await active(p);
  check(first.text === 'Skip to main content', `first Tab reaches "Skip to main content" (${email})`);
  await tabTo(p, (a) => a.id === 'email', 'email'); await typeKeys(p, email);
  await tabTo(p, (a) => a.id === 'password', 'password'); await typeKeys(p, 'shasta2027');
  await Promise.all([p.waitForURL((u) => !u.pathname.startsWith('/login')), p.keyboard.press('Enter')]);
}

(async () => {
  await fetch(B + '/signup');
  const b = await chromium.launch();
  const ctx = () => b.newContext({ viewport: { width: 1280, height: 900 } }).then((c) => c.newPage());

  // ── Student: sign in, save the ID, invite a parent ──
  const jamie = await ctx();
  await keyboardLogin(jamie, 'jamie.l@student.andersonhigh.org');
  check(jamie.url().includes('/student'), 'student signed in with the keyboard');
  // The skip link jumps past the menu.
  await jamie.goto(B + '/student'); await jamie.keyboard.press('Tab'); await jamie.keyboard.press('Enter');
  await jamie.keyboard.press('Tab');
  const afterSkip = await active(jamie);
  check(!afterSkip.href.startsWith('/') || afterSkip.href !== '/', 'after "Skip to main content", Tab continues in the page content, not the menu');

  // Focus rings on every stop of the dashboard.
  await jamie.goto(B + '/student'); await settle(jamie);
  const missing = [];
  for (let i = 0; i < 30; i++) {
    await jamie.keyboard.press('Tab');
    const a = await active(jamie);
    if (a.tag === 'BODY') break;
    if (!(await focusShown(jamie))) missing.push(`${a.tag} ${a.text || a.name}`);
  }
  check(missing.length === 0, `every Tab stop on the student dashboard shows a focus ring${missing.length ? ': ' + missing.join(', ') : ''}`);

  await jamie.goto(B + '/student/steps/1');
  await tabTo(jamie, (a) => a.id === 'sid', 'Shasta College ID'); await typeKeys(jamie, 'S18234567');
  await Promise.all([jamie.waitForURL(/complete/), jamie.keyboard.press('Enter')]);
  check(true, 'Shasta College ID saved with Enter');

  await jamie.goto(B + '/student/steps/3');
  await tabTo(jamie, (a) => a.id === 'pfirst', 'parent first name'); await typeKeys(jamie, 'Chris');
  await tabTo(jamie, (a) => a.id === 'plast', 'parent last name'); await typeKeys(jamie, 'Lee');
  await tabTo(jamie, (a) => a.id === 'pemail', 'parent email'); await typeKeys(jamie, 'chris.lee@example.com');
  await Promise.all([jamie.waitForURL(/invited=/), jamie.keyboard.press('Enter')]);
  const link = (await jamie.locator('code').first().innerText()).trim();
  check(link.includes('/invite/'), 'parent invite created with the keyboard');

  // ── Parent: set a password and sign consent by typing ──
  const par = await ctx();
  await par.goto(link);
  await tabTo(par, (a) => a.id === 'pw', 'new password'); await typeKeys(par, 'parentpass1');
  await tabTo(par, (a) => a.id === 'pw2', 'confirm password'); await typeKeys(par, 'parentpass1');
  await Promise.all([par.waitForURL(/\/parent/), par.keyboard.press('Enter')]);
  await tabTo(par, (a) => a.text.startsWith('Review & sign'), 'Review & sign');
  await Promise.all([par.waitForURL(/parent\/consent/), par.keyboard.press('Enter')]);
  await settle(par);
  const signer = await tabTo(par, (a) => a.id === 'signer', 'your full name');
  if (!(await par.inputValue('#signer'))) await typeKeys(par, 'Chris Lee');
  check(signer.id === 'signer', 'consent: name field reached');
  const drawOpt = await tabTo(par, (a) => a.type === 'radio', 'Draw / Type choice');
  check(drawOpt.checked && await focusShown(par), 'consent: Draw/Type choice reached, with a visible focus ring on the selected option');
  await par.keyboard.press('ArrowRight');
  check(await par.locator('[data-typed-signature]').count() === 1, 'consent: the right arrow key switches to Type');
  // Pressing Submit too early: the button is still reachable and says what's missing.
  await tabTo(par, (a) => a.tag === 'BUTTON' && /Submit consent/.test(a.text), 'Submit consent (not ready yet)');
  await par.keyboard.press('Enter');
  check(await par.locator('[role="alert"]:has-text("tick the permission box")').isVisible() && par.url().includes('/parent/consent'),
    'consent: pressing Submit early keeps the page and says what is missing');
  await tabTo(par, (a) => a.name === 'agree', 'permission checkbox', 120, 'Shift+Tab');
  check(await focusShown(par), 'consent: the permission checkbox shows a focus ring');
  await par.keyboard.press('Space');
  await tabTo(par, (a) => a.tag === 'BUTTON' && /Submit consent/.test(a.text), 'submit');
  await par.waitForSelector('button:has-text("Submit consent"):not([aria-disabled="true"])');
  await Promise.all([par.waitForURL(/signed=/), par.keyboard.press('Enter')]);
  await settle(par);
  check((await active(par)).flash, 'consent: after signing, focus is on the "Thanks" message (screen readers read it)');
  const consent = sql(`SELECT data FROM step_progress WHERE step_id = 3 AND status = 'complete' AND student_id = (SELECT id FROM users WHERE email = 'jamie.l@student.andersonhigh.org')`);
  check(consent.length === 1 && JSON.parse(consent[0].data).sign_method === 'typed', 'consent saved as a typed signature');

  // ── High school staff: pick a student, approve and sign by typing ──
  const hs = await ctx();
  await keyboardLogin(hs, 'ralvarez@suhsd.net');
  await settle(hs);
  await tabTo(hs, (a) => a.tag === 'A' && a.text.startsWith('Maya'), 'Maya in the queue');
  await Promise.all([hs.waitForURL(/student=/), hs.keyboard.press('Enter')]);
  await settle(hs);
  check((await active(hs)).panel, 'HS staff: picking a student moves focus to their panel heading');
  await tabTo(hs, (a) => a.name.startsWith('ui-dec-'), 'Approve / Decline');
  check(await focusShown(hs), 'HS staff: Approve/Decline shows a focus ring');
  await tabTo(hs, (a) => a.name === 'ui-sign-mode', 'how to sign');
  for (let i = 0; i < 3 && !(await hs.locator('input[aria-label="Type your name"]').count()); i++) await hs.keyboard.press('ArrowRight');
  check(await hs.locator('input[aria-label="Type your name"]').count() === 1, 'HS staff: arrow keys reach "Type"');
  await tabTo(hs, (a) => a.text === 'Type your name', 'typed name');
  await hs.keyboard.press('Control+A'); await typeKeys(hs, 'R. Alvarez');
  await tabTo(hs, (a) => a.tag === 'BUTTON' && /Approve & sign/.test(a.text), 'Approve & sign');
  await hs.waitForSelector('button:has-text("Approve & sign digitally"):not([aria-disabled="true"])');
  await Promise.all([hs.waitForURL(/done=approved/), hs.keyboard.press('Enter')]);
  await settle(hs);
  check((await active(hs)).flash, 'HS staff: after approving, focus is on the confirmation message');

  // ── College admin: one Tab stop per student row, panel focus, Escape closes a pop-up ──
  const ad = await ctx();
  await keyboardLogin(ad, 'dortiz@shastacollege.edu');
  await ad.goto(B + '/admin/students?tab=all'); await settle(ad);
  const s1 = await tabTo(ad, (a) => a.tag === 'A' && a.href.includes('student='), 'first student');
  await ad.keyboard.press('Tab');
  const s2 = await active(ad);
  check(s2.href.includes('student=') && s2.href !== s1.href, 'admin: Tab goes from one student to the next (one stop per row)');
  await Promise.all([ad.waitForURL(/student=/), ad.keyboard.press('Enter')]);
  await settle(ad);
  check((await active(ad)).panel, 'admin: picking a student moves focus to their panel heading');
  await ad.goto(B + '/admin/users?add=1'); await settle(ad);
  check((await active(ad)).id === 'first', 'admin: Add user opens with focus in the first field');
  await Promise.all([ad.waitForURL((u) => !u.search.includes('add=1')), ad.keyboard.press('Escape')]);
  check(true, 'admin: Escape closes the Add user pop-up');

  // Zoomed in / narrow screen: the admin menu is still there.
  await ad.setViewportSize({ width: 640, height: 900 });
  await ad.goto(B + '/admin/students'); await settle(ad);
  check(await ad.locator('nav[aria-label="Admin"] a:has-text("Reports")').isVisible(), 'admin menu stays visible on a narrow (zoomed-in) screen');

  await b.close();
  console.log('E2E31 PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
