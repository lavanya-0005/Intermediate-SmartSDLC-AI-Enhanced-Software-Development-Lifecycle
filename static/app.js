const demo = false
const $ = s => document.querySelector(s),
    icon = n => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + icons[n] + '</svg>'
const tools = [
    ['upload', 'Requirements', 'FileText', 'Group requirements by category and priority.', 'Users must check if a number is prime.\nResults should appear within 2 seconds.', 'Analyze', 'text'],
    ['generate-code', 'Code generator', 'CodeXml', 'Turn a plain-language request into a function.', 'Write a function to check if a number is prime.', 'Generate code', 'prompt'],
    ['fix-bug', 'Bug fixer', 'Bug', 'Find syntax mistakes and review corrections.', 'for i in range(5)\n    pritn(i)', 'Review code', 'code'],
    ['generate-tests', 'Test builder', 'FlaskConical', 'Draft tests for typical inputs and edge cases.', 'def add(a, b):\n    return a + b', 'Build tests', 'function'],
    ['summarize-code', 'Code summary', 'AlignLeft', 'Explore functions, return values and control flow.', 'def square(n):\n    return n * n', 'Summarize', 'code'],
    ['chatbot', 'Assistant', 'MessageCircle', 'Ask a development question or plan your next step.', 'What is Flask?', 'Ask', 'question']
]
const page = $('article'),
    side = $('aside'),
    modal = $('dialog')
let historyData = [],
    model = false,
    current = 0,
    messages = [],
    timer, seed = '',
    language = 'Python',
    version = 0
const escapeHTML = t => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

function toast(t) {
    clearTimeout(timer);
    $('#toast').textContent = t;
    timer = setTimeout(() => $('#toast').textContent = '', 3400)
}
async function api(path, data, method) {
    if (demo) return browserTool(path, data, method)
    const form = data instanceof FormData
    const res = await fetch('/' + path, {
        method: method || (data ? 'POST' : 'GET'),
        headers: form || !data ? {} : {
            'Content-Type': 'application/json'
        },
        body: form ? data : JSON.stringify(data)
    })
    const json = await res.json()
    if (!res.ok) throw Error(json.error || 'Check your input.')
    return json
}
const art = '<svg class="art" viewBox="0 0 400 260" aria-hidden="true"><defs><linearGradient id="glass" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".65"/><stop offset="1" stop-color="#9db8ff" stop-opacity=".16"/></linearGradient><pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#fff" opacity=".22"/></pattern></defs><rect width="400" height="260" fill="url(#dots)"/><g stroke="#edeaff" stroke-width="1.4" stroke-linejoin="round" fill="url(#glass)">' + [75, 39, 3].map(y => '<path transform="translate(0 ' + y + ')" d="M95 91 Q83 84 96 77 L193 23 Q204 17 215 23 L314 77 Q326 84 314 91 L215 146 Q204 152 193 146Z"/>').join('') + '<path d="M180 69L151 84L180 99 M229 69L258 84L229 99 M217 60L193 108" fill="none" stroke-width="7" stroke-linecap="round"/><path d="M65 132v24m-12-12h24M324 25v18m-9-9h18M303 190v28m-14-14h28" stroke-width="3"/></g></svg>'

function nav(id, i, name) {
    return '<a class="nav ' + (id === location.hash.slice(1) || (!location.hash && id === 'home') ? 'active' : '') + '" href="#' + id + '">' + icon(i) + name + '</a>'
}

function shell(name) {
    side.className = ''
    side.innerHTML = '<a class="brand" href="#home">' + icon('Layers') + 'SmartSDLC</a>' + nav('home', 'LayoutGrid', 'Workspace') + nav('history', 'History', 'History') + '<label>Developer tools</label>' + tools.map(t => nav(t[0], t[2], t[1])).join('') + '<br><button id="status"></button>'
    $('header').innerHTML = '<button class="mobile" aria-label="Menu">' + icon('Menu') + '</button><span class="crumb muted">SmartSDLC　 /　</span><strong>' + name + '</strong><span class="tag push">' + (demo ? 'Browser demo' : 'Local workspace') + '</span><button id="theme" aria-label="Toggle theme">' + icon(document.body.classList.contains('dark') ? 'Sun' : 'Moon') + '</button>'
    $('.mobile').onclick = () => side.classList.toggle('open')
    $('#theme').onclick = () => {
        localStorage.dark = document.body.classList.toggle('dark');
        shell(name)
    }
    $('#status').onclick = check
    statusText()
}

