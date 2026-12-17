/* Gera os ícones PWA do TOFlow do zero, em Node puro (só zlib), sem libs externas.
   Tema azul clínico: fundo gradiente azul oceano 100% opaco (colorType 2 RGB, sem cantos pretos),
   folha estilizada e monograma "TOFlow" centralizados na zona segura.
   Uso: node scripts/gerar-icones.js
   Saída: icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png, favicon.ico */
'use strict';
var zlib = require('zlib');
var fs = require('fs');
var path = require('path');

/* ---------- PNG encoder (RGB Truecolor colorType 2, 100% opaco) ---------- */
function crc32(buf){
  var c, table = crc32._t;
  if(!table){
    table = crc32._t = [];
    for(var n=0;n<256;n++){
      c = n;
      for(var k=0;k<8;k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
  }
  c = 0xFFFFFFFF;
  for(var i=0;i<buf.length;i++) c = table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data){
  var len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  var t = Buffer.from(type, 'ascii');
  var body = Buffer.concat([t, data]);
  var crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function encodePNG_RGB(width, height, rgb){
  var sig = Buffer.from([137,80,78,71,13,10,26,10]);
  var ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width,0); ihdr.writeUInt32BE(height,4);
  ihdr[8]=8; ihdr[9]=2; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0; // colorType 2 = RGB opaco
  var stride = width*3;
  var raw = Buffer.alloc((stride+1)*height);
  for(var y=0;y<height;y++){
    raw[y*(stride+1)] = 0;
    rgb.copy(raw, y*(stride+1)+1, y*stride, y*stride+stride);
  }
  var idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([ sig, chunk('IHDR',ihdr), chunk('IDAT',idat), chunk('IEND',Buffer.alloc(0)) ]);
}

function encodeICO(png32){
  var header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(1, 4); // count = 1
  var entry = Buffer.alloc(16);
  entry[0] = 32; entry[1] = 32; entry[2] = 0; entry[3] = 0;
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(24, 6); // bpp
  entry.writeUInt32LE(png32.length, 8);
  entry.writeUInt32LE(22, 12); // offset
  return Buffer.concat([header, entry, png32]);
}

/* ---------- helpers de pintura ---------- */
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
function mix(a,b,t){ return a+(b-a)*t; }
function mixColor(c1,c2,t){ return [mix(c1[0],c2[0],t),mix(c1[1],c2[1],t),mix(c1[2],c2[2],t)]; }
function cov(d, aa){ return clamp(0.5 - d/aa, 0, 1); }

function leafShape(px, py, cx, cy, R){
  var ang = -0.35;
  var dx = px - cx, dy = py - cy;
  var x =  dx*Math.cos(ang) + dy*Math.sin(ang);
  var y = -dx*Math.sin(ang) + dy*Math.cos(ang);
  var rx = R*0.62, ry = R*0.98;
  var theta = Math.atan2(y, x);
  var wob = 1 + 0.055*Math.cos(theta*7);
  var e = Math.sqrt((x*x)/(rx*rx) + (y*y)/(ry*ry)) / wob;
  var d = (e - 1) * Math.min(rx,ry);
  return { d: d, x: x, y: y, rx: rx, ry: ry };
}

/* Fonte bitmap 5x7 para "TOFlow" nítido sobre o ícone */
var GLYPHS = {
  'T': ['11111','00100','00100','00100','00100','00100','00100'],
  'O': ['01110','10001','10001','10001','10001','10001','01110'],
  'F': ['11111','10000','10000','11110','10000','10000','10000'],
  'l': ['01100','00100','00100','00100','00100','00100','01110'],
  'o': ['00000','00000','01110','10001','10001','10001','01110'],
  'w': ['00000','00000','10001','10001','10101','10101','01010']
};

function sampleTextMask(x, y, size){
  var word = 'TOFlow';
  var cell = size * 0.0235;
  var charW = 5 * cell;
  var gap = 1.45 * cell;
  var totalW = word.length * charW + (word.length - 1) * gap;
  var startX = (size - totalW) * 0.5;
  var startY = size * 0.66;

  var hit = 0;
  var outline = 0;
  for(var ci=0; ci<word.length; ci++){
    var ch = word[ci];
    var g = GLYPHS[ch];
    if(!g) continue;
    var ox = startX + ci * (charW + gap);
    for(var row=0; row<7; row++){
      for(var col=0; col<5; col++){
        if(g[row][col] !== '1') continue;
        var bx = ox + (col + 0.5) * cell;
        var by = startY + (row + 0.5) * cell;
        var dx = Math.abs(x - bx) - cell*0.46;
        var dy = Math.abs(y - by) - cell*0.46;
        var dBox = Math.min(Math.max(dx, dy), 0) + Math.sqrt(Math.max(dx,0)*Math.max(dx,0) + Math.max(dy,0)*Math.max(dy,0));
        hit = Math.max(hit, cov(dBox, Math.max(0.8, size/240)));
        outline = Math.max(outline, cov(dBox - cell*0.28, Math.max(1.0, size/200)));
      }
    }
  }
  return { fill: hit, outline: outline };
}

function buildIcon(size, maskable, includeText){
  var rgb = Buffer.alloc(size*size*3);
  var aa = Math.max(1.1, size/190);
  var pad = maskable ? size*0.14 : size*0.04;
  var inner = size - pad*2;
  var cx = size/2;
  var cy = includeText ? size*0.41 : size*0.50;

  // Paleta azul clínico TOFlow (100% opaco ponta a ponta)
  var blueTop = [0x2A,0x8B,0xCC];
  var blueMid = [0x1D,0x6F,0xA5];
  var blueBot = [0x13,0x4A,0x76];
  var leafFill1 = [0xE8,0xF4,0xFC]; // branco-gelo azulado
  var leafFill2 = [0x93,0xC5,0xFD]; // azul celeste suave
  var vein = [0x1D,0x6F,0xA5];
  var stem = [0xBF,0xDB,0xFE];
  var textFill = [0xF3,0xF8,0xFD];
  var textStroke = [0x0C,0x2D,0x48];

  var leafR = inner * (includeText ? 0.255 : 0.33);

  for(var y=0;y<size;y++){
    for(var x=0;x<size;x++){
      var i = (y*size + x)*3;
      var tg = clamp(((x*0.35 + y*0.65)/size), 0, 1);
      var bg = tg < 0.5 ? mixColor(blueTop, blueMid, tg*2) : mixColor(blueMid, blueBot, (tg-0.5)*2);
      var r = bg[0], g = bg[1], b = bg[2];

      // brilho sutil radial no centro
      var distCenter = Math.sqrt((x-cx)*(x-cx)+(y-cy)*(y-cy)) / (size*0.6);
      var glow = clamp(1 - distCenter, 0, 1);
      r = mix(r, 0x4E, glow*0.14);
      g = mix(g, 0xB3, glow*0.14);
      b = mix(b, 0xEE, glow*0.14);

      // caule
      var sx = cx + leafR*0.14, sy0 = cy + leafR*0.52, sy1 = cy + leafR*1.08;
      var t = clamp((y - sy0)/(sy1 - sy0), 0, 1);
      var stemX = sx + t*leafR*0.18;
      var dStem = Math.abs(x - stemX) - leafR*0.055*(1-0.4*t);
      var stemCov = (y>sy0-aa && y<sy1+aa) ? cov(dStem, aa) : 0;

      // folha
      var lf = leafShape(x, y, cx, cy - leafR*0.06, leafR);
      var leafCov = cov(lf.d, aa);
      if(leafCov > 0){
        var shade = clamp((lf.d/leafR) + 1, 0, 1);
        var lcol = mixColor(leafFill1, leafFill2, clamp(shade*0.95, 0, 1));
        var midW = leafR*0.030 * (1 - 0.55*clamp(Math.abs(lf.y)/lf.ry, 0, 1));
        var vcovMain = cov(Math.abs(lf.x) - midW, aa) * (Math.abs(lf.y) < lf.ry*0.9 ? 1 : 0);
        var vc = 0;
        var pairs = [
          { y0:  leafR*0.30, slope: 0.62, len: leafR*0.55 },
          { y0:  leafR*0.02, slope: 0.72, len: leafR*0.62 },
          { y0: -leafR*0.28, slope: 0.85, len: leafR*0.52 }
        ];
        for(var bi=0; bi<pairs.length; bi++){
          for(var side=-1; side<=1; side+=2){
            var p = pairs[bi];
            var s = p.slope*side;
            var xv = s*(lf.y - p.y0);
            var along = (lf.y - p.y0);
            var ok = (along <= p.len*1.0 && along >= -leafR*0.04);
            var rightSide = (side>0 ? lf.x >= -midW : lf.x <= midW);
            var dv = Math.abs(lf.x - xv) - leafR*0.018;
            if(ok && rightSide) vc = Math.max(vc, cov(dv, aa));
          }
        }
        var veinCov = Math.max(vcovMain, vc*0.75) * (leafCov>0.55?1:0);
        var leafColor = mixColor(lcol, vein, veinCov*0.75);
        r = mix(r, leafColor[0], leafCov);
        g = mix(g, leafColor[1], leafCov);
        b = mix(b, leafColor[2], leafCov);
      }

      if(stemCov > 0 && leafCov < 0.5){
        r = mix(r, stem[0], stemCov);
        g = mix(g, stem[1], stemCov);
        b = mix(b, stem[2], stemCov);
      }

      if(includeText){
        var tm = sampleTextMask(x, y, size);
        if(tm.outline > 0){
          r = mix(r, textStroke[0], tm.outline * 0.85);
          g = mix(g, textStroke[1], tm.outline * 0.85);
          b = mix(b, textStroke[2], tm.outline * 0.85);
        }
        if(tm.fill > 0){
          r = mix(r, textFill[0], tm.fill);
          g = mix(g, textFill[1], tm.fill);
          b = mix(b, textFill[2], tm.fill);
        }
      }

      rgb[i]   = Math.round(clamp(r,0,255));
      rgb[i+1] = Math.round(clamp(g,0,255));
      rgb[i+2] = Math.round(clamp(b,0,255));
    }
  }
  return encodePNG_RGB(size, size, rgb);
}

var outDir = path.join(__dirname, '..', 'icons');
var rootDir = path.join(__dirname, '..');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir,'icon-192.png'), buildIcon(192, false, true));
fs.writeFileSync(path.join(outDir,'icon-512.png'), buildIcon(512, false, true));
fs.writeFileSync(path.join(outDir,'icon-maskable-512.png'), buildIcon(512, true, true));
fs.writeFileSync(path.join(rootDir,'favicon.ico'), encodeICO(buildIcon(32, false, false)));
console.log('Ícones azuis TOFlow (RGB opacos) e favicon.ico gerados em', outDir);
