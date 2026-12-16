(() => {
  'use strict';

  const engine = window.PromoMotion;
  const one = id => document.getElementById(id);
  const canvas = one('preview');
  const ctx = canvas.getContext('2d');
  const fields = ['produk','headline','pendukung','detail','cta','tema'];
  let clips = engine.examples.map(clip => ({...clip}));
  let active = 0;
  let photo;
  let playback = 0;
  let exporting = false;
  let exportURLs = [];

  function status(value) {
    one('status').textContent = value;
  }

  function enableControls() {
    one('replay').disabled = !photo;
    for (const id of ['export-one','export-all']) one(id).disabled = exporting || !photo;
    one('photo').disabled = exporting;
    one('csv').disabled = exporting;
  }

  function play(still = false) {
    if (!photo) return;
    cancelAnimationFrame(playback);
    if (still || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      engine.draw(ctx,photo,clips[active],2);
      return;
    }
    const started = performance.now();
    function frame(now) {
      const elapsed = Math.min(engine.SECONDS,(now-started)/1000);
      engine.draw(ctx,photo,clips[active],elapsed);
      if (elapsed < engine.SECONDS) playback = requestAnimationFrame(frame);
    }
    playback = requestAnimationFrame(frame);
  }

  function select(index, animate = true) {
    active = index;
    const pane = one('tabs');
    [...pane.children].forEach((button,i) => {
      button.setAttribute('aria-pressed', String(i === index));
    });
    for (const key of fields) one(key).value = clips[active][key];
    play(!animate);
  }

  function displayTabs() {
    one('tabs').replaceChildren(...clips.map((clip,index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = (index+1)+' · '+clip.varian;
      button.addEventListener('click', () => select(index));
      return button;
    }));
  }

  function loadPhoto(src) {
    return new Promise((resolve,reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(Error('Foto gagal dibuka. Coba JPG, PNG, atau WebP.'));
      image.src = src;
    });
  }

  function recordingType() {
    if (!window.MediaRecorder || !canvas.captureStream) {
      throw Error('Ekspor video belum didukung di browser ini. Buka di Chrome atau Edge desktop.');
    }
    const candidates = [
      ['video/mp4;codecs=avc1.420034','mp4'], ['video/mp4','mp4'],
      ['video/webm;codecs=vp9','webm'], ['video/webm','webm']
    ];
    const selected = candidates.find(([type]) => MediaRecorder.isTypeSupported(type));
    if (!selected) throw Error('Browser ini belum punya format ekspor yang didukung.');
    return selected;
  }

  async function record(sourcePhoto,clip,onProgress) {
    const [mime,ext] = recordingType();
    const output = document.createElement('canvas');
    output.width = engine.WIDTH;
    output.height = engine.HEIGHT;
    const outputCtx = output.getContext('2d');
    engine.draw(outputCtx,sourcePhoto,clip,0);
    const stream = output.captureStream(engine.FPS);
    let raf = 0;
    let recorder;
    try {
      recorder = new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6500000});
      const chunks = [];
      const result = new Promise((resolve,reject) => {
        recorder.ondataavailable = event => {
          if (event.data.size) chunks.push(event.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunks,{type:ext === 'mp4' ? 'video/mp4' : 'video/webm'});
          if (!blob.size) reject(Error('File kosong. Coba ekspor ulang dengan tab ini tetap terbuka.'));
          else resolve({blob,ext});
        };
        recorder.onerror = () => reject(Error('Render berhenti. Coba lagi di Chrome atau Edge desktop.'));
        recorder.start();
        const started = performance.now();
        let previousFrame = -1;
        function frame(now) {
          try {
            const elapsed = Math.max(0,(now-started)/1000);
            const frameNumber = Math.min(engine.SECONDS*engine.FPS-1,Math.floor(elapsed*engine.FPS));
            if (frameNumber !== previousFrame) {
              engine.draw(outputCtx,sourcePhoto,clip,frameNumber/engine.FPS);
              previousFrame = frameNumber;
              onProgress(Math.min(100,Math.round(elapsed/engine.SECONDS*100)));
            }
            if (elapsed < engine.SECONDS) raf = requestAnimationFrame(frame);
            else recorder.stop();
          } catch (error) {
            reject(error);
          }
        }
        raf = requestAnimationFrame(frame);
      });
      return await result;
    } finally {
      cancelAnimationFrame(raf);
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      stream.getTracks().forEach(track => track.stop());
    }
  }

  async function render(indices) {
    if (exporting || !photo) return;
    try {
      const sourcePhoto = photo;
      const tasks = indices.map(index => {
        const clip = {...clips[index]};
        for (const key of fields) {
          if (!clip[key]) throw Error('Isi kolom '+key+' di versi '+(index+1)+' dulu.');
        }
        return {clip,index};
      });
      exporting = true;
      enableControls();
      cancelAnimationFrame(playback);
      exportURLs.forEach(url => URL.revokeObjectURL(url));
      exportURLs = [];
      one('exports').replaceChildren();
      for (const {clip,index} of tasks) {
        const {blob,ext} = await record(sourcePhoto,clip,percent => {
          status('Render '+clip.varian+' · '+percent+'%. Biarkan tab ini terbuka.');
        });
        const url = URL.createObjectURL(blob);
        exportURLs.push(url);
        const link = document.createElement('a');
        const slug = clip.varian.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'video';
        link.href = url;
        link.download = 'promo-0'+(index+1)+'-'+slug+'.'+ext;
        link.textContent = 'Unduh '+clip.varian+' ('+ext.toUpperCase()+') ↓';
        one('exports').append(link);
      }
      status(tasks.length+' video siap diunduh.');
    } catch (error) {
      status(error.message);
    } finally {
      exporting = false;
      enableControls();
      play(true);
    }
  }

  for (const key of fields) {
    one(key).addEventListener('input', () => {
      clips[active][key] = one(key).value.trim();
      play(true);
    });
  }

  one('photo').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const image = await loadPhoto(url);
      photo = image;
      one('filename').textContent = file.name;
      status('Foto siap. Edit teks atau impor CSV.');
      play();
    } catch (error) {
      status(error.message);
    } finally {
      URL.revokeObjectURL(url);
      event.target.value = '';
      enableControls();
    }
  });

  one('csv').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      clips = engine.parseCSV(await file.text());
      displayTabs();
      select(0);
      status('Tiga versi masuk dari '+file.name+'.');
    } catch (error) {
      status(error.message);
    } finally {
      event.target.value = '';
    }
  });

  one('replay').addEventListener('click', () => play(false));
  one('export-one').addEventListener('click', () => render([active]));
  one('export-all').addEventListener('click', () => render([0,1,2]));
  displayTabs();
  select(0);
  loadPhoto(window.PROMO_DEMO_PHOTO).then(image => {
    photo = image;
    enableControls();
    status('Foto contoh siap. Video diekspor tanpa audio.');
    play();
  }).catch(error => status(error.message));
})();