function statusText() {
    $('#status').innerHTML = icon(model ? 'Sparkles' : 'Zap') + (demo ? 'Demo capabilities' : model ? 'Ollama connected' : 'Offline tools • Retry')
}
async function check() {
    if (demo) return alert('Browser demo • Python examples, text requirements and simple pattern checks. Run the Flask project for PDF uploads, AST analysis and local AI.')
    try {
        const s = await api('status');
        model = s.ready;
        statusText();
        if (!model) toast('Offline rules active. For AI start Ollama with ' + s.model)
    } catch {
        toast('Start the Flask server and reload.')
    }
}

function dashboard() {
    page.innerHTML = '<section class="hero">' + art + '<div class="eyebrow">Developer workspace</div><h1>From idea to tested code</h1><p>Break down requirements, draft a function and build tests in one workspace.</p><button id="start">Analyze requirements ' + icon('ArrowRight') + '</button></section><div class="row"><h2>Developer tools</h2><small class="push">6 tools</small></div><div class="grid">' + tools.map(([id, title, i, desc], k) => '<a class="card" href="#' + id + '"><span class="badge b' + k + '">' + icon(i) + '</span><span class="arrow">' + icon('ArrowUpRight') + '</span><h3>' + title + '</h3><p>' + desc + '</p></a>').join('') + '</div><h2>Recent activity</h2><div id="list"></div>'
    $('#start').onclick = () => location.hash = 'upload'
    list(historyData.slice(0, 3))
}

function list(items) {
    $('#list').innerHTML = items.length ? '' : '<p>No saved results here yet. Select “Save result” before running a tool.</p>'
    items.forEach(r => {
        let el = document.createElement('details');
        el.className = 'panel'
        el.innerHTML = '<summary>' + tools.find(t => t[0] === r.tool)[1] + ' · ' + escapeHTML(r.created) + ' UTC</summary><pre></pre><button>' + icon('Trash2') + 'Delete</button>';
        el.querySelector('pre').textContent = r.output
        el.querySelector('button').onclick = async () => {
            await api('history/' + r.id, null, 'DELETE');
            render()
        }
        $('#list').append(el)
    })
}

function archive() {
    page.innerHTML = '<h1>History</h1><p>' + historyData.length + ' saved results · ' + (demo ? 'Current tab' : 'This session • Up to 40 entries • 7-day cleanup on access') + '</p><div class="row panel"><input type="search" aria-label="Search" placeholder="Search results"><select aria-label="Filter"><option value="">All tools</option>' + tools.slice(0, 5).map(t => '<option value="' + t[0] + '">' + t[1] + '</option>').join('') + '</select><button class="push">Clear all</button></div><div id="list"></div>'
    const filter = () => list(historyData.filter(r => r.tool.includes($('article select').value) && r.output.toLowerCase().includes($('article input').value.toLowerCase())))
    $('article input').oninput = $('article select').onchange = filter
    $('article button').onclick = async () => {
        if (confirm('Delete all saved results?')) {
            await api('history', null, 'DELETE');
            render()
        }
    }
    filter()
}

function pass(k, text) {
    seed = text;
    location.hash = tools[k][0]
}

