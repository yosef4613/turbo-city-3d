// תחליף ל-playwright בריצה הרצופה (story_marathon.mjs): כל בוט "פותח דפדפן" ומקבל את אותו עמוד שכבר רץ — בלי טעינה מחדש.
import { chromium as real } from 'playwright';
const CDP = process.env.STORY_CDP;
export const chromium = { launch: async () => {
  const b = await real.connectOverCDP(CDP), page = b.contexts()[0].pages().find((p) => p.url().startsWith('http')) || b.contexts()[0].pages()[0];
  page.goto = async () => null; page.addInitScript = async () => {}; page.close = async () => {};
  page.reload = async () => { throw new Error('בריצה הרצופה אין טעינה מחדש'); };
  return { newPage: async () => page, close: async () => {}, contexts: () => b.contexts() };
} };
