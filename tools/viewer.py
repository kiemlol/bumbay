"""Build a portable reviewer with gameplay and sprint clips embedded, no server required."""

from pathlib import Path
import base64
import sys

folder = Path(sys.argv[1])
page = """<!doctype html>
<html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Bump Bay · Xem chuyển động</title>
<style>
:root{color-scheme:dark;--line:#33516a;--paper:#102942;--accent:#70f4d9;--warm:#ffdc72}
*{box-sizing:border-box}
body{margin:0;background:#091c30;color:#f4fbfe;font:15px/1.45 system-ui,sans-serif}
main{max-width:1150px;margin:auto;padding:clamp(12px,2.4vw,34px)}
header,nav,.bar,.buttons{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
header{justify-content:space-between;margin:0 0 18px}
h1{font-size:21px;margin:0;letter-spacing:-.5px} h1 strong{color:var(--warm)}
small{font-size:12px;display:block;color:#acc4d7}
button{font:inherit;font-weight:650;border:1px solid var(--line);color:inherit;border-radius:11px;padding:9px 14px;min-height:43px;background:var(--paper);cursor:pointer;touch-action:manipulation}
button:hover{border-color:var(--accent)}
button[aria-pressed=true]{color:#092539;background:var(--accent);border-color:transparent}
button:focus-visible,input:focus-visible{outline:3px solid var(--warm)}
article{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:18px}
section{min-width:0;align-self:start}
video{display:block;width:100%;max-height:67vh;border-radius:14px;background:#0c253f;object-fit:contain}
.buttons{margin-top:10px} .buttons button{flex:1;padding:6px 8px;font-size:14px}
#play{background:var(--warm);color:#172b40;min-width:76px}
input{flex:1;min-width:50px;accent-color:var(--accent);height:28px}
.bar{margin-top:6px} output{font-variant-numeric:tabular-nums;font-weight:650;font-size:13px;color:#daecff}
#shots{display:grid;gap:6px;max-height:51vh;overflow-y:auto} #shots button{display:flex;text-align:left;align-items:center;gap:9px;font-size:14px;padding:10px}
#shots b{font-size:13px;opacity:.82;font-variant-numeric:tabular-nums}
p{margin:14px 2px;color:#c8e5f9}
footer{font-size:12px;border-top:1px solid var(--line);padding-top:14px;margin-top:24px;color:#a9c7dc}
@media(max-width:830px){article{display:block}aside{margin-top:14px}header{margin-bottom:10px}#shots{display:flex;overflow:auto;padding-bottom:6px}#shots button{white-space:nowrap}#shots b{font-size:12px}nav button{font-size:13px;padding:8px 12px}nav{flex:1;justify-content:flex-end}h1{font-size:18px}header small{display:none}video{max-height:54svh}.buttons{gap:5px}.buttons button{padding:6px;min-width:44px}p{font-size:14px}}
</style>
<main>
<header><div><h1>BUMP <strong>BAY</strong></h1><small>Đại tiệc trên biển</small></div>
<nav aria-label="Video"><button id="solo">V9 · 9 cảnh</button><button id="both">V8 và V9</button><button id="fast">Camera</button></nav></header>
<article>
<section>
<video id="screen" playsinline muted preload="auto" aria-label="Bước chạy, va chạm và camera Bump Bay"></video>
<div class="bar"><input aria-label="Vị trí phát" id="seek" type="range" step="1" min="0" value="0"><output id="stamp"></output></div>
<div class="buttons">
<button id="play">Phát</button>
<button id="prev" title="Lùi một khung hình" aria-label="Lùi một khung hình">−1</button>
<button id="next" title="Tiến một khung hình" aria-label="Tiến một khung hình">+1</button>
<button data-rate=".25">¼×</button><button data-rate=".5">½×</button><button data-rate="1">1×</button>
<button id="loop" aria-pressed="false">Lặp</button></div>
</section>
<aside>
<div id="shots"></div>
<p id="notes"></p>
<small>Chọn cảnh rồi nhấn Lặp để xem riêng. Dùng −1 và +1 để dừng ở đúng khung tiếp xúc.</small>
</aside>
</article>
<footer>Hai phiên bản nhận cùng thao tác điều khiển. Các cảnh đi, chạy và va chạm dùng góc máy kiểm thử ở 30 hình/giây. Đoạn camera được cắt cùng một vùng cố định từ khung dọc của trò chơi với nhịp hiển thị mô phỏng 60 Hz. Tốc độ dựng trên điện thoại thật còn tùy thiết bị.</footer>
</main>
<script>
const clips=CLIPS_HERE
const get=id=>document.getElementById(id)
const v=get('screen'), seek=get('seek'), list=get('shots'), stamp=get('stamp')
let fps=30,rows
const tracking=[
 [0,'Bám theo ở 60 Hz','Quan sát vị trí của Bơ so với mép màn hình khi giữ tốc độ 9 m/s. Hai nửa dùng cùng vùng cắt cố định.'],
 [96,'Phát chậm 4 lần','Chú ý nhịp nền trượt qua phía sau Bơ và chuyển động của vai qua từng hình.']]
const scenes=[
 [0,'Đi bộ','Bắp xuất phát từ trạng thái đứng yên. Chú ý tay vung ngược với chân cùng bên.'],
 [37,'Chạy thường','Giữ cùng tốc độ 6,4 m/s. So sánh quãng vươn của cánh tay và lúc chân chạm đất.'],
 [76,'Chạy nhanh','Khi chạy 9 m/s, chân vươn xa hơn. Quan sát lúc tay đi qua đường giữa thân.'],
 [104,'Đảo hướng và dừng','Đổi hướng ở tốc độ cao, thả cần rồi để nhân vật đứng yên.'],
 [149,'Bồn cây lá phong','Bơ giữ cần chéo khi va vào bồn cây. Theo dõi cả hai chân và hướng trượt dọc cạnh bồn.'],
 [200,'Bơ và Mây','Bơ chạy ngang qua Mây. Theo dõi phần hông của Mây khi cả hai tách ra.'],
 [242,'Gian hàng','Bơ lao vào mặt trước gian hàng và tiếp tục giữ cần.'],
 [293,'Ghế dài','Bắp đụng vào ghế khi chạy về phía trước.'],
 [344,'Mây và Mè','Mây chạy cắt qua vị trí Mè, nhìn từ bên hông.']]
const compare=scenes.concat(scenes.map(([k,text,note])=>[386+k*2,text+' · ½×',note]))
const label=x=>x.toFixed(2).replace('.',',')
let n=-1,rate=1,loop=false,count,active=-1,last
const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on))
function time(i){return i===count?last+1:rows[i][0]}
function frame(){return Math.min(last,Math.floor(v.currentTime*fps+.0001))}
function jump(f){v.currentTime=(Math.max(0,Math.min(last,f))+.002)/fps;update()}
function select(i){
  if(i===active)return
  active=i;Array.from(list.children).forEach((b,j)=>pressed(b,j===i))
  get('notes').textContent=rows[i][2]
  if(list.scrollHeight>list.clientHeight)list.scrollTop=Math.max(0,list.children[i].offsetTop-list.offsetTop-45)
  if(list.scrollWidth>list.clientWidth)list.scrollLeft=Math.max(0,list.children[i].offsetLeft-list.offsetLeft-4)
}
function update(){
 const f=frame();seek.value=f
 stamp.textContent=label(f/fps)+' s · '+(f+1)+'/'+(last+1)
 let i=0;while(i+1<count&&f>=time(i+1))i++
 select(i)
}
function change(index){
 const f=index===2||n===2?0:n===1&&frame()>=386?Math.floor((frame()-386)/2):frame()||0
 if(n===index)return
 n=index;fps=n===2?60:30;rows=[scenes,compare,tracking][n];count=rows.length;last=[385,1157,479][n];active=-1
 pressed(get('fast'),n===2)
 pressed(get('solo'),n===0);pressed(get('both'),n===1)
 seek.max=last;list.replaceChildren()
 for(let i=0;i<count;i++){
  const b=document.createElement('button')
  b.innerHTML='<b>'+label(time(i)/fps)+'</b>'+rows[i][1]
  b.onclick=()=>{jump(time(i)); v.play()}
  list.appendChild(b)
 }
 v.pause();v.src=clips[n];v.playbackRate=rate
 v.onloadedmetadata=()=>{jump(f>last?0:f);v.playbackRate=rate}
 update()
}
function stepping(d){v.pause();jump(frame()+d)}
get('solo').onclick=()=>change(0);get('both').onclick=()=>change(1);get('fast').onclick=()=>change(2)
get('prev').onclick=()=>stepping(-1);get('next').onclick=()=>stepping(1)
get('play').onclick=()=>v.paused?v.play():v.pause()
get('loop').onclick=()=>{loop=!loop;pressed(get('loop'),loop)}
seek.oninput=()=>jump(+seek.value)
v.onplay=()=>get('play').textContent='Dừng'
v.onpause=()=>{get('play').textContent='Phát';update()}
v.onended=()=>{if(loop){jump(time(active));v.play()}else update()}
const speeds=[...document.querySelectorAll('[data-rate]')]
speeds.forEach(b=>b.onclick=()=>{rate=+b.dataset.rate;v.playbackRate=rate;speeds.forEach(e=>pressed(e,b===e))})
document.onkeydown=e=>{if(e.target===seek)return
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();stepping(e.key==='ArrowRight'?1:-1)}
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();get('play').click()}}
function run(){
 if(!v.paused&&!v.seeking){
   if(loop && active>=0 && frame()>=time(active+1)){jump(time(active))}
   else update()
 }
 requestAnimationFrame(run)
}
change(1);speeds[2].click();run()
</script></html>"""
import json

clips = [
    "data:video/mp4;base64,"
    + base64.b64encode((folder / (name + ".mp4")).read_bytes()).decode("ascii")
    for name in ["Bump-Bay-V9", "Buoc-chay-va-va-cham", "Camera-60Hz"]
]
(folder / "Xem-cham.html").write_text(page.replace("CLIPS_HERE", json.dumps(clips)))
