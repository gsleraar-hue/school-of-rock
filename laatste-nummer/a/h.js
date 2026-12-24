(function(){var a=[].slice.call(document.querySelectorAll('.z a')),f=document.querySelectorAll('.op .f img'),n=0,stil=matchMedia('(prefers-reduced-motion:reduce)').matches;
function zet(i){n=i;a.forEach(function(x,j){x.classList.toggle('aan',j==i);f[j].classList.toggle('aan',j==i)})}
var t=stil?0:setInterval(function(){zet((n+1)%a.length);if(n==0)clearInterval(t)},4500);
a.forEach(function(x,i){['mouseenter','focus'].forEach(function(s){x.addEventListener(s,function(){clearInterval(t);zet(i)})})});
if(matchMedia('(hover:none)').matches&&window.IntersectionObserver){var o=new IntersectionObserver(function(r){r.forEach(function(x){x.target.classList.toggle('kl',x.isIntersecting)})},{rootMargin:'-40% 0px -40% 0px'});document.querySelectorAll('.mu a').forEach(function(x){o.observe(x)})}})();