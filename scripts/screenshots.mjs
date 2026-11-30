import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

// Screenshots for a pull request body, taken against the local e2e stack: the test
// API on 8281, a production build of the app served on 4173.
//
//   node scripts/screenshots.mjs <topic>
//
// Writes .github/screenshots/<topic>/phone-390.png and desktop-1280.png.

const API = 'http://127.0.0.1:8281';
const WEB = 'http://127.0.0.1:4173';
const topic = process.argv[2];

if (!topic) {
    console.error('usage: node scripts/screenshots.mjs <topic>');
    process.exit(1);
}

const out = `.github/screenshots/${topic}`;
mkdirSync(out, { recursive: true });

const signIn = async (page) => {
    await page.goto(`${WEB}/auth/login`);

    const form = page.locator('form');

    // Polish labels: the language is pinned to `pl` so the screenshots show what the
    // students actually see.
    await form.getByLabel('Nickname lub e-mail').fill('kierownik');
    await form.getByLabel('Hasło').fill('kierownik-e2e-test');
    await form.getByRole('button', { name: /zaloguj/i }).click();
    await page.waitForURL((url) => !url.pathname.endsWith('/auth/login'));
};

const shoot = async (browser, name, viewport, path, prepare) => {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
    const page = await context.newPage();

    await page.addInitScript(() => window.localStorage.setItem('massage.lang', 'pl'));
    await page.goto(`${WEB}${path}`);
    await prepare?.(page);

    await page.waitForTimeout(600);

    const file = `${out}/${name}.png`;
    await page.screenshot({ path: file, fullPage: true });
    console.log(file);

    await context.close();
};

const browser = await chromium.launch();

for (const [name, viewport] of [
    ['phone-390', { width: 390, height: 844 }],
    ['desktop-1280', { width: 1280, height: 900 }],
]) {
    // The form itself, signed in as the admin who can write a lecture.
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
    const page = await context.newPage();

    await page.addInitScript(() => window.localStorage.setItem('massage.lang', 'pl'));
    await signIn(page);
    await page.goto(`${WEB}/lectures/create`);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    console.log(`${out}/${name}.png`);
    await context.close();

    // The same form after pressing the header save with empty fields: the fail banner
    // sits under the header, which is what the move is for.
    await shoot(
        browser,
        `${name}-validation`,
        viewport,
        '/lectures/create',
        async (p) => {
            await signIn(p);
            await p.goto(`${WEB}/lectures/create`);
            await p.getByRole('button', { name: /Zapisz|Save/ }).first().click();
            await p.waitForTimeout(400);
        },
    ).catch((error) => console.error('validation shot refused:', error.message));
}

await browser.close();
