const year=document.getElementById('year');if(year)year.textContent=new Date().getFullYear();
const toggle=document.querySelector('.menu-toggle');const nav=document.querySelector('#primary-nav');
if(toggle&&nav){toggle.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'סגירת תפריט':'פתיחת תפריט');});nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','פתיחת תפריט');}));document.addEventListener('keydown',event=>{if(event.key==='Escape'){nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.focus();}});}

// Google Analytics 4 – aggregate site measurement; no advertising personalization.
window.dataLayer=window.dataLayer||[];
function gtag(){window.dataLayer.push(arguments);}
gtag('js',new Date());
gtag('config','G-RE3Q8DRDVM',{allow_google_signals:false,allow_ad_personalization_signals:false});
const gaTag=document.createElement('script');
gaTag.async=true;
gaTag.src='https://www.googletagmanager.com/gtag/js?id=G-RE3Q8DRDVM';
document.head.appendChild(gaTag);

// Track contact-intent clicks without sending names, phone numbers, or message contents.
document.querySelectorAll('a[href^="tel:"],a[href*="wa.me/"]').forEach(link=>{
  link.addEventListener('click',()=>{
    const method=link.href.startsWith('tel:')?'phone':'whatsapp';
    gtag('event','contact_click',{contact_method:method});
  });
});
