(() => {
  const url = window.SUPABASE_URL, key = window.INTAKE_PUBLISHABLE_KEY;
  const testHost = 'gsbocbwaykiirpvskdyi.supabase.co';
  let validHost = false; try { validHost = new URL(url).protocol === 'https:' && new URL(url).hostname === testHost; } catch {}
  const demo = false;
  const client = validHost && key && window.supabase ? window.supabase.createClient(url,key,{db:{schema:'jehyu'},auth:{persistSession:false,autoRefreshToken:false}}) : null;
  let token = '', staff = '', rows = [], bookings = [], chosen = null, role = '', staffList = [];
  const $ = s => document.querySelector(s);
  const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
  const branchName = b => b === 'jamsil' ? '잠실' : '부산';
  const kstDay = d => new Date(d.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const dateText = t => new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(t));
  const bookingLabels={booked:'예약 확정',changed_cancelled:'예약 취소',attended:'내원 확인',no_show:'미내원',pending_confirmation:'확인 대기'};
  const kstInput = v => v ? new Date(`${v.length===16?v+':00':v}+09:00`).toISOString() : null;
  async function api(path, options={}) {
    if (!validHost || !key || !token) throw new Error('연결 설정을 확인해 주세요.');
    const response = await fetch(url + path, {...options, headers:{apikey:key,Authorization:`Bearer ${token}`,'Content-Type':'application/json','Accept-Profile':'jehyu','Content-Profile':'jehyu',...(options.headers||{})}});
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error('처리하지 못했습니다. 권한과 입력을 확인해 주세요.');
    return data;
  }
  const rpc = async (name,data={}) => {if(!client||!token)throw new Error('로그인이 필요합니다.');const result=await client.schema('jehyu').rpc(name,data);if(result.error)throw new Error('처리하지 못했습니다. 권한과 입력을 확인해 주세요.');return result.data;};
  async function load() {
    if (demo) {
      const now=new Date().toISOString(); staff='demo';
      rows=[{id:'fake-s1',customer_id:'fake-c1',branch:'jamsil',submitted_at:now,partner_ended:false,customer:{name:'가상 신청자',registration_no:'JS-2612-0001'},phone:'010-****-0001',contact_id:'fake-p1'},
        {id:'fake-s2',customer_id:'fake-c2',branch:'busan',submitted_at:now,partner_ended:true,customer:{name:'가상 검사자',registration_no:'BS-2612-0002'},phone:'010-****-0002',contact_id:'fake-p2'}];
      bookings=[{customer_id:'fake-c1',assigned_staff:'demo',scheduled_at:now,status:'booked'}];
    } else {
      staff=await rpc('actor_id'); role=await rpc('actor_role');
      const [subs,customers,booked,staffRows] = await Promise.all([
        api('/rest/v1/submissions?select=id,customer_id,branch,submitted_at,partner_ended&order=submitted_at.desc'),
        api('/rest/v1/customers?select=id,name,registration_no,assigned_counselor'),
        api('/rest/v1/bookings?select=id,customer_id,assigned_staff,scheduled_at,status&order=scheduled_at.asc'),
        api('/rest/v1/staff?select=id,display_name,role,branch,is_active')]);
      const byId = new Map(customers.map(x=>[x.id,x]));
      bookings=booked; staffList=staffRows;
      rows=await Promise.all(subs.filter(x=>byId.has(x.customer_id)).map(async s=>{
        const phones=await rpc('masked_contacts',{cid:s.customer_id});
        return {...s,customer:byId.get(s.customer_id),phone:phones[0]?.masked_phone || '번호 없음',contact_id:phones[0]?.contact_id};
      }));
    }
    render(); renderCalendar(); renderUnassigned();
  }
  function render() {
    const target=$('#items'); target.replaceChildren();
    const branch=$('#branch').value, status=$('#status').value, day=$('#day').value;
    const filtered=rows.filter(r=>{
      const booked=bookings.some(b=>b.customer_id===r.customer_id && ['booked','pending_confirmation','attended'].includes(b.status));
      return (!branch || r.branch===branch) && (!day || kstDay(new Date(r.submitted_at))===day) && (!status || (status==='booked')===booked);
    });
    if (!filtered.length) target.append(el('p','해당하는 접수가 없습니다.'));
    for (const row of filtered) {
      const box=el('article','','entry'), info=el('div',''), actions=el('div','','actions');
      info.append(el('strong',row.customer.name),el('p',`${branchName(row.branch)} · ${row.customer.registration_no} · ${dateText(row.submitted_at)}`),el('p',row.phone));
      if(row.partner_ended) info.append(el('span','종료된 제휴','ended'));
      const phone=el('button','전체 번호 보기','secondary'); phone.type='button'; phone.disabled=!row.contact_id;
      phone.onclick=async()=>{ try { $('#message').textContent=''; const value=demo?'가상 번호 (미리보기)':await rpc('get_full_phone',{cid:row.customer_id,contact:row.contact_id}); alert(value); } catch(e) { $('#message').textContent=e.message; } };
      const edit=el('button','전화 결과'); edit.type='button'; edit.onclick=()=>{chosen=row;$('#customer-title').textContent=row.customer.name;$('#consult-error').textContent='';$('#consult-form').reset();$('#consult').showModal();};
      actions.append(phone,edit);
      for (const booking of bookings.filter(b=>b.customer_id===row.customer_id)) {
        const select=el('select'); for(const [value,label] of Object.entries(bookingLabels)) {const option=el('option',label);option.value=value;select.append(option);} select.value=booking.status;
        const when=el('input'); when.type='datetime-local';when.title='변경할 예약 시각 (선택)';
        const save=el('button','예약 상태 저장','secondary');save.type='button';save.onclick=async()=>{try{if(select.value==='pending_confirmation')throw Error('변경할 예약 상태를 선택해 주세요.');if(demo){booking.status=select.value;if(when.value)booking.scheduled_at=kstInput(when.value);render();renderCalendar();$('#message').textContent='미리보기에서는 저장되지 않습니다.';return;}await rpc('set_booking_status',{p_booking:booking.id,p_status:select.value,p_scheduled_at:kstInput(when.value)});await load();$('#message').textContent='예약 상태를 저장했습니다.'}catch(e){$('#message').textContent=e.message}};
        info.append(el('p',`예약 ${dateText(booking.scheduled_at)} · ${bookingLabels[booking.status]||'확인 필요'}`));actions.append(select,when,save);
      }
      box.append(info,actions); target.append(box);
    }
  }
  function renderUnassigned(){const panel=$('#unassigned');if(!panel)return;panel.hidden=!['admin','team_lead'].includes(role);panel.replaceChildren(el('h2','미배정 접수'));if(panel.hidden)return;const seen=new Set();for(const row of rows){if(row.customer.assigned_counselor||seen.has(row.customer_id)||($('#branch').value&&$('#branch').value!==row.branch))continue;seen.add(row.customer_id);const box=el('article','','entry'),select=el('select');select.append(new Option('상담원 선택',''));for(const s of staffList.filter(x=>x.role==='counselor'&&x.is_active&&x.branch===row.branch))select.append(new Option(s.display_name,s.id));const button=el('button','배정');button.type='button';button.onclick=async()=>{try{if(!select.value)throw Error('상담원을 선택해 주세요.');await rpc('assign_counselor',{p_customer:row.customer_id,p_counselor:select.value});await load();$('#message').textContent='상담원을 배정했습니다.'}catch(e){$('#message').textContent=e.message}};box.append(el('strong',`${row.customer.name} · ${branchName(row.branch)} · ${row.customer.registration_no}`),select,button);panel.append(box);}if(!seen.size)panel.append(el('p','미배정 접수가 없습니다.'));}
  const unassigned=el('section','','panel');unassigned.id='unassigned';unassigned.hidden=true;$('#list').prepend(unassigned);
  const logout=el('button','로그아웃','secondary');logout.type='button';logout.onclick=()=>{token='';rows=[];bookings=[];staffList=[];$('#work').hidden=true;$('#login').hidden=false;$('#identity').textContent='로그아웃';};$('#work').append(logout);
  function renderCalendar() {
    const target=$('#appointments'); target.replaceChildren();
    const today=kstDay(new Date()), current=new Date(`${today}T00:00:00+09:00`);
    const weekday=(new Date(`${today}T00:00:00Z`).getUTCDay()+6)%7, monday=new Date(current.getTime()-weekday*86400000), end=new Date(monday.getTime()+7*86400000);
    const matches=bookings.filter(b=>b.assigned_staff===staff && ['booked','pending_confirmation'].includes(b.status) && ($('#period').value==='today' ? kstDay(new Date(b.scheduled_at))===today : new Date(b.scheduled_at)>=monday && new Date(b.scheduled_at)<end));
    for(const b of matches){const row=rows.find(r=>r.customer_id===b.customer_id); if(!row) continue; const box=el('article','','entry'),info=el('div','');info.append(el('strong',row.customer.name),el('p',`${branchName(row.branch)} · ${dateText(b.scheduled_at)}`));box.append(info);target.append(box);}
    if (!target.children.length) target.append(el('p','담당 검사 예약이 없습니다.'));
  }
  for (const name of ['branch','status','day']) $(`#${name}`).addEventListener('change',()=>{render();renderUnassigned()});
  $('#period').addEventListener('change',renderCalendar);
  document.querySelectorAll('nav button').forEach(button=>button.onclick=()=>{document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b===button)); for(const id of ['list','calendar']) $(`#${id}`).hidden=id!==button.dataset.tab;});
  $('#close').onclick=()=>$('#consult').close();
  $('#consult-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget, exam=form.elements.exam_at.value;
    try { if (!demo) await rpc('save_consult',{p_customer:chosen.customer_id,p_submission:chosen.id,p_result:form.elements.result.value,p_next_date:form.elements.next_date.value||null,p_exam_at:kstInput(exam),p_note:form.elements.note.value||null});
      else if(exam) bookings.push({customer_id:chosen.customer_id,assigned_staff:staff,scheduled_at:kstInput(exam),status:'pending_confirmation'});
      $('#consult').close();if(demo){render();renderCalendar();}else await load();$('#message').textContent=demo?'미리보기에서는 기록이 저장되지 않습니다.':'상담 기록을 저장했습니다.';
    } catch(err){$('#consult-error').textContent=err.message;}
  };
  if (demo) load();
  else if (!validHost || !key) { $('#work').hidden=true;$('#mode').textContent='접속 주소와 공개 키를 확인해 주세요.'; }
  else {
    $('#mode').textContent='직원 계정으로 로그인해 주세요.';$('#work').hidden=true;$('#login').hidden=false;
    $('#login-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;
      try{if(!client)throw new Error('공개 키와 로그인 라이브러리를 확인해 주세요.');const {data,error}=await client.auth.signInWithPassword({email:form.elements.email.value,password:form.elements.password.value});if(error||!data.session)throw new Error('로그인할 수 없습니다.');token=data.session.access_token;form.reset();await load();$('#identity').textContent='로그인됨';$('#login').hidden=true;$('#work').hidden=false;}catch(err){$('#mode').textContent=err.message;}
    };
  }
})();
