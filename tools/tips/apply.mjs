// Mẹo từ người dùng: turns a GitHub issue sent with the "Gửi mẹo" form into a tip in data/tips.json, which the app
// downloads by itself. A tip goes in when the repository owner sent it, or when the owner adds the label "duyet";
// the label "go", or closing the issue as not planned, takes it out. The issue text is data: it is cleaned, cut to
// size and written as JSON, never run. Output for the workflow: changed=1 when the file changed, note.txt holds
// the comment to post (fixed sentences only).
import fs from 'fs';

const ev = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
const owner = String(process.env.OWNER || '').toLowerCase();
const issue = ev.issue || {}, action = ev.action || '';
const labels = new Set((issue.labels || []).map(l => String(l.name || '').toLowerCase()));
const out = (k, v) => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); console.log(k + '=' + v); };
if (!labels.has('meo')) { out('changed', '0'); process.exit(0); }

const TAGS = ['Đội hình', 'Đấu giá', 'Trang bị', 'Thiên phú', 'Kỳ thủ', 'Tướng', 'Cuồng triều kim cương', 'Chung'];
const clean = (s, max) => String(s || '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
  .replace(/<[^>]*>/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
/* the form's answers: "### Tiêu đề" followed by the text, up to the next "### " */
const field = name => {
  const m = String(issue.body || '').match(new RegExp('###\\s*' + name + '\\s*\\n([\\s\\S]*?)(?=\\n###\\s|$)'));
  const v = m ? m[1].trim() : '';
  return v === '_No response_' ? '' : v;
};
const author = String((issue.user && issue.user.login) || '');
const ok = author.toLowerCase() === owner || labels.has('duyet');
const gone = labels.has('go') || (action === 'closed' && issue.state_reason === 'not_planned');

const path = 'data/tips.json';
const data = JSON.parse(fs.readFileSync(path, 'utf8'));
const id = 'i' + Number(issue.number);
const at = String(issue.created_at || new Date().toISOString()).slice(0, 10);
const before = JSON.stringify(data.tips);
let note = '';
data.tips = data.tips.filter(t => t.id !== id);
if (ok && !gone) {
  const title = clean(field('Tiêu đề') || String(issue.title || '').replace(/^Mẹo:\s*/i, ''), 120);
  const body = clean(field('Nội dung'), 2000);
  const tag0 = clean(field('Chủ đề'), 40), tag = TAGS.includes(tag0) ? tag0 : 'Chung';
  const by = clean(field('Tên hiển thị'), 40) || clean(author, 40);
  if (title && body) {
    const old = JSON.parse(before).find(t => t.id === id);
    data.tips.unshift({id, at: old ? old.at : at, tag, by, title, body});
    note = old ? 'Đã cập nhật mẹo này trong app Phiên Dịch.' : 'Đã đưa mẹo này lên app Phiên Dịch (Game → Mẹo). App tự tải về trong vài giờ.';
  } else note = 'Mẹo thiếu tiêu đề hoặc nội dung nên chưa đưa lên app.';
} else if (gone) note = JSON.parse(before).some(t => t.id === id) ? 'Đã gỡ mẹo này khỏi app.' : '';
else if (action === 'opened') note = 'Cảm ơn bạn! Mẹo sẽ hiện trong app Phiên Dịch sau khi được duyệt.';

const changed = JSON.stringify(data.tips) !== before;
if (changed) {
  data.rev = new Date().toISOString().slice(0, 16);
  fs.writeFileSync(path, JSON.stringify(data, null, 1) + '\n');
}
if (note) fs.writeFileSync('note.txt', note + '\n');
out('changed', changed ? '1' : '0');
out('note', note ? '1' : '');
out('close', changed && ok && !gone && action !== 'closed' ? '1' : '');
