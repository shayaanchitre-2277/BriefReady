;(function landing(){
  const dialog=$('landing')
  const form=$('credentials')
  const original=form?.parentNode
  const login=form?.querySelector('button')
  function home(){
    if(form){
      $('password').value=''
      original.insertBefore(form,$('account'))
      original.append($('cloudNotice'))
      login.hidden=$('signup').hidden=false
      $('password').autocomplete='current-password'
    }
    $('access').hidden=true
    $('pitch').hidden=false
    dialog.setAttribute('aria-labelledby','headline')
  }
  function auth(create){
    $('pitch').hidden=true
    $('access').hidden=false
    $('accessTitle').textContent=create?'Create account':'Sign in'
    dialog.setAttribute('aria-labelledby','accessTitle')
    $('access').append(form,$('cloudNotice'))
    login.hidden=create
    $('signup').hidden=!create
    // Enter submits the visible action.
    form.insertBefore(create?$('signup'):login,form.querySelector('button'))
    $('password').autocomplete=create?'new-password':'current-password'
    $('email').focus()
  }
  if(form){
    const update=()=>{
      $('joinFree').hidden=$('enterLogin').hidden=$('cloud').hidden
      if(!$('account').hidden && dialog.open){
        dialog.close()
        $('history').click()
      }
    }
    const observer=new MutationObserver(update)
    for(const id of ['cloud','account'])observer.observe($(id),{attributes:true,attributeFilter:['hidden']})
    update()
    $('joinFree').onclick=()=>auth(true)
    $('enterLogin').onclick=()=>auth(false)
    $('backHome').onclick=home
  }
  dialog.onclose=home
  $('guest').onclick=()=>{dialog.close();$('request').focus()}
  $('demoHome').onclick=()=>{dialog.close();$('sample').click()}
  if(!location.hash && !$('request').value && !$('title').value)dialog.showModal()
})()
