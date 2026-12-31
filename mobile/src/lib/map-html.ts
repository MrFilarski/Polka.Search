import type { Coords, Place } from './api';
import type { Theme } from './theme';

// Leaflet z sumą kontrolną: podmieniony plik się nie uruchomi
const JS = 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH';
const CSS = 'sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H';

export function mapHtml(center: Coords, places: Place[], theme: Theme): string {
  const points = places.flatMap((p, i) => (p.lat === undefined || p.lon === undefined ? [] : [[p.lat, p.lon, p.name, p.isOpen ?? null, i]]));
  // „<” zakodowane, żeby nazwa z zewnętrznego źródła nie mogła zamknąć znacznika script
  const data = JSON.stringify({ c: [center.lat, center.lon], points }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="${CSS}" crossorigin="">
<style>html,body,#m{height:100%;margin:0}
.leaflet-tile-pane{filter:${theme.dark ? 'invert(1) hue-rotate(180deg) brightness(.85)' : 'none'}}button{font:600 16px sans-serif;padding:10px 0;border:0;background:none;color:${theme.brand}}
.leaflet-popup-content-wrapper{border-radius:${Math.min(theme.radius, 24)}px}</style></head>
<body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="${JS}" crossorigin=""></script>
<script>
const d=${data};const m=L.map('m').setView(d.c,15);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© autorzy OpenStreetMap'}).addTo(m);
L.circleMarker(d.c,{radius:7,color:'#fff',weight:3,fillColor:'#2563eb',fillOpacity:1}).addTo(m);
for(const [lat,lon,name,open,i] of d.points){
  const b=document.createElement('button');b.textContent=name;b.onclick=()=>window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(String(i));
  L.circleMarker([lat,lon],{radius:9,color:'#fff',weight:2,fillColor:open===true?'#047857':open===false?'#6b7280':'${theme.brand}',fillOpacity:1}).addTo(m).bindPopup(b);
}
</script></body></html>`;
}
