(() => {
  'use strict';

  const WIDTH = 1080;
  const HEIGHT = 1920;
  const SECONDS = 7;
  const FPS = 30;
  const examples = [
    {varian:'Harga', produk:'Es kopi gula aren', headline:'Rp18.000', pendukung:'Es kopi buat jeda lo.', detail:'HARGA PER CUP', cta:'Pesan sekarang', tema:'harga'},
    {varian:'Waktu', produk:'Es kopi gula aren', headline:'Ngopi sebelum kerja?', pendukung:'Kedai buka dari jam 7 pagi.', detail:'BUKA 07.00', cta:'Mampir pagi ini', tema:'waktu'},
    {varian:'Rasa', produk:'Es kopi gula aren', headline:'Manis gula aren.', pendukung:'Espresso, susu, dan gula aren.', detail:'ES KOPI SUSU', cta:'Cobain hari ini', tema:'rasa'}
  ];
  const columns = ['varian','produk','headline','pendukung','detail','cta','tema'];
  const limits = {varian:14, produk:36, headline:38, pendukung:48, detail:36, cta:28};
  const themes = {
    harga:{base:'#291712',top:'#543024',ink:'#fff3e0',accent:'#ffd782',muted:'#e1bdae',stroke:'#7c4d37', tilt:-0.037},
    waktu:{base:'#14261e',top:'#2e4934',ink:'#eff6df',accent:'#daefaa',muted:'#ccd9be',stroke:'#577252', tilt:0.036},
    rasa:{base:'#f6e8cd',top:'#fffae9',ink:'#362216',accent:'#5e3322',muted:'#523826',stroke:'#d8b98b', tilt:-0.017}
  };
  const clamp = value => Math.min(1,Math.max(0,value));
  const ease = t => 1 - (1-clamp(t)) ** 3;

  function box(ctx, x, y, w, h, radius, fill) {
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,radius);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }

  function type(ctx, value, x, y, {size, width, color, weight = 600, family = 'Arial', center = false}) {
    let actual = size;
    while (true) {
      ctx.font = weight+' '+actual+'px '+family;
      if (ctx.measureText(value).width <= width || actual <= 18) break;
      actual -= 2;
    }
    ctx.fillStyle = color;
    ctx.textAlign = center ? 'center' : 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value,x,y,width);
  }

  function fitTitle(ctx, title) {
    const parts = title.split(/\s+/);
    const possibilities = [[title]];
    for (let split = 1; split < parts.length; split += 1) {
      possibilities.push([parts.slice(0,split).join(' '),parts.slice(split).join(' ')]);
    }
    let best;
    for (const lines of possibilities) {
      let size = lines.length === 1 ? 151 : 123;
      while (size > 49) {
        ctx.font = '700 '+size+'px Georgia';
        if (lines.every(line => ctx.measureText(line).width <= 894)) break;
        size -= 2;
      }
      const score = size - (lines.length === 2 ? 8 : 0);
      if (!best || score > best.score) best = {lines,size,score};
    }
    return best;
  }

  function photoCover(ctx, image, x, y, w, h, zoom, t) {
    const iw = image.naturalWidth || image.width;
    const ih = image.naturalHeight || image.height;
    const scale = Math.max(w/iw,h/ih) * zoom;
    const dw = iw * scale;
    const dh = ih * scale;
    const xOffset = (dw-w) * (0.47 + 0.06*Math.sin(t*.48));
    const yOffset = (dh-h) * .48;
    ctx.drawImage(image,x-xOffset,y-yOffset,dw,dh);
  }

  function burst(ctx,x,y,r,color,angle) {
    ctx.beginPath();
    for (let i=0;i<16;i+=1) {
      const radius = i % 2 ? r*.24 : r;
      const a = angle + i*Math.PI/8;
      ctx.lineTo(x+Math.cos(a)*radius,y+Math.sin(a)*radius);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function draw(ctx, image, content, seconds) {
    const t = Math.max(0,Math.min(SECONDS,seconds));
    const theme = themes[content.tema] || themes.harga;
    const arrival = ease(t/.65);
    const progress = ease((t-.12)/.95);
    const ending = ease((t-.42)/.8);
    const focalY = 982 + (1-progress)*44;
    ctx.save();
    ctx.clearRect(0,0,WIDTH,HEIGHT);
    const background = ctx.createLinearGradient(0,0,0,HEIGHT);
    background.addColorStop(0,theme.top);
    background.addColorStop(1,theme.base);
    ctx.fillStyle = background;
    ctx.fillRect(0,0,WIDTH,HEIGHT);

    ctx.strokeStyle = theme.stroke;
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = .4;
    const pitch = content.tema === 'waktu' ? 64 : 88;
    for (let x=54;x<WIDTH;x+=pitch) {
      ctx.beginPath();
      ctx.moveTo(x,0);
      ctx.lineTo(x,HEIGHT);
      ctx.stroke();
    }
    for (let y=36;y<HEIGHT;y+=pitch) {
      ctx.beginPath();
      ctx.moveTo(0,y);
      ctx.lineTo(WIDTH,y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = theme.accent;
    ctx.fillRect(82,186,124,4);
    type(ctx,content.produk.toLocaleUpperCase('id'),82,247,{
      size:35,width:740,color:theme.ink,weight:700,family:'monospace'
    });
    burst(ctx,950,231,39,theme.accent,t*.28);
    const title = fitTitle(ctx,content.headline);
    const firstY = (title.lines.length === 1 ? 427 : 340)+(1-arrival)*21;
    ctx.globalAlpha = .78 + .22*arrival;
    title.lines.forEach((value,index) => {
      type(ctx,value,82,firstY+index*title.size*.96,{
        size:title.size,width:912,color:theme.ink,weight:700,family:'Georgia'
      });
    });
    type(ctx,content.pendukung,84,532+(1-arrival)*9,{
      size:40,width:888,color:theme.muted,weight:500
    });
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(WIDTH/2,focalY);
    ctx.rotate(theme.tilt + Math.sin(t*.52)*.005);
    const scale = .96 + progress*.04;
    ctx.scale(scale,scale);
    ctx.shadowColor = 'rgba(0,0,0,.38)';
    ctx.shadowBlur = 45;
    ctx.shadowOffsetY = 23;
    box(ctx,-436,-412,872,824,52,theme.stroke);
    ctx.shadowColor = 'transparent';
    ctx.save();
    box(ctx,-428,-404,856,808,45);
    ctx.clip();
    photoCover(ctx,image,-428,-404,856,808,1.03+t*.012,t);
    ctx.restore();
    ctx.restore();

    const stampWidth = 450;
    const stampX = content.tema === 'waktu' ? 99 : WIDTH-90-stampWidth;
    ctx.save();
    ctx.translate(stampX+stampWidth/2,1345-(1-ending)*30);
    ctx.rotate(content.tema === 'rasa' ? .055 : -.08);
    box(ctx,-stampWidth/2,-40,stampWidth,80,40,theme.accent);
    type(ctx,content.detail.toLocaleUpperCase('id'),0,11,{
      size:30,width:stampWidth-54,color:content.tema === 'rasa' ? '#fff5df' : theme.base,
      weight:700,center:true,family:'monospace'
    });
    ctx.restore();

    ctx.globalAlpha = .7+ending*.3;
    box(ctx,82,1505,916,126,63,theme.ink);
    type(ctx,content.cta,497,1582,{
      size:43,width:720,color:theme.top,weight:700,center:true
    });
    ctx.lineWidth = 5;
    ctx.strokeStyle = theme.top;
    ctx.beginPath();
    ctx.moveTo(848,1567);
    ctx.lineTo(901,1567);
    ctx.moveTo(879,1549);
    ctx.lineTo(901,1567);
    ctx.lineTo(879,1585);
    ctx.stroke();
    ctx.restore();
  }

  function parseCSV(source) {
    const text = source.replace(/^\uFEFF/,'');
    const firstLine = text.split(/\r?\n/,1)[0];
    const delimiter = firstLine.includes(';') ? ';' : ',';
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i=0;i<text.length;i+=1) {
      const char = text[i];
      if (char === '"' && (quoted || field === '')) {
        if (quoted && text[i+1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = !quoted;
        }
      } else if (!quoted && char === delimiter) {
        row.push(field);
        field = '';
      } else if (!quoted && (char === '\n' || char === '\r')) {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        if (char === '\r' && text[i+1] === '\n') i += 1;
      } else {
        field += char;
      }
    }
    if (quoted) throw Error('Ada tanda kutip CSV yang belum ditutup.');
    rows.push([...row,field]);
    const populated = rows.filter(values => values.some(value => value.trim()));
    const header = populated.shift()?.map(cell => cell.trim().toLowerCase());
    if (!header || header.length !== columns.length || columns.some(key => !header.includes(key))) {
      throw Error('Judul kolom CSV harus sama dengan file contoh.');
    }
    if (populated.length !== 3) throw Error('Isi tepat tiga baris video di CSV.');
    return populated.map((values,index) => {
      if (values.length !== header.length) throw Error('Jumlah kolom tidak pas di baris '+(index+2)+'.');
      const content = Object.fromEntries(header.map((key,i) => [key,values[i].trim()]));
      for (const [key,limit] of Object.entries(limits)) {
        if (!content[key] || content[key].length > limit) {
          throw Error('Kolom '+key+' di baris '+(index+2)+' perlu 1–'+limit+' karakter.');
        }
      }
      if (!(content.tema === 'harga' || content.tema === 'waktu' || content.tema === 'rasa')) {
        throw Error('Tema di baris '+(index+2)+' harus harga, waktu, atau rasa.');
      }
      return content;
    });
  }

  window.PromoMotion = {WIDTH,HEIGHT,SECONDS,FPS,examples,draw,parseCSV};
})();
