import {profileReveal,themeFor} from './reveal.mjs?v=club1'
import { accountConfig } from './config.mjs?v=flow1'
import {displayName,welcomeDialog} from './welcome.mjs?v=welcome1'

const GUEST_KEY = 'careerpilot.guest.v1'
const MAX_STATE = 4 * 1024 * 1024

function element(tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  return node
}

function publicConfig(config) {
  try {
    const url = new URL(config.supabaseUrl)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return false
    if (/^sb_publishable_[\w-]+$/.test(config.publishableKey)) return true
    const payload = config.publishableKey.split('.')[1]
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon'
  } catch { return false }
}

export async function initAccounts({onChange = () => {}} = {}) {
  const configured = publicConfig(accountConfig)
  const base = accountConfig.supabaseUrl.replace(/\/$/, '')
  const key = accountConfig.publishableKey
  let auth, user = null, isAdmin = false, revision = null, identity = 0, initialized = false, queue = Promise.resolve()
  let recovery = false, mode = 'login', view = 0, guestMemory = null
  let authError = '', pendingWelcome=null
  const welcome=welcomeDialog()
  const reveal=profileReveal()
  let guestTheme=-1
  async function present(person,visits,profile=false){
    const theme=person.theme
    if(person!==user||recovery)return
    if(theme<0){
      if(profile)open()
      else welcome.show(person.name,visits)
    }else if(profile)reveal.show(theme,'Your account',open,false,person.pro)
    else reveal.show(theme,'Continue',null,false,person.pro)
  }
  function profile(){
    if(user&&!recovery)return present(user,0,true)
    if(!user&&guestTheme>=0)return reveal.show(guestTheme,'Guest settings',open)
    open()
  }
  const params=new URL(location.href).searchParams
  const callback=params.has('code')
  const denied=params.has('error')||new URLSearchParams(location.hash.slice(1)).has('error')
  async function googleAvailable(){
    if(accountConfig.googleSignIn!=='auto')return accountConfig.googleSignIn===true
    try{
      const response=await fetch(base+'/auth/v1/settings',{
        headers:{apikey:key},credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(5000)
      })
      return response.ok && (await response.json()).external?.google===true
    }catch{return false}
  }
  function greet(){
    const next=pendingWelcome
    pendingWelcome=null
    if(!next||recovery||!user||user.id!==next.id)return
    const meta=next.user_metadata||{}
    const key='careerpilot.welcome.'+next.id
    let visits=Number.isSafeInteger(meta.cp_visits)&&meta.cp_visits>0?meta.cp_visits:0
    try{
      const local=Number(localStorage.getItem(key))
      if(Number.isSafeInteger(local))visits=Math.max(visits,local)
      localStorage.setItem(key,String(visits+1))
    }catch{}
    if(dialog.open)dialog.close()
    present(user,visits)
    // Only presentation metadata. Never use these fields to grant access.
    auth.updateUser({data:{cp_visits:visits+1}}).catch(()=>{})
  }
  const dialog = element('dialog', '', 'cp-account')
  dialog.setAttribute('aria-labelledby', 'cp-account-title')
  document.body.append(dialog)
  const originPage = new URL(location.pathname, location.origin).href
  const recoverUrl = new URL(originPage)
  recoverUrl.searchParams.set('cp-auth', 'recovery')
  const recoveryLink = new URL(location.href).searchParams.get('cp-auth') === 'recovery'

  function action(title, run, primary = false) {
    const button = element('button', title, primary ? 'cp-primary' : 'cp-action')
    button.type = 'button'
    button.onclick = run
    return button
  }

  function shell(title, description) {
    const stamp = ++view
    const body = element('section', '', 'cp-body')
    const heading = element('h2', title)
    heading.id = 'cp-account-title'
    const top = element('div', '', 'cp-heading')
    const close = action('Close', () => dialog.close())
    close.setAttribute('aria-label', 'Close account dialog')
    top.append(heading, close)
    body.append(top)
    if (description) body.append(element('p', description, 'cp-intro'))
    const status = element('p', '', 'cp-status')
    status.setAttribute('role', 'status')
    body.append(status)
    dialog.replaceChildren(body)
    if (!dialog.open) dialog.showModal()
    return {body, status, stamp}
  }

  async function request(path, uid, init = {}) {
    if (!auth || !uid || user?.id !== uid) throw Error('Account changed. Reopen the workspace.')
    const epoch = identity
    const {data, error} = await auth.getSession()
    if (epoch !== identity || error || !data.session || data.session.user.id !== uid || user?.id !== uid)
      throw Error('Your session expired. Please sign in again.')
    const response = await fetch(base + '/rest/v1/' + path, {
      ...init,
      headers: {apikey:key, Authorization:'Bearer ' + data.session.access_token,
                'Content-Type':'application/json', ...init.headers},
      credentials: 'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(20000)
    })
    const result = await response.json().catch(() => null)
    if (epoch !== identity || user?.id !== uid) throw Error('Account changed. Reopen the workspace.')
    if (!response.ok) {
      if (response.status === 409 || result?.code === '23505')
        throw Error('Another tab updated your workspace. Reload before editing again.')
      if (response.status === 401 || response.status === 403)
        throw Error('Account access was denied. Check your session and try again.')
      throw Error('Cloud storage is unavailable. Your changes could not be synced.')
    }
    return result
  }

  function changeIdentity(next) {
    const id = next?.id ?? null
    if (id === (user?.id ?? null)) return false
    welcome.close()
    reveal.close()
    guestTheme=-1
    pendingWelcome=next||null
    user = next ? {id, email:next.email ?? '',name:displayName(next),pro:['bat','cat','sketch','ronin'].includes(next.app_metadata?.cp_theme),theme:themeFor(displayName(next),next.email||'member',next.app_metadata?.cp_theme)} : null
    revision = null
    identity++
    isAdmin = false
    return true
  }

  async function checkAdmin() {
    const person=user
    if (!person) return
    // The email match controls presentation only. Database policies authorize reads.
    const keyBytes=new TextEncoder().encode(person.email.trim().toLowerCase())
    const digest=await crypto.subtle.digest('SHA-256',keyBytes)
    const owner=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')===
      '15bfd361d464c2ed1f5e320e7af1af6d38fe6ad65fb5463e6e3849811bb6f00b'
    if(person!==user)return
    if(!owner){
      // An optional private assignment can override the Google display name.
      try{
        const theme=await request('rpc/careerpilot_my_theme',person.id,{method:'POST',body:'{}',signal:AbortSignal.timeout(4000)})
        if(person===user&&['bat','cat','sketch','ronin'].includes(theme)){
          person.theme=themeFor(person.name,person.email,theme)
          person.pro=true
        }
      }catch{/* Preserve name-based themes if the optional lookup is offline. */}
      return
    }
    person.theme=2
    for(let attempt=0;attempt<2;attempt++){
      try {
        const rows=await request('careerpilot_admins?select=user_id&user_id=eq.'+encodeURIComponent(person.id),person.id)
        if(person===user){isAdmin=rows?.some(row=>row.user_id===person.id)===true;person.pro=isAdmin}
        return
      } catch {
        if(person!==user)return
        if(!attempt)await new Promise(resolve=>setTimeout(resolve,500))
      }
    }
    if(person===user)person.roleError=true
  }

  async function synchronizeUser(next) {
    if (!changeIdentity(next)) return
    const epoch = identity
    if (dialog.open && !recovery) dialog.close()
    // Let the host clear the previous view before storage or role lookups.
    const update = Promise.resolve(onChange())
    await Promise.all([update, checkAdmin()])
    if (epoch !== identity) return
    greet()
    if (dialog.open && !recovery) open()
    document.dispatchEvent(new Event('careerpilot:account-permissions'))
  }

  if (configured) {
    try {
      const {GoTrueClient} = await import('./vendor/supabase-auth.mjs')
      auth = new GoTrueClient({
        url: base + '/auth/v1', headers: {apikey:key, Authorization:'Bearer ' + key},
        storageKey: 'careerpilot.auth.' + new URL(base).hostname,
        persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, flowType:'pkce'
      })
      auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') recovery = true
        if (!initialized) return
        // The SDK holds its session lock while invoking listeners.
        setTimeout(() => {
          if (event==='SIGNED_OUT') recovery=false
          synchronizeUser(session?.user).catch(() => {})
          if (recovery && event === 'PASSWORD_RECOVERY') open()
        }, 0)
      })
      const {data,error} = await auth.getSession()
      if (error) throw error
      changeIdentity(data.session?.user)
      if(!callback||recoveryLink)pendingWelcome=null
      await checkAdmin()
      // Replay once for an existing session when a special theme is first assigned.
      if(user && !recoveryLink && !recovery && !denied && user.theme>=0){
        try{
          const memory=user.theme===2?sessionStorage:localStorage
          const seen='careerpilot.intro.'+(user.pro?'club1':user.theme===2?'owner3':'v2')+'.'+user.id+'.'+user.theme
          if(!memory.getItem(seen))pendingWelcome=data.session.user
          memory.setItem(seen,'1')
        }catch{}
      }
      initialized = true
      if (callback||denied||recoveryLink)history.replaceState(history.state,'',originPage)
      if (denied || (callback && !user) || (recoveryLink && !callback && !recovery)) {
        pendingWelcome=null
        recovery=false
        const {body}=shell('Sign-in incomplete','The link may have expired or sign-in was cancelled. Request a new link and open it in the browser where you started.')
        body.append(action(user?'Your account':'Try again',open,true))
      } else if (user && (recovery || recoveryLink)) {
        recovery = true
        open()
      }
    } catch {
      authError = 'Account services could not connect. Reload to try again.'
      auth = null
      changeIdentity(null)
    }
  }

  function guest(){
      const {body}=shell('Guest workspace',authError || 'Use this browser tab without creating an account.')
      if(auth)body.append(action('Back to sign in',()=>{mode='login';open()}))
      const form=element('form')
      const label=element('label','Guest name (optional)')
      const name=element('input')
      name.placeholder='How should we greet you?'
      name.maxLength=48
      name.autocomplete='off'
      let last={}
      try{last=JSON.parse(sessionStorage.getItem('cp.guest.hello')||'{}')||{}}catch{}
      name.value=last.name||''
      label.append(name)
      const submit=element('button','Continue as guest','cp-primary')
      form.append(label,submit)
      form.onsubmit=async e=>{
        e.preventDefault()
        const value=name.value.trim()
        guestTheme=await themeFor(value)
        dialog.close()
        if(!value)return
        const count=last.name===value&&Number.isSafeInteger(last.count)?last.count:0
        try{sessionStorage.setItem('cp.guest.hello',JSON.stringify({name:value,count:count+1}))}catch{}
        if(guestTheme>=0)reveal.show(guestTheme,'Find jobs')
        else welcome.show(value,count,true)
      }
      body.append(form,element('p','Guest work stays in this tab. Close it to end the guest session.','cp-footnote'))
  }

  function open() {
    if (!configured || !auth) return guest()
    if (recovery && user) mode = 'new-password'
    else if (user) {
      const {body,status,stamp} = shell('Your account', user.name+' · '+user.email)
      body.append(element('p','Your signed-in workspace syncs to your account. The administrator can see your email, sign-in date and application totals.'))
      if (isAdmin) body.append(action('Member dashboard', () => admin()))
      body.append(action('Sign out', async () => {
        try {
          const {error} = await auth.signOut({scope:'local'})
          if (error) throw error
          mode = 'login'
          await synchronizeUser(null)
          dialog.close()
        } catch (e) { if (view===stamp) status.textContent=e.message }
      }))
      return
    } else if (mode==='new-password') mode='login'
    const modes = {
      login:['Welcome back','Sign in to your CareerPilot workspace.','Sign in'],
      signup:['Create an account','Your résumé text, tracker and answers sync across devices. Admins see your email, sign-in dates and application totals.','Create account'],
      recover:['Reset your password','We’ll email you a secure recovery link. Open it in this browser.','Send recovery email'],
      'new-password':['Choose a new password','Use at least eight characters.','Update password']
    }
    const active = mode
    const [title,sub,cta] = modes[mode]
    const {body,status,stamp} = shell(title,sub)
    const form = element('form')
    function input(type,text,autocomplete) {
      const label=element('label', text), input=element('input')
      input.type=type;input.autocomplete=autocomplete;input.required=true
      input.name=type; label.append(input);form.append(label)
      return input
    }
    const name=mode==='signup'?input('text','Your name','name'):null
    if(name){name.maxLength=48;name.pattern='.*\\S.*';name.name='display_name'}
    const email = mode === 'new-password' ? null : input('email','Email','email')
    const password = mode === 'recover' ? null : input('password',mode==='new-password'?'New password':'Password',mode==='login'?'current-password':'new-password')
    if (password && mode!=='login') password.minLength=8
    const submit = element('button',cta,'cp-primary')
    submit.type='submit';form.append(submit);body.insertBefore(form,status)
    form.onsubmit=async e=>{
      e.preventDefault()
      if (submit.disabled) return
      submit.disabled=true;form.setAttribute('aria-busy','true');status.textContent='Working…'
      try {
        let response
        if (active==='login') response=await auth.signInWithPassword({email:email.value.trim(),password:password.value})
        if (active==='signup') response=await auth.signUp({email:email.value.trim(),password:password.value,options:{emailRedirectTo:originPage,data:{display_name:name.value.trim()}}})
        if (active==='recover') response=await auth.resetPasswordForEmail(email.value.trim(),{redirectTo:recoverUrl.href})
        if (active==='new-password') response=await auth.updateUser({password:password.value})
        if (response.error) throw response.error
        if (password) password.value=''
        if (active==='new-password') {recovery=false;mode='login';open();return}
        if (active==='recover' || active==='signup'&&!response.data.session) {
          if (view===stamp) status.textContent='Check your email for the secure link. Open it in this browser.'
          return
        }
        await synchronizeUser(response.data.user)
        dialog.close()
      } catch(error) {if(view===stamp)status.textContent=error.message||'Unable to connect. Please try again.'}
      finally{submit.disabled=false;form.removeAttribute('aria-busy')}
    }
    if (mode==='new-password') return
    if(mode==='signup'||mode==='recover')body.append(element('p','Email delivery may be limited to project members until a sender is connected. Guest access stays available.','cp-footnote'))
    const nav=element('div','','cp-nav')
    function switchMode(name,label) {nav.append(action(label,()=>{mode=name;open()}))}
    if(mode==='login'){switchMode('signup','Create an account');switchMode('recover','Forgot password?');nav.append(action('Continue as guest',guest))}
    else switchMode('login','Back to sign in')
    body.append(nav)
    if(mode!=='login' && mode!=='signup')return
    googleAvailable().then(enabled=>{
      if(!enabled || view!==stamp || !dialog.open)return
      const google=action('Continue with Google',async()=>{
        try {
          const {error}=await auth.signInWithOAuth({provider:'google',options:{redirectTo:originPage}})
          if(error)throw error
        }catch(e){if(view===stamp)status.textContent=e.message}
      })
      google.classList.add('cp-provider')
      body.insertBefore(google,form)
      body.insertBefore(element('p','or use email','cp-divider'),form)
    })
  }

  function admin(){
    if(!user||!isAdmin)return open()
    dialog.close()
    location.hash='dashboard'
  }
  function replayOwner(){
    if(user?.theme===2)reveal.show(2,'Continue',null,true,user.pro)
  }
  async function members(offset=0){
    if(!user||!isAdmin)throw Error('Owner access required.')
    return request('rpc/careerpilot_members',user.id,{method:'POST',body:JSON.stringify({page_offset:offset})})
  }

  function enqueue(fn) {
    const uid=user?.id||null, epoch=identity
    const pending=queue.then(()=>{
      if(identity!==epoch)throw Error('Account changed. Reopen the workspace.')
      return fn(uid)
    })
    queue=pending.catch(()=>{})
    return pending
  }
  function load() {
    return enqueue(async uid=>{
      if(!uid){
        try{return JSON.parse(sessionStorage.getItem(GUEST_KEY))||guestMemory}
        catch{return guestMemory}
      }
      const rows=await request('careerpilot_workspaces?select=state,revision&owner_id=eq.'+encodeURIComponent(uid),uid)
      revision=rows[0]?.revision??0
      return rows[0]?.state??null
    })
  }
  async function save(state) {
    const serialized=JSON.stringify(state)
    if(!serialized||typeof state!=='object'||Array.isArray(state)||state===null)throw Error('Invalid workspace.')
    if(new Blob([serialized]).size>MAX_STATE)throw Error('Workspace is too large to save. Reduce the stored text or remove old drafts.')
    return enqueue(async uid=>{
      if(!uid){
        guestMemory=JSON.parse(serialized)
        try{sessionStorage.setItem(GUEST_KEY,serialized)}catch{throw Error('Browser storage is full or disabled. Changes are available in memory until you close this page.')}
        return
      }
      if(revision===null){
        const rows=await request('careerpilot_workspaces?select=revision&owner_id=eq.'+encodeURIComponent(uid),uid)
        if(rows.length)throw Error('Load your saved workspace before making changes.')
        revision=0
      }
      const inserting=revision===0
      const record={state:JSON.parse(serialized),revision:revision+1}
      if(inserting)record.owner_id=uid
      const path='careerpilot_workspaces?select=revision'+(inserting?'':'&owner_id=eq.'+encodeURIComponent(uid)+'&revision=eq.'+revision)
      const rows=await request(path,uid,{method:inserting?'POST':'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(record)})
      if(rows.length!==1)throw Error('Another tab updated your workspace. Reload before editing again.')
      revision=rows[0].revision
    })
  }
  return {open,profile,admin,members,replayOwner,load,save,greet,get user(){return user},get isAdmin(){return isAdmin},get configured(){return configured&&Boolean(auth)}}
}
