// Business card reader: picks name, company, job title, phone, email and website out of the lines the scanner read.
(function (root) {
  const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  const WEB = /\b((?:https?:\/\/)?(?:www\.)?[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?:com|vn|net|org|cn|jp|kr|io|co|biz|info|edu|gov|asia|tw|hk|sg|uk|de|fr|us)(?:\.[a-z]{2})?(?:\/\S*)?)\b/i;
  const COMPANY = /(công ty|cty|tập đoàn|ngân hàng|tnhh|cổ phần|jsc|co\.?,? ?ltd|ltd\.?|llc|inc\.?|corp\.?|corporation|company|group|bank|gmbh|有限公司|公司|集团|株式会社|有限会社|주식회사|㈜|그룹)/i;
  const TITLE = /(giám đốc|phó giám đốc|trưởng phòng|phó phòng|trưởng nhóm|quản lý|chủ tịch|kế toán|nhân viên|chuyên viên|kỹ sư|thư ký|tư vấn|director|manager|ceo|cfo|cto|coo|founder|president|chairman|head of|lead|engineer|sales|marketing|consultant|officer|executive|assistant|specialist|accountant|总经理|经理|总监|主任|主管|董事长|董事|部长|工程师|销售|代表取締役|社長|部長|課長|대표이사|대표|이사|부장|과장|팀장|실장)/i;
  const LABEL = /^(tel|phone|mobile|mob|cell|hotline|fax|đt|đtdđ|sđt|điện thoại|di động|email|e-mail|web|website|địa chỉ|address|add|电话|手机|传真|邮箱|地址|電話|携帯|住所|전화|휴대폰|팩스|주소)\s*[:：.]?\s*/i;
  const ADDRESS = /(đường|phường|quận|huyện|tỉnh|thành phố|tp\.|street|st\.|road|rd\.|ave|district|ward|city|floor|tầng|lầu|tòa|building|路|号|区|市|省|楼|丁目|番地|구|동|로|층)/i;
  function phonesIn(s) {
    if (/fax|传真|팩스/i.test(s)) return [];
    const out = [];
    for (const m of s.match(/\+?\(?\d[\d\s().\-]{7,}\d/g) || []) {
      const digits = m.replace(/\D/g, '');
      if (digits.length >= 9 && digits.length <= 15) out.push(m.trim().replace(/\s{2,}/g, ' '));
    }
    return out;
  }
  function parse(input) {
    const lines = (Array.isArray(input) ? input : String(input || '').split(/\n/).map(t => ({text: t, h: 0})))
      .map(l => ({text: String(l.text || '').trim(), h: +l.h || 0})).filter(l => l.text);
    const r = {name: '', company: '', title: '', phones: [], email: '', web: ''};
    const rest = [];
    for (const l of lines) {
      const t = l.text;
      const em = t.match(EMAIL);
      if (em && !r.email) r.email = em[0];
      const ph = phonesIn(t);
      if (ph.length) r.phones.push(...ph);
      const noMail = t.replace(EMAIL, '');
      const w = noMail.match(WEB);
      if (w && !r.web && !/@/.test(w[1])) r.web = w[1];
      if (em || ph.length || (w && noMail.replace(w[1], '').replace(LABEL, '').trim().length < 3)) continue;
      const clean = t.replace(LABEL, '').trim();
      if (!r.company && COMPANY.test(clean)) { r.company = clean; continue; }
      if (!r.title && TITLE.test(clean) && clean.length <= 60) { r.title = clean; continue; }
      if (ADDRESS.test(clean) && /\d/.test(clean)) continue;
      rest.push({...l, text: clean});
    }
    // a name is short: 2 to 5 words, or 2 to 4 Chinese/Japanese/Korean characters; the tallest such line wins
    const isName = t => {
      if (/\d/.test(t)) return false;
      if (/^[㐀-鿿가-힯぀-ヿ\s·・]{2,6}$/.test(t)) return true;
      const words = t.split(/\s+/);
      return words.length >= 2 && words.length <= 5 && t.length <= 40 && /^[\p{L}\s.'-]+$/u.test(t);
    };
    const names = rest.filter(l => isName(l.text));
    if (names.length) r.name = names.slice().sort((a, b) => b.h - a.h)[0].text;
    r.phones = [...new Set(r.phones)].slice(0, 3);
    r.isCard = !!(r.email || r.phones.length) && !!(r.name || r.company);
    return r;
  }
  const api = {parse};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PDCard = api;
})(typeof window !== 'undefined' ? window : globalThis);
