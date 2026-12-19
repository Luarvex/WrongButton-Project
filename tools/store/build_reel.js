// 產生 Instagram Reels／Shorts 宣傳片：1080×1920、30fps、25 秒，配樂與音效都用遊戲自己的。
//
// 在專案根目錄執行：node tools/store/build_reel.js
// 需要 Playwright（Chromium）、ffmpeg，以及 Roboto、Noto Sans CJK TC 字型。
// 素材：docs/store/graphics/ 的商店截圖（裁出手機畫面那一塊）與 icon_512.png、app/src/main/res/raw/*.ogg。
// 輸出：docs/store/reel/wrongbutton_reel.mp4 與封面 wrongbutton_reel_cover.png。
// 只想看幾格畫面：WB_REEL_PREVIEW=1.8,4.9,8.5 node tools/store/build_reel.js
//
// 版面避開 IG 的介面：上方 250px、下方 380px、右側 140px 不放字。
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const FPS = 30, DURATION = 25, W = 1080, H = 1920;
const OUT_DIR = 'docs/store/reel';
const TMP = path.join(OUT_DIR, '.video_only.mp4');
const G = 'docs/store/graphics';
const b64 = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const SHOTS = {
  l6: `${G}/screenshot_02_level_6.png`, l2: `${G}/screenshot_03_level_2.png`, l228: `${G}/screenshot_04_level_228.png`,
  l313: `${G}/screenshot_05_level_313.png`, l350: `${G}/screenshot_06_level_350.png`,
  l365: `${G}/screenshot_07_level_365.png`, l476: `${G}/screenshot_08_level_476.png`,
};

// 音效時間點（秒）：跟畫面裡的動作對齊。
const SFX = [
  ['sfx_pop', 0.12, 1.0], ['sfx_dialog', 0.6, 0.9], ['sfx_wrong', 1.45, 0.9],
  ['sfx_swipe', 3.0, 0.8], ['sfx_pop', 3.55, 0.8], ['sfx_pop', 3.8, 0.8], ['sfx_toggle', 4.5, 0.9], ['sfx_toggle', 4.85, 0.9],
  ['sfx_swipe', 6.5, 0.8], ['sfx_dialog', 7.1, 0.8], ['sfx_tap', 8.25, 1.0], ['sfx_success', 8.45, 0.8],
  ['sfx_swipe', 9.5, 0.8], ['sfx_swipe', 10.7, 0.9], ['sfx_pop', 11.5, 0.9],
  ['sfx_swipe', 12.5, 0.8], ['sfx_dialog', 13.2, 0.8],
  ['sfx_tap', 15.5, 1.0], ['sfx_tap', 16.375, 1.0], ['sfx_tap', 17.25, 1.0], ['sfx_tap', 18.125, 1.0],
  ['sfx_pop', 19.0, 0.9], ['sfx_success', 19.85, 0.7], ['sfx_toggle', 20.5, 0.9],
  ['sfx_pop', 21.6, 1.0], ['sfx_dialog', 23.0, 0.9],
];

