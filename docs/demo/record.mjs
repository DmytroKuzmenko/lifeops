// The story of docs/images/demo.webp: start an activity with one tap, switch to another, stop, look at the history.
// Run it with record.sh, which builds the application and serves the production build locally.
import { chromium } from 'playwright';
import { phone, startRecording } from './recorder.mjs';

const base = process.env.APP_URL ?? 'http://localhost:4400';
const out = process.env.OUT_FILE ?? '/out/demo.webp';
// The same moment as in the README screenshots; demo data is generated for the two weeks before it.
const now = new Date('2026-12-10T18:40:00+01:00');

const browser = await chromium.launch();
const context = await browser.newContext(phone);
const page = await context.newPage();

// The clock stands still while the demo data is generated from it, so that every recording has the same data.
await page.clock.install({ time: now });
await page.clock.setFixedTime(now);
await page.goto(`${base}/welcome`);
await page.getByTestId('welcome-demo').tap();
await page.waitForURL(/\/home$/);
await page.clock.setSystemTime(now);
await page.clock.resume();
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1000);

const tile = (title) => page.getByTestId('task-tile').filter({ hasText: title }).first();
const timer = (title) => page.getByTestId('timer-title').filter({ hasText: title });

const demo = await startRecording(page, 'One tap starts the timer');
await demo.hold(1500);
await demo.tap(tile('German lesson'));
await timer('German lesson').waitFor();
await demo.hold(2600);

await demo.caption('25 minutes later');
await page.clock.fastForward('25:00');
await demo.hold(1600);

await demo.caption('Tap another activity to switch');
await demo.tap(tile('Reading'));
const confirm = page.getByRole('button', { name: 'Stop and start' });
await confirm.waitFor();
await demo.hold(1400);
await demo.tap(confirm);
await timer('Reading').waitFor();
await demo.hold(1800);

await demo.caption('20 minutes later');
await page.clock.fastForward('20:00');
await demo.hold(1400);

await demo.caption('Stop');
await demo.tap(page.getByTestId('timer-stop'));
// The message with the recorded time can cover the tab bar, so wait until it is gone.
await page.locator('ion-toast').waitFor({ state: 'visible' });
await page.locator('ion-toast').waitFor({ state: 'detached' });
await demo.hold(300);

await demo.caption('Both are in the history');
await demo.tap(page.getByTestId('tab-history'));
await page.waitForURL(/\/history$/);
await demo.hold(3500);

console.log(await demo.save(out));
await browser.close();
