/* Copia apenas os arquivos de runtime do PWA para www/ (usado pelo Capacitor / Android Studio).
   Mantém Code.gs, test/, node_modules/ e planos fora do pacote APK. */
'use strict';
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..');
var www = path.join(root, 'www');

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });

var filesToCopy = [
  'index.html',
  'atendimentos.html',
  'manifest.json',
  'sw.js',
  'favicon.ico'
];

filesToCopy.forEach(function(rel){
  var src = path.join(root, rel);
  if(fs.existsSync(src)){
    fs.copyFileSync(src, path.join(www, rel));
  }
});

// Copia icons/
var iconsSrc = path.join(root, 'icons');
var iconsDst = path.join(www, 'icons');
if(fs.existsSync(iconsSrc)){
  fs.mkdirSync(iconsDst, { recursive: true });
  fs.readdirSync(iconsSrc).forEach(function(name){
    if(name === 'desktop.ini') return;
    fs.copyFileSync(path.join(iconsSrc, name), path.join(iconsDst, name));
  });
}

// Copia apenas scripts de runtime cliente (qrcode.min.js)
var scriptsDst = path.join(www, 'scripts');
fs.mkdirSync(scriptsDst, { recursive: true });
var qrSrc = path.join(root, 'scripts', 'qrcode.min.js');
if(fs.existsSync(qrSrc)){
  fs.copyFileSync(qrSrc, path.join(scriptsDst, 'qrcode.min.js'));
}

console.log('Assets PWA copiados para www/ com sucesso.');

// Limpa eventuais desktop.ini do Windows/Drive dentro de android/ (impede falha no AAPT2)
function cleanDesktopIni(dir){
  if(!fs.existsSync(dir)) return;
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function(ent){
    var full = path.join(dir, ent.name);
    if(ent.isDirectory()) cleanDesktopIni(full);
    else if(ent.name.toLowerCase() === 'desktop.ini'){
      try { fs.unlinkSync(full); } catch(e){}
    }
  });
}
cleanDesktopIni(path.join(root, 'www'));
cleanDesktopIni(path.join(root, 'android'));
cleanDesktopIni(path.join(root, 'node_modules', '@capacitor'));