function work(k) {
    const [path, title, i, desc, example, label, key] = tools[k], rev = version
    const hint = k === 0 ? 'One requirement per line.' : k === 1 ? 'Offline rules support “Print Lavanya 5 times”, prime, add, palindrome, reverse, factorial and even. Other requests need local Ollama.' : k === 3 ? 'Paste a function. Offline tests use the six example contracts.' : 'Paste your code. Use Python for offline analysis.'
    page.innerHTML = '<span class="badge b' + k + '">' + icon(i) + '</span><h1>' + title + '</h1><p>' + desc + '</p><div class="split"><section class="panel"><div class="row"><strong>Input</strong><button class="push" id="example">Try example</button></div><p>' + hint + '</p>' + (k === 0 ? (demo ? '' : '<input type="file" aria-label="Select PDF" accept=".pdf" id="file"><small>Text PDF • up to 2 MB or paste below</small>') : '<br><div class="row"><select aria-label="Language" id="lang">' + (demo ? ['Python'] : ['Python', 'JavaScript', 'Java', 'C', 'SQL']).map(l => '<option>' + l + '</option>').join('') + '</select>' + (demo ? '' : '<label><input type="checkbox" id="ai" checked> Use AI if available</label>') + '</div>') + '<textarea aria-label="Input" maxlength="12000" spellcheck="false" placeholder="' + escapeHTML(example) + '"></textarea><div class="row"><button id="run" class="primary">' + icon('Play') + label + '</button><button id="clear">Clear</button><label><input id="save" type="checkbox"> Save result</label></div></section><section class="panel"><div class="row"><strong>Result</strong><span class="tag push" id="mode">' + (demo ? 'Browser rules' : 'Ready') + '</span></div><pre aria-live="polite" id="out">Your result will appear here.</pre><p id="note"></p><br><div id="actions" class="row"></div></section></div>'
    const input = $('textarea'),
        file = $('#file'),
        btn = $('#run'),
        out = $('#out')
    input.value = seed;
    seed = ''
    if (k) $('#lang').value = language
    if (file) file.onchange = () => {
        if (file.files.length) input.value = ''
    }
    input.oninput = () => {
        if (file) file.value = ''
    }
    $('#example').onclick = () => {
        input.value = example;
        if (file) file.value = '';
        if (k) $('#lang').value = 'Python'
    }
    $('#clear').onclick = () => {
        version++;
        work(k)
    }
    btn.onclick = async () => {
        let text = input.value,
            save = $('#save').checked
        language = k ? $('#lang').value : 'Python'
        let data = {
            [key]: text,
            save,
            language,
            ai: $('#ai')?.checked
        }
        btn.disabled = true;
        out.textContent = 'Processing…';
        $('#mode').textContent = 'Working';
        $('#note').textContent = '';
        $('#actions').innerHTML = ''
        try {
            if (file?.files.length) {
                if (file.files[0].size > 2097152) throw Error('Choose a PDF under 2 MB.')
                data = new FormData();
                data.append('file', file.files[0]);
                data.append('save', save)
            } else if (!text.trim()) throw Error('Enter input or choose Try example.')
            const r = await api(path, data)
            if (version !== rev) return
            $('#mode').textContent = r.mode;
            $('#note').textContent = r.note
            out.innerHTML = escapeHTML(r.output).replace(/\b(def|return|if|else|for|in|import|assert|class|from|True|False|function|const)\b/g, '<b>$1</b>')

            function action(name, fn) {
                let b = document.createElement('button');
                b.textContent = name;
                b.onclick = fn;
                $('#actions').append(b)
            }
            action('Copy', async () => {
                try {
                    await navigator.clipboard.writeText(r.output);
                    toast('Copied')
                } catch {
                    toast('Select the result and press Ctrl+C')
                }
            })
            action('Download', () => {
                let a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([r.output], {
                    type: 'text/plain'
                }));
                a.download = language === 'Python' && k > 0 && k < 4 ? (k === 3 ? 'test_solution.py' : 'solution.py') : path + '.txt';
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 2000)
            })
            if (!k) r.rows.forEach((row, j) => action('Code #' + (j + 1), () => pass(1, row.text)))
            if (k === 1 || k === 2)[2, 3, 4].filter(x => x !== k).forEach(j => action(tools[j][1], () => pass(j, r.output)))
        } catch (e) {
            if (version === rev) {
                out.textContent = e.message;
                $('#mode').textContent = demo && k === 1 ? 'Demo limits' : 'Check input'
            }
        } finally {
            btn.disabled = false
        }
    }
}

function chat() {
    if (!$('#thread').children.length) bubble('Ask about Flask, tests or the SDLC. ' + (demo ? 'This demo uses a short offline guide.' : 'Start Ollama for open questions.'))
    modal.showModal()
}

function bubble(t, user = false) {
    let el = document.createElement('p');
    el.textContent = t;
    if (user) el.className = 'user';
    $('#thread').append(el);
    el.scrollIntoView();
    return el
}
$('#ask').onsubmit = async e => {
    e.preventDefault();
    const q = $('#ask input'),
        b = $('#ask button'),
        question = q.value.trim()
    if (!question || b.disabled) return
    bubble(question, true);
    q.value = '';
    b.disabled = true;
    let p = bubble('Thinking…')
    try {
        let r = await api('chatbot', {
            question,
            messages
        });
        p.textContent = r.mode + ' • ' + r.output;
        messages = [...messages, {
            role: 'user',
            content: question
        }, {
            role: 'assistant',
            content: r.output
        }].slice(-4)
    } catch (e) {
        p.textContent = e.message
    } finally {
        b.disabled = false
    }
}
$('#chat').innerHTML = icon('MessageCircle');
$('#chat').onclick = chat
async function render() {
    let hash = location.hash.slice(1),
        k = tools.findIndex(t => t[0] === hash)
    if (k === 5) {
        history.replaceState(null, '', '#home');
        chat();
        if (page.children.length) return;
        k = -1
    }
    const rev = ++version
    shell(k >= 0 ? tools[k][1] : hash === 'history' ? 'History' : 'Workspace')
    window.scrollTo(0, 0)
    if (k >= 0) return work(k)
    try {
        historyData = await api('history')
    } catch {
        toast('History unavailable')
    }
    if (rev === version) hash === 'history' ? archive() : dashboard()
}
document.addEventListener('click', e => {
    if(e.target.closest('a[href="#chatbot"]')){ e.preventDefault(); chat() }
    if (!e.target.closest('.mobile')) side.classList.remove('open')
})
document.body.classList.toggle('dark', localStorage.dark === 'true')
window.onhashchange = render
render()
if (!demo) check()