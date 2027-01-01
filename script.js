const year=document.getElementById('year');if(year)year.textContent=new Date().getFullYear();
const toggle=document.querySelector('.menu-toggle');const nav=document.querySelector('#primary-nav');
if(toggle&&nav){toggle.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'סגירת תפריט':'פתיחת תפריט');});nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','פתיחת תפריט');}));document.addEventListener('keydown',event=>{if(event.key==='Escape'){nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.focus();}});}

// Track phone and WhatsApp contact clicks as separate GA4 events.
// No names, phone numbers, or message contents are sent.
document.querySelectorAll('a[href^="tel:"],a[href*="wa.me/"]').forEach(link=>{
  link.addEventListener('click',()=>{
    if(typeof window.gtag!=='function') return;
    const isPhone=link.href.startsWith('tel:');
    const eventName=isPhone?'phone_click':'whatsapp_click';
    const sendTo=isPhone
      ?'AW-18650336745/LThUCMHC9tkdEOmblr1F'
      :'AW-18650336745/xodJCMTC9tkdEOmblr1F';
    window.gtag('event',eventName,{contact_method:isPhone?'phone':'whatsapp',transport_type:'beacon'});
    window.gtag('event','conversion',{send_to:sendTo,transport_type:'beacon'});
  });
});
