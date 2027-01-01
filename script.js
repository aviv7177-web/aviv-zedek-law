const year=document.getElementById('year');if(year)year.textContent=new Date().getFullYear();

// Configure the Google Ads tag alongside the existing GA4 tag on every page.
if(typeof window.gtag==='function') window.gtag('config','AW-18650336745');
const toggle=document.querySelector('.menu-toggle');const nav=document.querySelector('#primary-nav');
if(toggle&&nav){toggle.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'סגירת תפריט':'פתיחת תפריט');});nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','פתיחת תפריט');}));document.addEventListener('keydown',event=>{if(event.key==='Escape'){nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.focus();}});}

// Track contact-intent clicks without sending names, phone numbers, or message contents.
document.querySelectorAll('a[href^="tel:"],a[href*="wa.me/"]').forEach(link=>{
  link.addEventListener('click',()=>{
    if(typeof window.gtag!=='function') return;
    const method=link.href.startsWith('tel:')?'phone':'whatsapp';
    window.gtag('event','contact_click',{contact_method:method});
  });
});
