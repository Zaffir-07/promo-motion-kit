// Optional maintainer tool. Uses Playwright, Chrome and an FFmpeg executable.
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { writeFile } = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const ffmpeg = process.argv[2] || 'ffmpeg';
const codec = process.argv[3] || 'libx264';
const base = __dirname;
const previews = ['01-harga','02-waktu','03-rasa'];

async function render(page,index) {
  const name = previews[index];
  const output = path.join(base,name+'.mp4');
  const args = [
    '-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30',
    '-vcodec','mjpeg','-i','pipe:0','-an','-c:v',codec,'-pix_fmt','yuv420p',
    ...(codec === 'libx264' ? ['-preset','fast','-crf','18'] : ['-b:v','6500k']),
    '-bsf:v','h264_metadata=level=40','-movflags','+faststart',output
  ];
  const encoder = spawn(ffmpeg,args,{stdio:['pipe','ignore','inherit']});
  encoder.stdin.on('error', error => { if (error.code !== 'EPIPE') console.error(error); });
  const ended = once(encoder,'close');
  const failure = ended.then(([code]) => { if (code !== 0) throw Error(name+' FFmpeg failed: '+code); });
  failure.catch(() => {});
  try {
    for (let first=0;first<210;first+=10) {
      const frames = await page.evaluate(({index,first}) => {
        const {FPS,examples,draw} = window.PromoMotion;
        return Array.from({length:10},(_,i) => {
          draw(window.demoContext,window.demoPhoto,examples[index],(first+i)/FPS);
          return window.demoCanvas.toDataURL('image/jpeg',.97).split(',')[1];
        });
      },{index,first});
      for (const frame of frames) {
        const ready = encoder.stdin.write(Buffer.from(frame,'base64'));
        if (!ready) await Promise.race([once(encoder.stdin,'drain'),failure]);
      }
    }
    encoder.stdin.end();
    await failure;
    const poster = await page.evaluate(index => {
      window.PromoMotion.draw(window.demoContext,window.demoPhoto,window.PromoMotion.examples[index],2);
      return window.demoCanvas.toDataURL('image/jpeg',.94).split(',')[1];
    },index);
    await writeFile(path.join(base,name+'.jpg'),Buffer.from(poster,'base64'));
    console.log(name+' MP4 + JPG');
  } finally {
    if (encoder.exitCode === null && !encoder.stdin.writableEnded) encoder.kill();
  }
}

(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1240,height:930}});
    await page.goto(pathToFileURL(path.join(base,'index.html')).href);
    await page.evaluate(async () => {
      const image = new Image();
      image.src = window.PROMO_DEMO_PHOTO;
      await image.decode();
      window.demoPhoto = image;
      window.demoCanvas = document.createElement('canvas');
      window.demoCanvas.width = 1080;
      window.demoCanvas.height = 1920;
      window.demoContext = window.demoCanvas.getContext('2d');
    });
    for (let index=0;index<previews.length;index+=1) await render(page,index);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
