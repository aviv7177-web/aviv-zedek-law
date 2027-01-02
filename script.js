(function(){
  const ADS_ID='AW-18650336745';
  const GA4_ID='G-RE3Q8DRDVM';
  const dataLayer=window.dataLayer=window.dataLayer||[];

  // Ensure the Google tag is initialized even if the page template omits it.
  if(typeof window.gtag!=='function'){
    window.gtag=function(){dataLayer.push(arguments);};
  }
  const hasConfig=id=>dataLayer.some(item=>item&&item[0]==='config'&&item[1]===id);
  if(!dataLayer.some(item=>item&&item[0]==='js')){
    window.gtag('js',new Date());
  }
  if(!hasConfig(GA4_ID)){
    window.gtag('config',GA4_ID,{allow_google_signals:false,allow_ad_personalization_signals:false});
  }
  if(!hasConfig(ADS_ID)){
    window.gtag('config',ADS_ID,{allow_ad_personalization_signals:false});
  }
  const hasLoader=Array.from(document.scripts).some(script=>
    script.src&&script.src.includes('googletagmanager.com/gtag/js')
  );
  if(!hasLoader){
    const loader=document.createElement('script');
    loader.async=true;
    loader.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(ADS_ID);
    document.head.appendChild(loader);
  }
})();

const year=document.getElementById('year');if(year)year.textContent=new Date().getFullYear();
const toggle=document.querySelector('.menu-toggle');const nav=document.querySelector('#primary-nav');
if(toggle&&nav){toggle.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'סגירת תפריט':'פתיחת תפריט');});nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','פתיחת תפריט');}));document.addEventListener('keydown',event=>{if(event.key==='Escape'){nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.focus();}});}

// Track phone and WhatsApp contact clicks as separate GA4 and Google Ads events.
// No names, phone numbers, or message contents are sent.
document.querySelectorAll('a[href^="tel:"],a[href*="wa.me/"]').forEach(link=>{
  link.addEventListener('click',event=>{
    if(typeof window.gtag!=='function') return;
    const isPhone=link.href.startsWith('tel:');
    const eventName=isPhone?'phone_click':'whatsapp_click';
    const sendTo=isPhone
      ?'AW-18650336745/LThUCMHC9tkdEOmblr1F'
      :'AW-18650336745/xodJCMTC9tkdEOmblr1F';

    window.gtag('event',eventName,{
      contact_method:isPhone?'phone':'whatsapp',
      transport_type:'beacon'
    });

    if(isPhone){
      // Keep the page alive until Google has had a chance to dispatch the conversion.
      // The timeout guarantees the phone link still opens if the callback is delayed.
      event.preventDefault();
      let continued=false;
      const continueToPhone=()=>{
        if(continued) return;
        continued=true;
        window.location.href=link.href;
      };
      window.gtag('event','conversion',{
        send_to:sendTo,
        transport_type:'beacon',
        event_callback:continueToPhone,
        event_timeout:1500
      });
      window.setTimeout(continueToPhone,1700);
    }else{
      // WhatsApp opens in a new tab; the source page remains available to dispatch the event.
      window.gtag('event','conversion',{send_to:sendTo,transport_type:'beacon'});
    }
  });
});
