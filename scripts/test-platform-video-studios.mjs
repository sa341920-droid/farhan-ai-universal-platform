import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const tiktok=await readFile(new URL("../public/tiktok-video-studio.html",import.meta.url),"utf8");
const reels=await readFile(new URL("../public/reels-studio.html",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0177_platform_video_studios.sql",import.meta.url),"utf8");
test("TikTok studio locks platform and uses short-form project API",()=>{assert.match(tiktok,/value="tiktok"/);assert.match(tiktok,/projectType=|projectType='shorts'/);assert.match(tiktok,/api\/v2\/video-studio/);});
test("Reels studio locks Instagram platform and uses short-form project API",()=>{assert.match(reels,/value="instagram"/);assert.match(reels,/api\/v2\/video-studio/);});
test("both modules disclose planning-only integration",()=>{assert.match(migration,/No TikTok OAuth, video rendering or upload/);assert.match(migration,/No Instagram OAuth, video rendering or upload/);});
