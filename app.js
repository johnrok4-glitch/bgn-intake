(() => {
  const form = document.querySelector('#intake');
  const endpoint = window.INTAKE_FUNCTION_URL;
  const noticeCode = new URLSearchParams(location.search).get('nc');
  const status = document.querySelector('#error');
  const partner = form.elements.partner;
  let selectedNotice = null;
  function options(items) {
    for (const item of items) {
      const opt = document.createElement('option');
      opt.value = JSON.stringify({ branch:item.branch, partner_id:item.partner_id });
      opt.textContent = `${item.branch === 'jamsil' ? '잠실' : '부산'} · ${item.name}`;
      partner.append(opt);
    }
  }
  async function load() {
    try {
      if (!endpoint || new URL(endpoint).hostname !== 'gsbocbwaykiirpvskdyi.supabase.co' || new URL(endpoint).protocol !== 'https:') throw new Error('서버 설정 필요');
      const response = await fetch(endpoint + (noticeCode ? `?nc=${encodeURIComponent(noticeCode)}` : ''), {cache:'no-store'});
      if (!response.ok) throw new Error('제휴 목록 조회 실패');
      let result = await response.json();
      if (noticeCode && result.notice) {
        selectedNotice = result.notice;
        document.querySelector('#partner-field').hidden = true; partner.required = false;
        const box = document.querySelector('#notice'); box.textContent = `${selectedNotice.branch ? (selectedNotice.branch === 'jamsil' ? '잠실 · ' : '부산 · ') : ''}${selectedNotice.name}${selectedNotice.unit ? ` · ${selectedNotice.unit}` : ''}${selectedNotice.organization ? ` · ${selectedNotice.organization}` : ''}${selectedNotice.channel ? ` · ${selectedNotice.channel}` : ''}${selectedNotice.ended ? ' · 종료된 제휴 (상담 시 확인)' : ''}`; box.hidden = false;
        if (!selectedNotice.branch) { document.querySelector('#notice-branch-field').hidden = false; form.elements.notice_branch.required = true; }
      } else {
        if (noticeCode) { const fallback = await fetch(endpoint, {cache:'no-store'}); if (!fallback.ok) throw new Error('제휴 목록 조회 실패'); result = await fallback.json(); }
        options(result.partners || []);
        if (noticeCode) { const box = document.querySelector('#notice'); box.textContent = '링크를 확인할 수 없어 일반 접수로 안내합니다. 제휴처를 직접 골라 주세요.'; box.hidden = false; }
      }
    } catch { status.textContent = '신청 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'; if (!endpoint) document.querySelector('#configuration').hidden=false; }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault(); status.textContent = '';
    try { if (!endpoint || new URL(endpoint).hostname !== 'gsbocbwaykiirpvskdyi.supabase.co' || new URL(endpoint).protocol !== 'https:') throw new Error(); } catch { status.textContent='서버 설정을 확인해 주세요.'; return; }
    if (!form.reportValidity()) return;
    const choice = selectedNotice || JSON.parse(partner.value);
    const data = {branch:choice.branch || form.elements.notice_branch.value, partner_id:choice.partner_id, code:selectedNotice ? noticeCode : null,
      name:form.elements.name.value.trim(), phone:form.elements.phone.value, birth_year:Number(form.elements.birth_year.value),
      visit_choice:form.elements.visit_choice.value, companion_choice:form.elements.companion_choice.value,
      parent_phone:form.elements.parent_phone.checked, member_relation:form.elements.member_relation.value, consent:form.elements.consent.checked};
    const button = document.querySelector('#submit'); button.disabled = true;
    try {
      const response = await fetch(endpoint, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)});
      const result = await response.json();
      if (!response.ok || !/^(JS|BS)-\d{4}-\d{4}$/.test(result.registration_no || '')) throw new Error(result.error || '접수 결과를 확인해 주세요.');
      document.querySelector('#registration').textContent = result.registration_no;
      form.reset(); document.querySelector('#form-card').hidden = true; document.querySelector('#success').hidden = false;
    } catch (error) { status.textContent = error.message || '접수하지 못했습니다. 전화 상담을 이용해 주세요.'; }
    finally { button.disabled = false; }
  });
  load();
})();
