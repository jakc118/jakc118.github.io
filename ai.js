window.lisaExplain = function (body, state, flags, add) {
  const aiBox = add(body, 'div', '');
  aiBox.dataset.lisaAiBox = 'true';
  aiBox.hidden = window.lisaSettingsAiEnabled === false;
  aiBox.style.cssText = 'margin-top:20px;border-top:1px solid #d9d4d1;padding-top:16px';
  add(aiBox, 'h3', 'Ask Lisa’s AI');
  add(aiBox, 'p', 'For an optional explanation, Lisa sends only the check result and generic warning signs to Pollinations AI, not the link or domain. Pollinations can see your IP address. AI can make mistakes.', 'fine');
  const aiButton = add(aiBox, 'button', 'Explain these results');
  aiButton.type = 'button';
  const answer = add(aiBox, 'p', '');
  answer.setAttribute('aria-live', 'polite');
  function setAnswer(text, values) {
    if (window.lisaI18n) window.lisaI18n.setText(answer, text, values);
    else answer.textContent = text;
  }
  aiButton.addEventListener('click', async function () {
    aiButton.disabled = true;
    setAnswer('Lisa is thinking…');
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 30000);
    try {
      const statusText = state === 'blocked' ? 'Cloudflare returned its malware-domain block response.' :
        state === 'not-blocked' ? 'Cloudflare returned an ordinary DNS answer, not a malware block. This is not a safety verdict.' :
        'The Cloudflare check was unavailable or inconclusive.';
      const languageInstruction = window.lisaI18n && window.lisaI18n.getLanguage() === 'sw' ?
        ' Respond in clear, natural Kiswahili.' : ' Respond in English.';
      const prompt = 'You are Lisa, an AI assistant explaining website link checks. Only use these facts. You have not inspected the page, domain or full URL. Do not guess a specific site or claim a site is safe or legitimate. Do not recommend opening the website. In at most 75 words, explain the facts and give one practical next step. When Cloudflare returned a block, advise avoiding the link. When unavailable, say the check was inconclusive. Always say that no block does not prove safety.' + languageInstruction +
        ' Facts: ' + statusText + ' Warning signs: ' + (flags.length ? flags.join(' ') : 'No link-pattern warnings were detected.');
      const response = await fetch('https://text.pollinations.ai/openai/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'openai-fast', messages: [{ role: 'user', content: prompt }], max_tokens: 180, temperature: 0.2 }),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal
      });
      if (response.status === 402 || response.status === 429) {
        const wait = Math.min(300, Math.max(1, Number(response.headers.get('Retry-After')) || 45));
        throw Error('RATE:' + wait);
      }
      if (!response.ok) throw Error();
      const data = await response.json();
      const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (typeof text !== 'string' || !text.trim()) throw Error();
      if (window.lisaI18n) window.lisaI18n.releaseText(answer);
      answer.textContent = text.trim().slice(0, 1200);
    } catch (error) {
      if (error.message && error.message.indexOf('RATE:') === 0) {
        setAnswer('The free AI is rate-limited. Please try again in about {seconds} seconds. The security result above has not changed.', {seconds: error.message.slice(5)});
      } else {
        setAnswer('Lisa’s AI is unavailable right now. The security result above has not changed. Please try again later.');
      }
    } finally {
      clearTimeout(timer);
      aiButton.disabled = false;
    }
  });
};
