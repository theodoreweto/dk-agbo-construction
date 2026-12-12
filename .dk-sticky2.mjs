import puppeteer from "puppeteer-core";
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
for (const variant of ["html-only", "body-only", "both-visible"]) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto("http://127.0.0.1:8099/index.html", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.evaluate((v) => {
    if (v === "html-only" || v === "both-visible") document.documentElement.style.overflowX = "visible";
    if (v === "both-visible") document.body.style.overflowX = "visible";
  }, variant);
  await new Promise((r) => setTimeout(r, 800));
  await page.evaluate(() => window.scrollTo(0, 1200));
  await new Promise((r) => setTimeout(r, 400));
  const res = await page.evaluate(() => {
    const h = document.querySelector(".site-header");
    return { top: Math.round(h.getBoundingClientRect().top), scrollY, overflowX: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth) };
  });
  console.log(variant, res);
  await page.close();
}
await browser.close();
