import puppeteer from "puppeteer-core";
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
await page.goto("http://127.0.0.1:8099/index.html", { waitUntil: "domcontentloaded", timeout: 30000 });
await new Promise((r) => setTimeout(r, 1200));
console.log("before", await page.evaluate(() => {
  const h = document.querySelector(".site-header");
  return { pos: getComputedStyle(h).position, top: h.getBoundingClientRect().top, scrollY, htmlOverflow: getComputedStyle(document.documentElement).overflowX, bodyOverflow: getComputedStyle(document.body).overflowX };
}));
await page.evaluate(() => window.scrollTo(0, 1200));
await new Promise((r) => setTimeout(r, 600));
console.log("after", await page.evaluate(() => {
  const h = document.querySelector(".site-header");
  return { pos: getComputedStyle(h).position, top: Math.round(h.getBoundingClientRect().top), scrollY, height: Math.round(h.getBoundingClientRect().height) };
}));
await browser.close();
