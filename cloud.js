(() => {
  const URL = "https://kswbzwzwdmuzsgksbyip.supabase.co";
  const KEY = "sb_publishable_p7r0AdSlIHv-TGzuQlA77A_a-spFB-l";
  const LEGACY_KEY = "rosens10e-completed";
  let client = null, activeUser = null, onProgress = () => {}, onStatus = () => {};
  const cacheKey = uid => `rosens10e-completed-user-${uid}`;
  const say = message => { onStatus(message); const el=document.getElementById("authMessage"); if(el) el.textContent=message; };
  const paint = () => {
    const userEl=document.getElementById("cloudUser"), form=document.getElementById("authForm"), out=document.getElementById("signOutBtn");
    if(userEl) userEl.textContent=activeUser ? `Signed in as ${activeUser.email}` : "Not signed in — progress is saved only on this device.";
    if(form) form.hidden=!!activeUser;
    if(out) out.hidden=!activeUser;
  };
  async function syncUser(user) {
    if(activeUser?.id===user?.id) return;
    const previousUser=activeUser;
    activeUser=user||null; paint();
    if(!user){ if(previousUser) onProgress({},null); say(previousUser?"Signed out.":"Not signed in — existing device progress remains available."); return; }
    say("Loading your cloud progress…");
    const {data,error}=await client.from("chapter_progress").select("chapter_id,completed").eq("user_id",user.id);
    if(error){say("Could not load cloud progress: "+error.message);onProgress({},user);return;}
    let local={};
    try { local=JSON.parse(localStorage.getItem(cacheKey(user.id))||"{}"); } catch {}
    let merged={...local};
    const legacyMigrated=localStorage.getItem("rosens10e-legacy-migrated")==="yes";
    if(!legacyMigrated){
      try { merged={...JSON.parse(localStorage.getItem(LEGACY_KEY)||"{}"),...merged}; } catch {}
      localStorage.setItem("rosens10e-legacy-migrated","yes");
    }
    for(const row of data||[]) if(row.completed) merged[String(row.chapter_id)]=true;
    localStorage.setItem(cacheKey(user.id),JSON.stringify(merged));
    onProgress(merged,user);
    await save(merged);
    say("Cloud sync is on. Your progress is tied to this account.");
  }
  async function save(completed) {
    localStorage.setItem(LEGACY_KEY,JSON.stringify(completed||{}));
    if(!activeUser) return;
    localStorage.setItem(cacheKey(activeUser.id),JSON.stringify(completed||{}));
    const rows=Array.from({length:208},(_,i)=>({user_id:activeUser.id,chapter_id:String(i+1),completed:!!completed[String(i+1)]}));
    const {error}=await client.from("chapter_progress").upsert(rows,{onConflict:"user_id,chapter_id"});
    if(error) say("Saved on this device; cloud sync issue: "+error.message);
    else say("Synced to your account.");
  }

  async function importThisDeviceProgress() {
    say("Import started — checking this device's saved chapters…");
    try {
      if(!activeUser){say("Please sign in before importing.");return;}
      let legacy={};
      try { legacy=JSON.parse(localStorage.getItem(LEGACY_KEY)||"{}"); }
      catch { say("Could not read this device's saved progress. Nothing was changed."); return; }
      const localCount=Object.values(legacy).filter(Boolean).length;
      say("Found "+localCount+" completed chapters on this device. Checking your cloud account…");
      const {data,error}=await client.from("chapter_progress").select("chapter_id,completed").eq("user_id",activeUser.id);
      if(error){say("Could not check cloud progress: "+error.message);return;}
      const merged={};
      for(const row of data||[]) if(row.completed) merged[String(row.chapter_id)]=true;
      for(const [id,value] of Object.entries(legacy)) if(value) merged[String(id)]=true;
      const mergedCount=Object.keys(merged).length;
      localStorage.setItem(cacheKey(activeUser.id),JSON.stringify(merged));
      onProgress(merged,activeUser);
      await save(merged);
      say("Import complete: "+mergedCount+" completed chapters are now on this account.");
    } catch(error) {
      say("Import could not finish: "+(error?.message||String(error)));
    }
  }
  async function init(options={}) {
    onProgress=options.onProgress||(()=>{}); onStatus=options.onStatus||(()=>{});
    client=window.supabase.createClient(URL,KEY);
    const {data:{session}}=await client.auth.getSession();
    await syncUser(session?.user||null);
    client.auth.onAuthStateChange((_event,session)=>{ setTimeout(()=>syncUser(session?.user||null),0); });
    const form=document.getElementById("authForm");
    form?.addEventListener("submit",e=>e.preventDefault());
    document.getElementById("signInBtn")?.addEventListener("click",async()=>{
      const email=document.getElementById("authEmail").value.trim(),password=document.getElementById("authPassword").value;
      say("Signing in…");
      const {error}=await client.auth.signInWithPassword({email,password});
      if(error) say(error.message);
    });
    document.getElementById("signUpBtn")?.addEventListener("click",async()=>{
      const email=document.getElementById("authEmail").value.trim(),password=document.getElementById("authPassword").value;
      if(password.length<8){say("Please use a password with at least 8 characters.");return;}
      say("Creating your account…");
      const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:window.location.href.split("?")[0]}});
      if(error) say(error.message);
      else if(!data.session) say("Account created. Check your email to confirm, then return here and sign in.");
      else say("Account created.");
    });
    document.getElementById("importProgressBtn")?.addEventListener("click",importThisDeviceProgress);
    document.getElementById("signOutBtn")?.addEventListener("click",async()=>{
      say("Signing out…"); const {error}=await client.auth.signOut(); if(error) say(error.message);
    });
    paint();
  }
  window.RosensCloud={init,save};
})();