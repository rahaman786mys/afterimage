import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const outDir = resolve(root, 'media', 'tour');
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  recordVideo: { dir: outDir, size: { width: 1920, height: 1080 } },
});
const page = await context.newPage();
const started = Date.now();
const at = async (seconds) => {
  const wait = seconds * 1000 - (Date.now() - started);
  if (wait > 0) await page.waitForTimeout(wait);
};

await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(300);

async function cursor() {
  await page.evaluate(() => {
    if (document.getElementById('demo-cursor')) return;
    const style = document.createElement('style');
    style.textContent = `
      #demo-cursor{position:fixed;z-index:2147483647;width:17px;height:17px;border:2px solid #fff;border-radius:50%;
        background:rgba(97,228,220,.38);box-shadow:0 0 16px rgba(97,228,220,.9);pointer-events:none;
        transform:translate(-50%,-50%);transition:left .1s linear,top .1s linear,width .12s,height .12s,background .12s}
      #demo-cursor.is-down{width:9px;height:9px;background:rgba(255,121,110,.7)}
    `;
    document.head.appendChild(style);
    const dot = document.createElement('div');
    dot.id = 'demo-cursor';
    dot.style.left = '50%';
    dot.style.top = '50%';
    document.body.appendChild(dot);
    const move = (event) => {
      dot.style.left = `${event.clientX}px`;
      dot.style.top = `${event.clientY}px`;
    };
    window.addEventListener('mousemove', move, true);
    window.addEventListener('mousedown', () => dot.classList.add('is-down'), true);
    window.addEventListener('mouseup', () => dot.classList.remove('is-down'), true);
  });
}

await cursor();
await page.mouse.move(1260, 510, { steps: 30 });
await at(12);

// Problem section
await page.locator('#problem').scrollIntoViewIfNeeded();
await page.mouse.move(820, 760, { steps: 30 });
await at(30);

// Studio overview
await page.getByRole('link', { name: /Open Studio/i }).first().click();
await page.waitForTimeout(600);
await page.mouse.move(1180, 620, { steps: 30 });
await at(42);

// Trace explorer and click the late gap
await page.getByRole('button', { name: /Trace Explorer/i }).click();
await page.waitForTimeout(700);
await page.locator('g.segment--late').first().click();
await page.mouse.move(390, 640, { steps: 30 });
await at(60);

// Timeline
await page.locator('.timeline').scrollIntoViewIfNeeded();
await page.mouse.move(820, 440, { steps: 30 });
await at(74);

// Comparison
await page.getByRole('button', { name: /Comparison/i }).click();
await page.waitForTimeout(600);
await page.mouse.move(1200, 520, { steps: 30 });
await at(80);

// Experiment lab
await page.getByRole('button', { name: /Experiment/i }).click();
await page.waitForTimeout(500);
await page.mouse.move(620, 540, { steps: 30 });
await at(100);

// Native source on GitHub (brief)
await page.goto('https://github.com/rahaman786mys/afterimage/blob/main/native/qnx/qnx_engine.c', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(900);
await page.evaluate(() => {
  const text = document.body.innerText;
  if (text.includes('TimerTimeout')) {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.includes('TimerTimeout')) {
        node.parentElement?.scrollIntoView({ block: 'center' });
        break;
      }
    }
  }
});
await at(107);

// Kernel trace in the Studio
await page.goto('http://localhost:4173/#/studio?pair=qnxqemu01&view=explorer&job=160', { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await page.locator('.inspector').scrollIntoViewIfNeeded();
await page.mouse.move(980, 560, { steps: 30 });
await at(120);

// Evidence checks on the QNX pair
await page.goto('http://localhost:4173/#/studio?pair=qnxqemu01&view=evidence&job=160', { waitUntil: 'networkidle' });
await page.locator('.checks-table').scrollIntoViewIfNeeded();
await page.mouse.move(980, 500, { steps: 30 });
await at(140);

// Codelab
await page.goto('http://localhost:4173/#/docs/codelab', { waitUntil: 'networkidle' });
await page.mouse.move(900, 480, { steps: 30 });
await at(155);

// Close on the product thesis
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
await page.mouse.move(1260, 480, { steps: 30 });
await at(165);

const video = page.video();
await context.close();
await browser.close();
const path = await video.path();
console.log(path);

