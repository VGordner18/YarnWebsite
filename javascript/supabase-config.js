const supabaseUrl = 'https://' + 'zdydovdluljeccscavdm.supabase.co';
const supabaseKey = 'sb_publishable_cjCHX5OVVaT3f3Z93poDKA_rBxhiklA';

const cdnScript = document.createElement('script');
cdnScript.src = 'https://' + 'cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
cdnScript.onload = () => {
    window.db = window.supabase.createClient(supabaseUrl, supabaseKey);
    window.dispatchEvent(new Event('supabaseReady'));
};
document.head.appendChild(cdnScript);
