// Public order tracking page controller.

const form=document.getElementById('trackForm'), message=document.getElementById('message'), result=document.getElementById('result'), button=document.getElementById('submit');
form.addEventListener('submit',async event=>{
  event.preventDefault(); message.textContent=''; result.style.display='none'; button.disabled=true; button.textContent='Checking…';
  try{
    const orderId=document.getElementById('orderId').value.trim();
    const phone=document.getElementById('phone').value.replace(/\D/g,'');
    const data=await DhenoraAPI.request('/orders/track?orderId='+encodeURIComponent(orderId)+'&phone='+encodeURIComponent(phone));
    const order=data.order;
    const history=(order.statusHistory||[]).map(item=>'<li>'+escapeHtml(item.status)+' — '+new Date(item.date).toLocaleString('en-IN')+'</li>').join('');
    const tracking=order.tracking||{};
    const carrier=tracking.courier||order.shippingProvider||'';
    const awb=tracking.awbNumber||tracking.trackingId||'';
    const trackEvents=(tracking.events||[]).map(item=>'<li>'+escapeHtml(item.status||item.status_display||item.status_id||'Update')+(item.location?' — '+escapeHtml(item.location):'')+(item.created?' · '+new Date(item.created).toLocaleString('en-IN'):'')+'</li>').join('');
    result.innerHTML='<h2>Order #'+escapeHtml(order.id)+'</h2><div class="status">'+escapeHtml(order.status)+'</div><p>Placed: '+new Date(order.date).toLocaleString('en-IN')+'</p><p>Total: ₹'+Number(order.total||0).toLocaleString('en-IN')+'</p>'+(carrier?'<h3>Courier tracking</h3><p>'+escapeHtml(carrier)+(awb?' · AWB: <b>'+escapeHtml(awb)+'</b>':'')+'</p><p>'+escapeHtml(tracking.status||order.shippingStatus||'Shipment arranged')+'</p>':'')+'<h3>Order timeline</h3><ol class="timeline">'+(history||'<li>Order received</li>')+'</ol>'+(trackEvents?'<h3>Courier updates</h3><ol class="timeline">'+trackEvents+'</ol>':'');
    result.style.display='block';
  }catch(error){message.textContent=error.message||'Unable to find this order.';}
  finally{button.disabled=false;button.textContent='Find my order';}
});
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}

