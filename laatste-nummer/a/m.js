(function(){var b=document.getElementById('prev');if(!b)return;var a=new Audio();a.preload='none';
function zet(o){b.innerHTML=o?'<span aria-hidden="true">❚❚</span> <span></span>':'<span class="ico-play" aria-hidden="true"></span> <span></span>';b.lastChild.textContent=o?b.dataset.uit:b.dataset.aan}
a.addEventListener('playing',function(){zet(1)});['pause','ended'].forEach(function(s){a.addEventListener(s,function(){zet(0)})});
a.addEventListener('error',function(){zet(0);b.lastChild.textContent=b.dataset.mis});
b.onclick=function(){if(!a.paused){a.pause();return}if(!a.src)a.src=b.dataset.src;zet(1);a.play().catch(function(e){if(e.name=='NotAllowedError')zet(0)})}})();