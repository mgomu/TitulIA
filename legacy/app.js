const views = {
  empty:   document.getElementById('view-empty'),
  loading: document.getElementById('view-loading'),
  result:  document.getElementById('view-result'),
};

function showView(n){
  Object.entries(views).forEach(([k, el]) => el.classList.toggle('active', k === n));
  try { localStorage.setItem('titula_view', n); } catch (e) {}
  document.getElementById('crumb-curr').textContent = (n === 'result') ? 'exp. 2026-0482' : 'nuevo';
}

const fileinput = document.getElementById('fileinput');
const dropzone  = document.getElementById('dropzone');
const filechip  = document.getElementById('filechip');
const emptyCta  = document.getElementById('empty-cta');

function triggerUpload(){ fileinput.click(); }
dropzone.addEventListener('click', triggerUpload);
dropzone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerUpload(); }
});
emptyCta.addEventListener('click', triggerUpload);

fileinput.addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  startMockAnalysis(f);
});

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
    e.preventDefault();
    triggerUpload();
  }
});

function startMockAnalysis(f){
  dropzone.hidden = true;
  filechip.hidden = false;
  document.getElementById('fc-name').textContent = f ? f.name : 'CTL_50C-0123456.pdf';
  document.getElementById('fc-size').textContent = f ? (f.size / 1024 / 1024).toFixed(1) + ' MB' : '2.4 MB';
  showView('loading');
  setTimeout(() => showView('result'), 1400);
}

document.getElementById('fc-close').addEventListener('click', (e) => {
  e.stopPropagation();
  dropzone.hidden = false;
  filechip.hidden = true;
  fileinput.value = '';
  showView('empty');
});

(function init(){
  let v;
  try { v = localStorage.getItem('titula_view'); } catch (e) {}
  if (v && views[v]) showView(v);
  else startMockAnalysis(null);
})();

function setDensity(d){
  document.body.setAttribute('data-density', d);
  document.querySelectorAll('.density').forEach(group => {
    group.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.d === d));
  });
  try { localStorage.setItem('titula_density', d); } catch (e) {}
}
document.querySelectorAll('.density').forEach(group => {
  group.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-d]');
    if (!b) return;
    setDensity(b.dataset.d);
  });
});
try {
  const saved = localStorage.getItem('titula_density');
  setDensity(saved || 'normal');
} catch (e) {
  setDensity('normal');
}

const tocLinks = Array.from(document.querySelectorAll('#toc a'));
const sectionsById = {};
tocLinks.forEach(a => {
  const id = a.getAttribute('href').slice(1);
  sectionsById[id] = document.getElementById(id);
  a.addEventListener('click', (e) => {
    e.preventDefault();
    const el = sectionsById[id];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});
const io = new IntersectionObserver((entries) => {
  entries.forEach(ent => {
    if (ent.isIntersecting) {
      const id = ent.target.id;
      tocLinks.forEach(a => a.classList.toggle('curr', a.getAttribute('href') === '#' + id));
    }
  });
}, { rootMargin: "-30% 0px -60% 0px" });
Object.values(sectionsById).forEach(el => el && io.observe(el));

document.querySelectorAll('.alert-list .ai[data-goto]').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = document.getElementById(btn.dataset.goto);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

document.getElementById('btn-pdf').addEventListener('click', () => window.print());