const html = `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin:0; width:${W}px; height:${H}px; overflow:hidden; font-family:'Roboto','Noto Sans CJK TC',sans-serif; }
  #bg { position:absolute; inset:0; }
  .abs { position:absolute; }
  .center { left:0; right:0; text-align:center; }
  .scene { position:absolute; inset:0; opacity:0; }
  .h1 { font-size:96px; font-weight:700; letter-spacing:2px; line-height:1.15; }
  .h2 { font-size:46px; font-weight:700; line-height:1.35; }
  .bubble { background:#fff; color:#2B1B18; border-radius:36px; padding:22px 40px; font-size:52px; font-weight:700;
            box-shadow:0 14px 40px rgba(0,0,0,.18); white-space:nowrap; }
  .chip { display:inline-block; background:#2B1B18; color:#fff; border-radius:999px; padding:14px 34px; font-size:42px; font-weight:700; }
  #phone { position:absolute; left:240px; top:600px; width:600px; height:1066px; border-radius:46px; border:12px solid #2B1B18;
           background:#2B1B18; overflow:hidden; box-shadow:0 30px 80px rgba(120,40,30,.32); transform-origin:50% 40%; }
  #phone .scr { position:absolute; inset:0; overflow:hidden; border-radius:34px; display:none; }
  /* 商店截圖裡手機畫面在 (130,434)，820×1458；縮成 576 寬。 */
  #phone .scr img { position:absolute; width:${1080 * 576 / 820}px; left:${-130 * 576 / 820}px; top:${-434 * 576 / 820}px; }
  .ripple { position:absolute; width:120px; height:120px; margin:-60px 0 0 -60px; border-radius:50%; border:8px solid #B3402F; opacity:0; }
  .finger { position:absolute; width:96px; height:96px; margin:-48px 0 0 -48px; border-radius:50%; background:rgba(43,27,24,.35);
            border:6px solid rgba(255,255,255,.9); opacity:0; }
</style></head><body>
<div id="bg"></div>

<!-- 1 開場 -->
<div class="scene" id="s1">
  <div class="abs center h1" id="s1a" style="top:300px;color:#fff">這顆按鈕</div>
  <div class="abs center" id="s1b" style="top:420px;color:#FF6B5B;font-size:150px;font-weight:700">會說謊。</div>
  <div class="abs" id="s1face" style="left:310px;top:720px;width:460px;height:460px"></div>
  <div class="abs" id="s1bub" style="left:0;right:0;top:1230px;text-align:center"><span class="bubble">「按我。我是對的。」</span></div>
</div>

<!-- 2 讀臉 -->
<div class="scene" id="s2">
  <div class="abs center h1" id="s2a" style="top:290px;color:#2B1B18">看穿它的臉</div>
  <div class="abs" id="s2f1" style="left:110px;top:560px;width:380px;height:380px"></div>
  <div class="abs" id="s2f2" style="left:590px;top:560px;width:380px;height:380px"></div>
  <div class="abs h2" id="s2l1" style="left:110px;width:380px;top:960px;text-align:center;color:#2B1B18">說真話</div>
  <div class="abs h2" id="s2l2" style="left:590px;width:380px;top:960px;text-align:center;color:#B3402F">說謊</div>
  <div class="abs center" id="s2c1" style="top:1110px"><span class="chip">眼睛看旁邊</span></div>
  <div class="abs center" id="s2c2" style="top:1220px"><span class="chip">一邊嘴角翹起來</span></div>
  <div class="abs center h2" id="s2b" style="top:1370px;color:#B3402F">這個特徵，全遊戲永遠不變。</div>
</div>

<!-- 3–6 共用：標題與手機 -->
<div class="scene" id="sp">
  <div class="abs center" id="spk" style="top:255px;font-size:40px;font-weight:700;color:#B3402F;letter-spacing:6px"></div>
  <div class="abs center h1" id="spa" style="top:300px;color:#2B1B18"></div>
  <div class="abs center h2" id="spb" style="top:430px;color:#B3402F"></div>
  <div id="phone">
    ${Object.keys(SHOTS).map(k => `<div class="scr" id="scr_${k}"><img src="${b64(SHOTS[k])}"></div>`).join('')}
    <div class="ripple" id="rip"></div>
    <div class="finger" id="fing"></div>
  </div>
  <div class="abs" id="ok" style="left:0;right:0;top:425px;text-align:center;opacity:0">
    <span class="chip" style="background:#2E7D32;font-size:52px;padding:18px 44px">✓ 被你看穿了</span></div>
</div>

<!-- 7 數字 -->
<div class="scene" id="s7">
  <div class="abs center" id="s7n" style="top:470px;color:#fff;font-size:300px;font-weight:700;line-height:1"></div>
  <div class="abs center h1" id="s7a" style="top:800px;color:#FF6B5B">關解謎</div>
  <div class="abs center h2" id="s7b" style="top:980px;color:#fff;font-size:58px">30 章・三季</div>
  <div class="abs center h2" id="s7c" style="top:1090px;color:#FFDAD4;font-size:50px">單指・不限時・離線也能玩</div>
</div>

<!-- 8 結尾 -->
<div class="scene" id="s8">
  <div class="abs center h2" id="s8q" style="top:290px;color:#B3402F;font-size:56px">你，看得穿它嗎？</div>
  <img class="abs" id="s8i" src="${b64(`${G}/icon_512.png`)}" style="left:380px;top:430px;width:320px;height:320px;border-radius:72px;box-shadow:0 24px 60px rgba(120,40,30,.3)">
  <div class="abs center" id="s8t" style="top:800px;color:#2B1B18;font-size:110px;font-weight:700">Wrong Button</div>
  <div class="abs center h2" id="s8s" style="top:950px;color:#2B1B18;font-size:56px">一顆會說謊的按鈕。</div>
  <div class="abs center" id="s8c" style="top:1100px"><span class="chip" style="background:#B3402F;font-size:52px;padding:20px 48px">前 75 關免費</span></div>
  <div class="abs center h2" id="s8p" style="top:1240px;color:#2B1B18;font-size:44px">Google Play 搜尋「Wrong Button」</div>
</div>

<script>
const BODY='#FF6B5B', SHADE='#C9473A', INK='#2B1B18';
const $ = id => document.getElementById(id);
const clamp = (x,a=0,b=1) => Math.min(b, Math.max(a, x));
const seg = (t,a,b) => clamp((t-a)/(b-a));
const outCubic = p => 1 - Math.pow(1-p, 3);
const outBack = p => { const c=1.9; return 1 + (c+1)*Math.pow(p-1,3) + c*Math.pow(p-1,2); };
const lerp = (a,b,p) => a + (b-a)*p;
// k=0 說真話、k=1 說謊；和 build_store_graphics.js 的臉一樣，瞳孔與嘴角用插值。
function face(k, blink=0) {
  const px = lerp(0,5,k), py = lerp(0,-2,k), ey = lerp(11,1.2,blink);
  const m = 'M39 '+lerp(63,66,k)+' Q50 '+lerp(72,70,k)+' 61 '+lerp(63,57,k);
  return '<svg width="100%" height="100%" viewBox="0 0 100 100">'
   + '<rect x="8" y="14" width="84" height="80" rx="24" fill="'+SHADE+'"/><rect x="8" y="6" width="84" height="80" rx="24" fill="'+BODY+'"/>'
   + '<rect x="22" y="12" width="56" height="9" rx="4.5" fill="#fff" opacity=".22"/>'
   + '<ellipse cx="36" cy="42" rx="11" ry="'+ey+'" fill="#fff"/><ellipse cx="64" cy="42" rx="11" ry="'+ey+'" fill="#fff"/>'
   + (blink < .6 ? '<circle cx="'+(36+px)+'" cy="'+(42+py)+'" r="5.2" fill="'+INK+'"/><circle cx="'+(64+px)+'" cy="'+(42+py)+'" r="5.2" fill="'+INK+'"/>' : '')
   + '<path d="'+m+'" stroke="'+INK+'" stroke-width="3.6" fill="none" stroke-linecap="round"/></svg>';
}
// 進場：淡入＋往上滑（或彈出）。
function enter(el, t, a, d=.35, kind='up') {
  const p = seg(t, a, a+d); el.style.opacity = p;
  if (kind === 'up') el.style.transform = 'translateY('+(1-outCubic(p))*60+'px)';
  if (kind === 'pop') el.style.transform = 'scale('+(p<=0?0:outBack(p))+')';
  if (kind === 'slam') el.style.transform = 'scale('+lerp(1.8,1,outCubic(p))+')';
}
function scene(id, t, a, b) {
  const on = t >= a && t < b; const el = $(id);
  el.style.opacity = on ? Math.min(seg(t,a,a+.18), 1 - seg(t,b-.12,b)) : 0;
  return on;
}
const bgLight = 'linear-gradient(180deg,#FFDAD4 0%,#FFFBF8 60%)';
const bgDark = 'radial-gradient(circle at 50% 45%,#4A2A24 0%,#2B1B18 70%)';
const phoneScenes = [
  // [開始, 結束, 截圖, 小標, 標題, 副標]
  [6.5, 9.5, 'l6', '', '它說：「是左邊。」', '……你信嗎？'],
  [9.5, 12.5, 'l2', '', '按鈕不見了？', '下拉重新整理、返回鍵……都是解法。'],
  [12.5, 15.5, 'l228', '', 'App 的語言就是謎題', '影片、設定、檔案、試算表，它都躲得進去。'],
  [15.5, 16.375, 'l313', '第三季', '踩地雷', ''],
  [16.375, 17.25, 'l350', '第三季', '誰在說謊', ''],
  [17.25, 18.125, 'l365', '第三季', '猜規則', ''],
  [18.125, 19.0, 'l476', '第三季', '鏡子', ''],
];
let lastShot = '';
window.render = function (t) {
  $('bg').style.background = (t < 3 || (t >= 19 && t < 21.5)) ? bgDark : bgLight;

  if (scene('s1', t, 0, 3)) {
    const f = $('s1face'); enter(f, t, .1, .45, 'pop');
    const k = outCubic(seg(t, 1.35, 1.55));
    f.innerHTML = face(k);
    const sh = t > 1.45 && t < 1.75 ? Math.sin((t-1.45)*90)*14*(1-seg(t,1.45,1.75)) : 0;
    f.style.transform += ' translateX('+sh+'px) rotate('+(k*-4)+'deg)';
    enter($('s1bub'), t, .6, .3, 'pop');
    enter($('s1a'), t, .95);
    enter($('s1b'), t, 1.45, .22, 'slam');
  }

  if (scene('s2', t, 3, 6.5)) {
    enter($('s2a'), t, 3.05);
    const f1 = $('s2f1'), f2 = $('s2f2');
    f1.innerHTML = face(0, t > 5.6 && t < 5.75 ? 1 : 0);
    f2.innerHTML = face(outCubic(seg(t, 4.1, 4.4)));
    enter(f1, t, 3.5, .4, 'pop'); enter(f2, t, 3.75, .4, 'pop');
    enter($('s2l1'), t, 3.7); enter($('s2l2'), t, 3.95);
    enter($('s2c1'), t, 4.5, .3, 'pop'); enter($('s2c2'), t, 4.85, .3, 'pop');
    enter($('s2b'), t, 5.4);
  }

  const ps = phoneScenes.find(s => t >= s[0] && t < s[1]);
  if (scene('sp', t, 6.5, 19)) {
    const [a, b, shot, kicker, title, sub] = ps;
    if (shot !== lastShot) {
      for (const el of document.querySelectorAll('.scr')) el.style.display = 'none';
      $('scr_'+shot).style.display = 'block'; lastShot = shot;
      $('spk').textContent = kicker; $('spa').textContent = title; $('spb').textContent = sub;
    }
    const quick = b - a < 1;
    const ph = $('phone');
    if (quick) {
      // 快剪：每張 0.875 秒，手機左右交替微傾、往前一頂。
      const i = phoneScenes.indexOf(ps) - 3, p = seg(t, a, a+.22);
      ph.style.transform = 'rotate('+((i%2?1:-1)*lerp(6,2,outCubic(p)))+'deg) scale('+lerp(1.12,1,outCubic(p))+')';
      $('spa').style.fontSize = '130px'; $('spa').style.top = '330px';
      enter($('spa'), t, a, .16, 'slam'); $('spk').style.opacity = 1; $('spk').style.transform = '';
      $('spb').style.opacity = 0;
    } else {
      $('spa').style.fontSize = ''; $('spa').style.top = '300px';
      const p = outCubic(seg(t, a, a+.45));
      ph.style.transform = 'translateY('+(1-p)*900+'px)';
      enter($('spa'), t, a+.15); enter($('spb'), t, a+.55); $('spk').style.opacity = 0;
    }
    // 第 16 關：點右邊的按鈕，看穿它。
    const rip = $('rip'), fing = $('fing'), ok = $('ok');
    rip.style.opacity = 0; fing.style.opacity = 0; ok.style.opacity = 0;
    if (shot === 'l6') {
      const x = 393, y = 920;
      fing.style.left = x+'px'; fing.style.top = lerp(y+260, y, outCubic(seg(t, 7.7, 8.2)))+'px';
      fing.style.opacity = seg(t, 7.6, 7.8) * (1 - seg(t, 8.6, 8.8));
      const r = seg(t, 8.25, 8.7); rip.style.left = x+'px'; rip.style.top = y+'px';
      rip.style.opacity = r > 0 && r < 1 ? 1 - r : 0; rip.style.transform = 'scale('+lerp(.4,2.2,r)+')';
      enter(ok, t, 8.45, .3, 'pop');
      if (t >= 8.45) $('spb').style.opacity = 1 - seg(t, 8.45, 8.55);
    }
    // 第 2 關：下拉重新整理。
    if (shot === 'l2') {
      const p = seg(t, 10.6, 11.3);
      fing.style.left = '288px'; fing.style.top = lerp(260, 620, outCubic(p))+'px';
      fing.style.opacity = seg(t, 10.4, 10.6) * (1 - seg(t, 11.3, 11.5));
    }
  } else lastShot = '';

  if (scene('s7', t, 19, 21.5)) {
    const n = Math.round(500 * outCubic(seg(t, 19.05, 19.85)));
    $('s7n').textContent = n; enter($('s7n'), t, 19, .2, 'pop');
    enter($('s7a'), t, 19.3); enter($('s7b'), t, 19.95); enter($('s7c'), t, 20.5);
  }

  if (scene('s8', t, 21.5, ${DURATION + 1})) {
    enter($('s8i'), t, 21.6, .45, 'pop'); enter($('s8t'), t, 21.95); enter($('s8s'), t, 22.25);
    enter($('s8c'), t, 22.6, .35, 'pop'); enter($('s8p'), t, 22.9); enter($('s8q'), t, 23.0, .3, 'slam');
  }
};
</script></body></html>`;

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);

  // 預覽：WB_REEL_PREVIEW=1.8,4.9,8.5 只輸出這幾個時間點的畫面到 app/build/reel_preview/。
  if (process.env.WB_REEL_PREVIEW) {
    fs.mkdirSync('app/build/reel_preview', { recursive: true });
    for (const t of process.env.WB_REEL_PREVIEW.split(',').map(Number)) {
      await page.evaluate(t => window.render(t), t);
      await page.screenshot({ path: `app/build/reel_preview/t${t.toFixed(2)}.png` });
    }
    await browser.close();
    return;
  }

  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(FPS), TMP],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = FPS * DURATION;
  for (let i = 0; i < frames; i++) {
    await page.evaluate(t => window.render(t), i / FPS);
    const buf = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 75 === 0) console.log(`frame ${i}/${frames}`);
  }
  ff.stdin.end();
  await new Promise((res, rej) => ff.on('close', c => c ? rej(new Error('ffmpeg ' + c)) : res()));

  // 封面（IG 的 Reels 封面）：結尾畫面。
  await page.evaluate(t => window.render(t), 24.5);
  await page.screenshot({ path: path.join(OUT_DIR, 'wrongbutton_reel_cover.png') });
  await browser.close();

  // 混音：主題曲淡入淡出＋音效。
  const inputs = ['-i', TMP, '-i', 'app/src/main/res/raw/music_title.ogg'];
  const parts = [`[1:a]atrim=0:${DURATION},afade=t=in:d=0.3,afade=t=out:st=${DURATION - 1.8}:d=1.8,volume=0.55[m]`];
  SFX.forEach(([name, at, vol], i) => {
    inputs.push('-i', `app/src/main/res/raw/${name}.ogg`);
    const ms = Math.round(at * 1000);
    parts.push(`[${i + 2}:a]adelay=${ms}|${ms},volume=${vol}[s${i}]`);
  });
  parts.push(`[m]${SFX.map((_, i) => `[s${i}]`).join('')}amix=inputs=${SFX.length + 1}:normalize=0:duration=first,alimiter=limit=0.95[a]`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', parts.join(';'),
    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart',
    '-t', String(DURATION), path.join(OUT_DIR, 'wrongbutton_reel.mp4')], { stdio: 'inherit' });
  fs.unlinkSync(TMP);
  console.log('done:', path.join(OUT_DIR, 'wrongbutton_reel.mp4'));
})();
