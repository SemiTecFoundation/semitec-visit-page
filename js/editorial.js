(function () {
  const ST = window.ST;
  const editorialLabels = {
    blog: 'edBlog', publications: 'edPublications', news: 'edNews', updates: 'edUpdates', reports: 'edReports',
  };
  const blogKinds = { news: 'news', updates: 'update', reports: 'report' };
  ST.editorialLabel = (id) => SITE_CONTENT.ui[editorialLabels[id]];
  ST.editorialCategories = Object.keys(blogKinds);
  ST.editorialHash = ({ sid, part, itemId }) => '#' + [sid, part, itemId && 'item', itemId && encodeURIComponent(itemId)].filter(Boolean).join('/');

  const layout = `
      <nav class="editorial-crumb" aria-label="Breadcrumb"><a href="#overview">SemiTec</a><span aria-hidden="true">/</span><span id="editorial-location"></span></nav>
      <header class="masthead">
        <h1 id="heading"></h1>
        <p id="intro"></p>
      </header>
      <div id="blog-bar" class="blog-bar" hidden>
      <nav class="categories" aria-label="Blog categories">
        <a data-category="" data-copy="all"></a>
        <a data-category="news" data-copy="news"></a>
        <a data-category="update" data-copy="updates"></a>
        <a data-category="report" data-copy="reports"></a>
      </nav>
      </div>
      <details id="blog-filters" class="blog-filters" hidden>
        <summary><span data-copy="filterPosts"></span><span id="active-filters"></span></summary>
      </details>
      <div id="directory" class="directory">
        <aside class="filters">
          <form id="filters">
            <div class="filter-heading"><h2 data-copy="filters"></h2><button class="plain" type="reset" data-copy="clear"></button></div>
            <div class="field" id="query-field">
              <label for="query" data-copy="keywords"></label>
              <input id="query" type="search" maxlength="100" autocomplete="off" form="filters">
            </div>
            <div class="field picker" id="authors">
              <label for="authors-input" data-copy="authors"></label>
              <div class="picker-input">
                <input id="authors-input" type="search" maxlength="100" autocomplete="off" aria-controls="authors-options">
                <div id="authors-options" class="options" hidden></div>
              </div>
              <div class="selected"></div>
            </div>
            <div class="field picker" id="areas">
              <label for="areas-input" data-copy="areas"></label>
              <div class="picker-input">
                <input id="areas-input" type="search" maxlength="100" autocomplete="off" aria-controls="areas-options">
                <div id="areas-options" class="options" hidden></div>
              </div>
              <div class="selected"></div>
            </div>
            <div class="field picker" id="formats">
              <label for="formats-input" data-copy="formats"></label>
              <div class="picker-input">
                <input id="formats-input" type="search" maxlength="100" autocomplete="off" aria-controls="formats-options">
                <div id="formats-options" class="options" hidden></div>
              </div>
              <div class="selected"></div>
            </div>
            <fieldset>
              <legend data-copy="years"></legend>
              <div class="year-range">
                <div><label for="year-from" data-copy="from"></label><input id="year-from" type="text" inputmode="numeric" maxlength="4" placeholder="2024" autocomplete="off" aria-describedby="year-error"></div>
                <div><label for="year-to" data-copy="to"></label><input id="year-to" type="text" inputmode="numeric" maxlength="4" placeholder="2026" autocomplete="off" aria-describedby="year-error"></div>
              </div>
              <p id="year-error" role="alert" hidden></p>
            </fieldset>
          </form>
        </aside>
        <section id="blog-lead" class="blog-lead" aria-label="Blog highlights" hidden>
          <div id="featured-post"></div>
          <section id="latest-updates" aria-labelledby="latest-heading">
            <h2 id="latest-heading" data-copy="latest"></h2>
            <div id="latest-posts"></div>
          </section>
        </section>
        <section class="results" aria-labelledby="results-heading">
          <div class="result-heading">
            <h2 id="results-heading" data-copy="results"></h2>
            <div class="result-controls">
              <span id="status" role="status"></span>
              <select id="sort" aria-label="Sort by"><option value="newest" data-copy="newest"></option><option value="oldest" data-copy="oldest"></option></select>
            </div>
          </div>
          <div id="items" class="items"></div>
          <button id="more" type="button" data-copy="more" hidden></button>
        </section>
      </div>
      <section id="detail" class="detail" hidden></section>
  `;

  const copy = {
    blogIntro: ['News, updates, and reports from SemiTec and Armenia’s semiconductor community.',
      'Նորություններ, թարմացումներ և զեկույցներ SemiTec-ից ու Հայաստանի կիսահաղորդչային համայնքից։'],
    newsIntro: ['Industry stories and news from the SemiTec community.', 'Ոլորտի պատմություններն ու SemiTec համայնքի նորությունները։'],
    updatesIntro: ['Announcements, programme updates, and opportunities from SemiTec.', 'SemiTec-ի հայտարարությունները, ծրագրերի թարմացումներն ու հնարավորությունները։'],
    reportsIntro: ['Open Group findings, project reports, student write-ups, and Technical Talk notes.',
      'Բաց խմբերի արդյունքներ, նախագծային և ուսանողական զեկույցներ ու Technical Talks-ի ամփոփումներ։'],
    publicationsIntro: ['Research papers from the SemiTec community. Browse by author, technical topic or publication year.',
      'SemiTec համայնքի գիտական հոդվածները։ Որոնեք ըստ հեղինակի, տեխնիկական թեմայի կամ հրապարակման տարվա։'],
    all: ['All posts', 'Բոլոր նյութերը'],
    update: ['Update', 'Թարմացում'],
    report: ['Report', 'Զեկույց'],
    paper: ['Research paper', 'Գիտական հոդված'],
    filters: ['Filters', 'Զտիչներ'],
    filterPosts: ['Filter posts', 'Զտել նյութերը'],
    searchBlog: ['Search blog', 'Որոնել բլոգում'],
    highlights: ['Blog highlights', 'Բլոգի ընտրված նյութեր'],
    latest: ['Latest updates', 'Վերջին թարմացումները'],
    moreBlog: ['More from the Blog', 'Ավելին բլոգից'],
    readStory: ['Read story', 'Կարդալ նյութը'],
    clear: ['Clear all', 'Մաքրել բոլորը'],
    keywords: ['Search publications', 'Որոնել հրապարակումներ'],
    authors: ['Authors', 'Հեղինակներ'],
    areas: ['Technical topics', 'Տեխնիկական թեմաներ'],
    formats: ['Content types', 'Նյութերի տեսակներ'],
    authorPrompt: ['Type a name', 'Մուտքագրեք անունը'],
    areaPrompt: ['Type a topic', 'Մուտքագրեք թեման'],
    formatPrompt: ['Type a content type', 'Մուտքագրեք նյութի տեսակը'],
    select: ['Select', 'Ընտրել'],
    remove: ['Remove', 'Հեռացնել'],
    years: ['Publication year', 'Հրապարակման տարի'],
    from: ['From', 'Սկսած'],
    to: ['To', 'Մինչև'],
    fourDigits: ['Enter a four-digit year.', 'Մուտքագրեք քառանիշ տարի։'],
    orderedYears: ['The From year must be earlier than or equal to the To year.', 'Սկզբի տարին չի կարող ավելի ուշ լինել ավարտի տարուց։'],
    results: ['Results', 'Արդյունքներ'],
    sort: ['Sort by', 'Դասավորել ըստ'],
    newest: ['Newest first', 'Նորերը սկզբում'],
    oldest: ['Oldest first', 'Հները սկզբում'],
    more: ['Load more', 'Տեսնել ավելին'],
    loading: ['Loading…', 'Բեռնվում է…'],
    empty: ['No items match these filters.', 'Ոչ մի նյութ չի համապատասխանում այս զտիչներին։'],
    emptyBlog: ['There are no posts in this section yet.', 'Այս բաժնում դեռ նյութեր չկան։'],
    emptyLibrary: ['There are no published papers yet.', 'Դեռ հրապարակված գիտական հոդվածներ չկան։'],
    noOptions: ['No matching options.', 'Համապատասխան տարբերակներ չկան։'],
    limit: ['You can select up to 50 options.', 'Կարող եք ընտրել մինչև 50 տարբերակ։'],
    loadError: ['Could not load this page. Please try again.', 'Էջը չի բեռնվել։ Խնդրում ենք կրկին փորձել։'],
    unavailable: ['This item is unavailable.', 'Այս նյութը հասանելի չէ։'],
    back: ['Back to results', 'Վերադառնալ արդյունքներին'],
  };

  ST.mountEditorial = (host, entry, navigate) => {
    const section = entry.sid;
    const category = entry.part;
    const itemId = entry.itemId;
    const kind = blogKinds[category] || '';
    const pageTitle = category || section;
    const scope = { section, kind };
    const lang = ST.state.lang;
    const t = (key) => editorialLabels[key] ? ST.pick(ST.editorialLabel(key)) : copy[key][lang === 'hy' ? 1 : 0];
    const api = ST.erpUrl('editorial/');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<link rel="stylesheet" href="css/editorial.css?v=mm42"><div class="editorial-layout ${section}" lang="${lang}">${layout}</div>`;
    const $ = (selector) => root.querySelector(selector);
    const detailRequest = new AbortController();
    const localized = (row, key) => (lang === 'hy' && row[key + '_hy']) || row[key] || '';
    const number = (n) => new Intl.NumberFormat(lang).format(n);
    const date = (iso) => new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));

    function node(tag, value, className) {
      const el = document.createElement(tag);
      if (value) el.textContent = value;
      if (className) el.className = className;
      return el;
    }

    async function request(endpoint, params, signal) {
      const query = new URLSearchParams({ ...scope, ...params });
      const response = await fetch(api + endpoint + '?' + query, { signal });
      if (!response.ok) throw new Error(response.status === 404 ? 'unavailable' : 'loadError');
      return response.json();
    }

    function createPicker(key, placeholder) {
      const root = $('#' + key);
      const input = root.querySelector('input');
      const options = root.querySelector('.options');
      const selected = root.querySelector('.selected');
      const values = new Map();
      let pending;
      let timer;
      let choices = [];

      function close() {
        clearTimeout(timer);
        pending?.abort();
        options.hidden = true;
      }

      function renderSelected() {
        selected.replaceChildren(...Array.from(values.values(), (choice) => {
          const name = localized(choice, 'name');
          const button = node('button', name + ' ×');
          button.type = 'button';
          button.setAttribute('aria-label', t('remove') + ' ' + name);
          button.onclick = () => {
            values.delete(choice.id);
            renderSelected();
            input.focus();
            scheduleResults();
          };
          return button;
        }));
      }

      function select(choice) {
        values.set(choice.id, choice);
        input.value = '';
        renderSelected();
        input.focus();
        close();
        scheduleResults();
      }

      function renderChoices(message) {
        const available = choices.filter((choice) => !values.has(choice.id));
        if (message || !available.length || values.size >= 50) {
          const status = node('p', t(message || (values.size >= 50 ? 'limit' : 'noOptions')));
          status.setAttribute('role', 'status');
          options.replaceChildren(status);
          return;
        }
        options.replaceChildren(...available.map((choice) => {
          const name = localized(choice, 'name');
          const button = node('button', name);
          button.type = 'button';
          button.setAttribute('aria-label', t('select') + ' ' + name);
          button.onclick = () => select(choice);
          return button;
        }));
      }

      function open() {
        clearTimeout(timer);
        pending?.abort();
        const controller = new AbortController();
        pending = controller;
        options.hidden = false;
        choices = [];
        renderChoices('loading');
        timer = setTimeout(async () => {
          try {
            const data = await request(key, { q: input.value.trim() }, controller.signal);
            if (controller.signal.aborted) return;
            choices = data.choices;
            renderChoices();
          } catch (error) {
            if (!controller.signal.aborted) renderChoices(error.message in copy ? error.message : 'loadError');
          }
        }, 130);
      }

      input.addEventListener('focus', open);
      input.addEventListener('input', open);
      input.addEventListener('click', () => { if (options.hidden) open(); });
      root.addEventListener('focusout', (event) => { if (!root.contains(event.relatedTarget)) close(); });
      root.addEventListener('keydown', (event) => {
        const buttons = Array.from(options.querySelectorAll('button'));
        if (event.key === 'Escape' && !options.hidden) {
          event.preventDefault();
          input.focus();
          close();
        } else if (['ArrowDown', 'ArrowUp'].includes(event.key) || (event.target === input && event.key === 'Enter')) {
          if (options.hidden && event.target === input) open();
          event.preventDefault();
          const index = buttons.indexOf(event.target);
          const next = event.key === 'ArrowUp' ? index - 1 : index + 1;
          if (event.key === 'Enter') buttons[0]?.click();
          else (buttons[next] || (next < 0 ? input : buttons.at(-1)))?.focus();
        }
      });
      root.getRootNode().addEventListener('pointerdown', (event) => { if (!root.contains(event.target)) close(); });

      return {
        ids: () => Array.from(values.keys()).join(','),
        close,
        reset() { values.clear(); input.value = ''; close(); renderSelected(); },
        translate() { input.placeholder = t(placeholder); close(); renderSelected(); },
      };
    }

    const authors = createPicker('authors', 'authorPrompt');
    const areas = createPicker('areas', 'areaPrompt');
    const formats = createPicker('formats', 'formatPrompt');
    const pickers = { authors, areas, formats };
    const yearFrom = $('#year-from');
    const yearTo = $('#year-to');
    const items = $('#items');
    const status = $('#status');
    const more = $('#more');
    const sort = $('#sort');
    let rows = [];
    let total = null;
    let resultTimer;
    let resultRequest;
    let detail;
    let detailError;

    function yearFilter() {
      const from = yearFrom.value.trim();
      const to = yearTo.value.trim();
      const format = /^[1-9]\d{3}$/;
      const invalidFrom = !!from && !format.test(from);
      const invalidTo = !!to && !format.test(to);
      const reversed = !!from && !!to && !invalidFrom && !invalidTo && from > to;
      const message = invalidFrom || invalidTo ? 'fourDigits' : reversed ? 'orderedYears' : null;
      yearFrom.setAttribute('aria-invalid', String(invalidFrom || reversed));
      yearTo.setAttribute('aria-invalid', String(invalidTo || reversed));
      $('#year-error').textContent = message ? t(message) : '';
      $('#year-error').hidden = !message;
      return message ? null : { from, to };
    }

    function entryLink(entry) {
      return ST.editorialHash({ sid: section, part: category, itemId: entry.id });
    }

    function renderMeta(entry) {
      const meta = node('div', '', 'meta');
      const stamp = node('time', date(entry.publication_date));
      stamp.dateTime = entry.publication_date;
      meta.append(node('b', entry.format ? localized(entry.format, 'name') : t(entry.kind)), stamp);
      return meta;
    }

    function appendByline(container, entry) {
      if (entry.authors.length) container.append(node('p', entry.authors.map((a) => localized(a, 'name')).join(' · '), 'byline'));
    }

    function appendTopics(container, entry) {
      if (!entry.areas.length) return;
      const tags = node('div', '', 'tags');
      tags.append(...entry.areas.map((a) => node('span', localized(a, 'name'))));
      container.append(tags);
    }

    function coverImage(entry) {
      if (!entry.has_cover) return null;
      const image = node('img');
      image.src = api + 'covers/' + encodeURIComponent(entry.id) + '?' + new URLSearchParams(scope);
      image.alt = '';
      image.onerror = () => { image.parentElement?.classList.remove('with-cover'); image.remove(); };
      return image;
    }

    function renderItem(entry, variant) {
      const article = node('article', '', 'record ' + variant);
      const content = node('div', '', 'record-copy');
      const title = node(variant === 'featured' ? 'h2' : 'h3');
      const link = node('a', localized(entry, 'title'));
      link.href = entryLink(entry);
      if (variant === 'featured') {
        title.textContent = link.textContent;
        link.setAttribute('aria-label', t('readStory') + ' · ' + link.textContent);
        link.textContent = t('readStory');
        link.className = 'read-story';
      } else title.append(link);
      content.append(renderMeta(entry), title);
      if (variant !== 'brief') {
        if (variant !== 'featured') appendByline(content, entry);
        if (localized(entry, 'summary')) content.append(node('p', localized(entry, 'summary'), 'summary'));
        if (variant !== 'featured') appendTopics(content, entry);
      }
      if (variant === 'featured') content.append(link);
      const image = variant === 'featured' || variant === 'blog-card' ? coverImage(entry) : null;
      if (image) article.append(image);
      article.classList.toggle('with-cover', !!image);
      article.append(content);
      return article;
    }

    function renderResults() {
      const count = lang === 'hy' ? `${number(total)} արդյունք` : `${number(total)} ${total === 1 ? 'result' : 'results'}`;
      status.textContent = count;
      let list = rows;
      const filterCount = Object.values(pickers).filter((picker) => picker.ids()).length + Number(!!(yearFrom.value || yearTo.value));
      const filtered = filterCount > 0 || !!$('#query').value.trim();
      if (section === 'blog') {
        $('#active-filters').textContent = filterCount ? ' (' + number(filterCount) + ')' : '';
        const showLead = rows.length > 0 && !kind && !filtered && sort.value === 'newest';
        $('#blog-lead').hidden = !showLead;
        $('#results-heading').textContent = t(showLead ? 'moreBlog' : 'results');
        if (showLead) {
          const [featured, ...rest] = rows;
          const latest = rest.filter((row) => row.kind === 'update' || row.kind === 'news').slice(0, 2);
          $('#featured-post').replaceChildren(renderItem(featured, 'featured'));
          $('#latest-posts').replaceChildren(...latest.map((row) => renderItem(row, 'brief')));
          $('#latest-updates').hidden = !latest.length;
          $('#blog-lead').classList.toggle('without-latest', !latest.length);
          list = rest.filter((row) => !latest.includes(row));
        } else {
          $('#featured-post').replaceChildren();
          $('#latest-posts').replaceChildren();
        }
      }
      items.replaceChildren(...list.map((row) => renderItem(row, section === 'blog' ? 'blog-card' : 'journal-row')));
      if (!rows.length) items.append(node('p', t(filtered ? 'empty' : section === 'blog' ? 'emptyBlog' : 'emptyLibrary'), 'empty'));
      more.hidden = rows.length >= total;
      more.disabled = false;
    }

    async function getResults(append = false) {
      const years = yearFilter();
      if (!years) return;
      resultRequest?.abort();
      const controller = new AbortController();
      resultRequest = controller;
      const offset = append ? rows.length : 0;
      status.textContent = t('loading');
      more.disabled = true;
      try {
        const result = await request('items', {
          ...years, offset, q: $('#query').value.trim(), sort: sort.value,
          ...Object.fromEntries(Object.entries(pickers).map(([key, picker]) => [key, picker.ids()])),
        }, controller.signal);
        if (controller.signal.aborted) return;
        rows = append ? rows.concat(result.rows) : result.rows;
        total = result.total;
        renderResults();
      } catch (error) {
        if (controller.signal.aborted) return;
        status.textContent = t(error.message in copy ? error.message : 'loadError');
        more.disabled = false;
      }
    }

    function scheduleResults() {
      clearTimeout(resultTimer);
      resultRequest?.abort();
      more.disabled = true;
      resultTimer = setTimeout(() => getResults(), 220);
    }

    function renderDetail() {
      const container = $('#detail');
      const back = node('a', t('back'), 'back');
      back.href = ST.editorialHash({ sid: section, part: category });
      container.replaceChildren(back);
      if (!detail) {
        container.append(node('p', t(detailError || 'loading')));
        return;
      }
      container.append(renderMeta(detail), node('h2', localized(detail, 'title')));
      appendByline(container, detail);
      appendTopics(container, detail);
      const image = section === 'blog' ? coverImage(detail) : null;
      if (image) container.append(image);
      if (localized(detail, 'summary')) container.append(node('p', localized(detail, 'summary'), 'summary'));
      if (localized(detail, 'body')) container.append(node('p', localized(detail, 'body'), 'full-text'));
    }

    const currentTitle = t(pageTitle);
    root.querySelectorAll('[data-copy]').forEach(element => { element.textContent = t(element.dataset.copy); });
    $('#heading').textContent = currentTitle;
    $('#intro').textContent = t(pageTitle + 'Intro');
    $('#editorial-location').textContent = currentTitle;
    $('.editorial-crumb').setAttribute('aria-label', ST.text('crumbs'));
    $('#blog-lead').setAttribute('aria-label', t('highlights'));
    $('#blog-filters').querySelector('summary').setAttribute('aria-label', t('filterPosts'));
    sort.setAttribute('aria-label', t('sort'));
    Object.values(pickers).forEach(picker => picker.translate());
    root.addEventListener('click', event => {
      const anchor = event.target.closest('a[href^="#"]');
      if (!anchor || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      navigate(anchor.hash);
    });

    if (itemId) {
      $('.masthead').hidden = true;
      $('#directory').hidden = true;
      $('#detail').hidden = false;
      renderDetail();
      request('items/' + encodeURIComponent(itemId), {}, detailRequest.signal)
        .then(data => { detail = data; renderDetail(); })
        .catch(error => {
          if (detailRequest.signal.aborted) return;
          detailError = error.message in copy ? error.message : 'loadError';
          renderDetail();
        });
    } else {
      if (section === 'blog') {
        $('#query').placeholder = t('searchBlog');
        $('#blog-bar').append($('#query-field'));
        $('#blog-bar').hidden = false;
        $('#blog-filters').append($('#filters'));
        $('#blog-filters').hidden = false;
        $('.filters').hidden = true;
        $('.categories').setAttribute('aria-label', lang === 'hy' ? 'Բլոգի բաժիններ' : 'Blog categories');
        root.querySelectorAll('[data-category]').forEach(link => {
          const id = link.dataset.copy;
          link.href = ST.editorialHash({ sid: 'blog', part: id === 'all' ? '' : id });
          if (link.dataset.category === kind) link.setAttribute('aria-current', 'page');
        });
      }
      $('#filters').addEventListener('submit', event => { event.preventDefault(); scheduleResults(); });
      $('#filters').addEventListener('reset', event => {
        event.preventDefault();
        yearFrom.value = yearTo.value = $('#query').value = '';
        Object.values(pickers).forEach(picker => picker.reset());
        scheduleResults();
      });
      [yearFrom, yearTo, $('#query')].forEach(input => input.addEventListener('input', scheduleResults));
      sort.addEventListener('change', scheduleResults);
      more.onclick = () => getResults(true);
      getResults();
    }
    return () => {
      clearTimeout(resultTimer);
      resultRequest?.abort();
      detailRequest.abort();
      Object.values(pickers).forEach(picker => picker.close());
    };
  };
})();
