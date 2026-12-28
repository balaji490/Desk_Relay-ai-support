// No request interception or private workspace caching.
self.addEventListener('push',event=>{
  const data=event.data?.json()||{}
  const body=data.type==='ticket'?'You have a ticket update.':
    data.type==='calendar'?'You have a calendar reminder.':'You have a new announcement.'
  const path=/^\/(?:tickets\/\d+|calendar(?:#event\d+)?)$/.test(data.path)?data.path:'/calendar'
  event.waitUntil(self.registration.showNotification('Relay',{body,requireInteraction:true,tag:data.tag,data:{path}}))
})
self.addEventListener('notificationclick',event=>{
  event.notification.close()
  const url=new URL(event.notification.data.path,self.location.origin)
  if(url.origin===self.location.origin)event.waitUntil(self.clients.openWindow(url.href))
})
